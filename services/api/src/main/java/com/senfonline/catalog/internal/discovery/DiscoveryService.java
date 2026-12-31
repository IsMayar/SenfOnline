package com.senfonline.catalog.internal.discovery;

import com.senfonline.identity.AccountSessionAccess;
import com.senfonline.identity.AgeBand;
import com.senfonline.identity.EligibilityState;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@ConditionalOnProperty(name="senfonline.discovery.enabled", havingValue="true")
class DiscoveryService {
    private static final Set<String> LOCALES=Set.of("en","fa-AF","ps-AF","ar");
    // Read model: every response independently rechecks current publication, taxonomy,
    // teacher eligibility and approved activation. Never select identifiers of user accounts.
    private static final String READ_MODEL="""
            WITH visible AS (
                SELECT c.id,c.title,c.description,c.category_code,c.subject_code,c.class_type,c.capacity,c.published_at,
                    p.id AS teacher_id,p.display_name,a.headline,a.biography,a.years_experience,
                    COALESCE(ct.name,ce.name,cat.code) AS category_name,
                    COALESCE(st.name,se.name,sub.code) AS subject_name,
                    ARRAY(SELECT language FROM course_languages l WHERE l.course_id=c.id ORDER BY language) AS languages
                FROM courses c
                JOIN teacher_profiles p ON p.id=c.teacher_profile_id AND p.status='ACTIVE' AND p.synthetic_only
                JOIN users u ON u.id=p.teacher_user_id AND u.status='ACTIVE' AND u.email_verified_at IS NOT NULL
                    AND u.email_normalized LIKE '%@example.invalid' AND u.age_band='AGE_18_PLUS' AND u.eligibility_state='ELIGIBLE'
                JOIN teacher_applications a ON a.id=p.application_id AND a.applicant_user_id=p.teacher_user_id AND a.status='APPROVED'
                JOIN teacher_application_reviews r ON r.id=p.review_id AND r.application_id=a.id
                    AND r.applicant_user_id=p.teacher_user_id AND r.decision='APPROVED' AND r.submitted_version=a.version-1
                JOIN education_categories cat ON cat.code=c.category_code AND cat.active
                JOIN education_subjects sub ON sub.category_code=c.category_code AND sub.code=c.subject_code AND sub.active
                LEFT JOIN education_category_translations ct ON ct.category_code=cat.code AND ct.locale=:locale
                LEFT JOIN education_category_translations ce ON ce.category_code=cat.code AND ce.locale='en'
                LEFT JOIN education_subject_translations st ON st.category_code=sub.category_code AND st.subject_code=sub.code AND st.locale=:locale
                LEFT JOIN education_subject_translations se ON se.category_code=sub.category_code AND se.subject_code=sub.code AND se.locale='en'
                WHERE c.status='PUBLISHED' AND c.synthetic_only AND NOT c.public_visible
                    AND EXISTS (SELECT 1 FROM user_roles ur JOIN role_permissions rp ON rp.role=ur.role
                        WHERE ur.user_id=u.id AND ur.role='TEACHER' AND rp.permission='course:draft:manage')
                    AND EXISTS (SELECT 1 FROM course_review_events e WHERE e.course_id=c.id AND e.decision='PUBLISHED'
                        AND e.reason_code='APPROVED_FOR_STAGING' AND e.reviewed_version=c.version-1)
                    AND EXISTS (SELECT 1 FROM course_review_events e WHERE e.course_id=c.id AND e.decision='APPROVED'
                        AND e.reason_code='CONTENT_ACCEPTED' AND e.reviewed_version=c.version-2)
                    AND c.description IS NOT NULL AND btrim(c.description)<>''
                    AND EXISTS (SELECT 1 FROM course_languages l WHERE l.course_id=c.id)
                    AND EXISTS (SELECT 1 FROM course_learning_objectives o WHERE o.course_id=c.id)
            )
            """;
    private final NamedParameterJdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final AccountSessionAccess identity;

    DiscoveryService(NamedParameterJdbcTemplate jdbc,TransactionTemplate tx,AccountSessionAccess identity) {
        this.jdbc=jdbc;this.tx=tx;this.identity=identity;
    }

    Page<CourseCard> courses(UUID user,UUID session,Filter filter) {
        validate(filter);
        return tx.execute(status->{
            authorize(user,session);
            var params=params(filter);
            List<CourseCard> rows=jdbc.query(READ_MODEL+"SELECT * FROM visible WHERE "+where(filter)
                    +" ORDER BY "+("title".equals(filter.sort())?"lower(title),id":"published_at DESC,id")+" LIMIT :limit OFFSET :offset",params,
                    (rs,row)->card(rs));
            return page(rows,filter);
        });
    }

    CourseDetail course(UUID user,UUID session,UUID id,String locale) {
        validateLocale(locale);
        return tx.execute(status->{
            authorize(user,session);
            var rows=jdbc.query(READ_MODEL+"""
                    SELECT v.*,ARRAY(SELECT objective FROM course_learning_objectives o WHERE o.course_id=v.id ORDER BY position) AS objectives
                    FROM visible v WHERE v.id=:id
                    """,new MapSqlParameterSource("locale",locale).addValue("id",id),
                    (rs,row)->new CourseDetail(card(rs),rs.getString("description"),strings(rs,"objectives"),true,false));
            return one(rows);
        });
    }

    Page<TeacherCard> teachers(UUID user,UUID session,Filter filter) {
        validate(filter);
        return tx.execute(status->{
            authorize(user,session);
            List<TeacherCard> rows=jdbc.query(READ_MODEL+"""
                    SELECT teacher_id,display_name,headline,years_experience,count(*) AS course_count
                    FROM visible WHERE
                    """+where(filter)+"""
                    GROUP BY teacher_id,display_name,headline,years_experience
                    ORDER BY lower(display_name),teacher_id LIMIT :limit OFFSET :offset
                    """,params(filter),(rs,row)->teacherCard(rs));
            return page(rows,filter);
        });
    }

    TeacherDetail teacher(UUID user,UUID session,UUID id,String locale) {
        validateLocale(locale);
        return tx.execute(status->{
            authorize(user,session);
            var rows=jdbc.query(READ_MODEL+"""
                    SELECT teacher_id,display_name,headline,biography,years_experience,count(*) AS course_count
                    FROM visible WHERE teacher_id=:id
                    GROUP BY teacher_id,display_name,headline,biography,years_experience
                    """,new MapSqlParameterSource("locale",locale).addValue("id",id),
                    (rs,row)->new TeacherDetail(teacherCard(rs),rs.getString("biography"),true,false));
            return one(rows);
        });
    }

    private void authorize(UUID user,UUID session) {
        var account=identity.lockActiveAccount(user,session);
        if(account==null)throw new Failure(HttpStatus.UNAUTHORIZED,"INVALID_SESSION");
        // Until the separate guardian release gate is implemented, discovery is synthetic-adult-only.
        if(!account.syntheticAccount()||account.ageBand()!=AgeBand.AGE_18_PLUS||account.eligibility()!=EligibilityState.ELIGIBLE)
            throw new Failure(HttpStatus.FORBIDDEN,"DISCOVERY_NOT_AVAILABLE");
    }

    private static void validateLocale(String locale) {
        if(!LOCALES.contains(locale))throw invalid();
    }
    private static void validate(Filter f) {
        validateLocale(f.locale());
        if(f.limit()<1||f.limit()>50||f.offset()<0||f.offset()>10000
                ||f.q().length()>120||f.language().length()>120
                ||!code(f.category())||!code(f.subject())||(!f.subject().isEmpty()&&f.category().isEmpty())
                ||!Set.of("","PRIVATE","GROUP").contains(f.classType())||!Set.of("newest","title").contains(f.sort()))
            throw invalid();
    }
    private static boolean code(String value) {return value.isEmpty()||value.length()<=64&&value.matches("[a-z0-9]+(-[a-z0-9]+)*");}
    private static Failure invalid(){return new Failure(HttpStatus.BAD_REQUEST,"INVALID_DISCOVERY_REQUEST");}
    private static String where(Filter f) {
        String sql="TRUE";
        if(!f.q().isBlank())sql+=" AND strpos(lower(concat_ws(' ',title,description,display_name,headline,category_name,subject_name)),lower(:q))>0";
        if(!f.category().isEmpty())sql+=" AND category_code=:category";
        if(!f.subject().isEmpty())sql+=" AND subject_code=:subject";
        if(!f.classType().isEmpty())sql+=" AND class_type=:classType";
        if(!f.language().isBlank())sql+=" AND EXISTS(SELECT 1 FROM unnest(languages) AS lang(value) WHERE lower(lang.value)=lower(:language))";
        if(f.teacherId()!=null)sql+=" AND teacher_id=:teacherId";
        return sql+" ";
    }
    private static MapSqlParameterSource params(Filter f) {
        return new MapSqlParameterSource("locale",f.locale()).addValue("q",f.q().strip())
                .addValue("category",f.category()).addValue("subject",f.subject()).addValue("language",f.language().strip())
                .addValue("classType",f.classType()).addValue("teacherId",f.teacherId()).addValue("limit",f.limit()+1).addValue("offset",f.offset());
    }
    private static <T> Page<T> page(List<T> rows,Filter f) {
        return new Page<>(List.copyOf(rows.subList(0,Math.min(f.limit(),rows.size()))),
                rows.size()>f.limit()&&f.offset()+f.limit()<=10000?f.offset()+f.limit():null,true,false);
    }
    private static <T> T one(List<T> rows) {
        if(rows.isEmpty())throw new Failure(HttpStatus.NOT_FOUND,"DISCOVERY_ITEM_NOT_FOUND");
        return rows.getFirst();
    }
    private static List<String> strings(ResultSet rs,String key)throws SQLException {
        return List.of((String[])rs.getArray(key).getArray());
    }
    private static CourseCard card(ResultSet rs)throws SQLException {
        return new CourseCard(rs.getObject("id",UUID.class),rs.getString("title"),rs.getString("category_code"),rs.getString("category_name"),
                rs.getString("subject_code"),rs.getString("subject_name"),rs.getString("class_type"),rs.getInt("capacity"),
                strings(rs,"languages"),rs.getObject("teacher_id",UUID.class),rs.getString("display_name"));
    }
    private static TeacherCard teacherCard(ResultSet rs)throws SQLException {
        return new TeacherCard(rs.getObject("teacher_id",UUID.class),rs.getString("display_name"),rs.getString("headline"),
                rs.getObject("years_experience",Integer.class),rs.getLong("course_count"));
    }
    record Filter(String locale,String q,String category,String subject,String language,String classType,UUID teacherId,String sort,int limit,int offset){}
    record Page<T>(List<T> items,Integer nextOffset,boolean stagingOnly,boolean publicVisible){}
    record CourseCard(UUID id,String title,String categoryCode,String categoryName,String subjectCode,String subjectName,
                      String classType,int capacity,List<String> languages,UUID teacherId,String teacherName){}
    record CourseDetail(CourseCard course,String description,List<String> learningObjectives,boolean stagingOnly,boolean publicVisible){}
    record TeacherCard(UUID id,String displayName,String headline,Integer yearsExperience,long courseCount){}
    record TeacherDetail(TeacherCard teacher,String biography,boolean stagingOnly,boolean publicVisible){}
    static final class Failure extends RuntimeException {
        final HttpStatus status;final String code;
        Failure(HttpStatus status,String code){this.status=status;this.code=code;}
    }
}
