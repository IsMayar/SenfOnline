package com.senfonline.catalog.internal.course;

import com.senfonline.catalog.CourseClassType;
import com.senfonline.identity.AccountSessionAccess;
import com.senfonline.teacher.TeacherCourseAccess;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.http.HttpStatus;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.catalog.enabled:false} && ${senfonline.teacher-activation.enabled:false} && ${senfonline.course-management.enabled:false}")
class CourseDraftService {
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final TeacherCourseAccess teachers;
    private final AccountSessionAccess identity;
    private final boolean reviewEnabled;

    CourseDraftService(JdbcTemplate jdbc,TransactionTemplate tx,TeacherCourseAccess teachers,AccountSessionAccess identity,
                       @Value("${senfonline.course-review.enabled:false}") boolean reviewEnabled) {
        this.jdbc=jdbc;this.tx=tx;this.teachers=teachers;this.identity=identity;this.reviewEnabled=reviewEnabled;
    }

    Page list(UUID user,UUID session,int limit,int offset) {
        if(limit<1||limit>100||offset<0||offset>10000) throw invalid();
        return tx.execute(status->{
            UUID profile=authorize(user,session);
            List<Summary> rows=jdbc.query("""
                    SELECT id,title,category_code,subject_code,class_type,capacity,status,version,updated_at
                    FROM courses WHERE teacher_profile_id=? AND (status='DRAFT' OR ?) AND synthetic_only AND NOT public_visible
                    ORDER BY updated_at DESC,id LIMIT ? OFFSET ?
                    """,(rs,row)->new Summary(rs.getObject("id",UUID.class),rs.getString("title"),rs.getString("category_code"),
                    rs.getString("subject_code"),CourseClassType.valueOf(rs.getString("class_type")),rs.getInt("capacity"),
                    rs.getString("status"),rs.getLong("version"),rs.getObject("updated_at",OffsetDateTime.class)),profile,reviewEnabled,limit+1,offset);
            return new Page(List.copyOf(rows.subList(0,Math.min(limit,rows.size()))),
                    rows.size()>limit&&offset+limit<=10000?offset+limit:null);
        });
    }

    Detail read(UUID user,UUID session,UUID id) {
        return tx.execute(status->detail(authorize(user,session),id));
    }

    Detail create(UUID user,UUID session,String source,Input raw) {
        throttle(user,source);
        Input input=validate(raw);
        return tx.execute(status->{
            UUID profile=authorize(user,session);
            requireActiveTaxonomy(input);
            UUID id=UUID.randomUUID();
            jdbc.update("""
                    INSERT INTO courses(id,teacher_profile_id,category_code,subject_code,title,description,class_type,capacity)
                    VALUES (?,?,?,?,?,?,?,?)
                    """,id,profile,input.categoryCode(),input.subjectCode(),input.title(),input.description(),input.classType().name(),input.capacity());
            replaceLists(id,input);
            return detail(profile,id);
        });
    }

    Detail update(UUID user,UUID session,String source,UUID id,long version,Input raw) {
        throttle(user,source);
        if(version<0)throw invalid();
        Input input=validate(raw);
        return tx.execute(status->{
            UUID profile=authorize(user,session);
            Detail current=detail(profile,id);
            if(current.version()!=version)throw stale();
            if(!current.status().equals("DRAFT")&&!current.status().equals("CHANGES_REQUESTED"))
                throw fail(HttpStatus.CONFLICT,"COURSE_NOT_EDITABLE");
            requireActiveTaxonomy(input);
            int updated=jdbc.update("""
                    UPDATE courses SET category_code=?,subject_code=?,title=?,description=?,class_type=?,capacity=?,
                        updated_at=CURRENT_TIMESTAMP,version=version+1
                    WHERE id=? AND teacher_profile_id=? AND version=? AND status IN ('DRAFT','CHANGES_REQUESTED') AND synthetic_only AND NOT public_visible
                    """,input.categoryCode(),input.subjectCode(),input.title(),input.description(),input.classType().name(),input.capacity(),id,profile,version);
            if(updated!=1)throw stale();
            replaceLists(id,input);
            return detail(profile,id);
        });
    }

    void discard(UUID user,UUID session,String source,UUID id,long version) {
        throttle(user,source);
        if(version<0)throw invalid();
        tx.executeWithoutResult(status->{
            UUID profile=authorize(user,session);
            Detail current=detail(profile,id);
            if(current.version()!=version)throw stale();
            if(!current.status().equals("DRAFT"))throw fail(HttpStatus.CONFLICT,"COURSE_NOT_DISCARDABLE");
            int deleted=jdbc.update("""
                    DELETE FROM courses WHERE id=? AND teacher_profile_id=? AND version=?
                        AND status='DRAFT' AND synthetic_only AND NOT public_visible
                    """,id,profile,version);
            if(deleted!=1)throw stale();
        });
    }

    UUID authorize(UUID user,UUID session) {
        var access=teachers.lockCourseTeacher(user,session);
        if(access.access()==TeacherCourseAccess.Access.INVALID_SESSION)throw fail(HttpStatus.UNAUTHORIZED,"INVALID_SESSION");
        if(access.access()!=TeacherCourseAccess.Access.AUTHORIZED)throw fail(HttpStatus.FORBIDDEN,"COURSE_MANAGEMENT_NOT_AVAILABLE");
        return access.profileId();
    }

    private void throttle(UUID user,String source) {
        if(!identity.allowMutation("course-draft",user,source,60,300))throw fail(HttpStatus.TOO_MANY_REQUESTS,"RATE_LIMITED");
    }

    void requireActiveTaxonomy(Input input) {
        requireActiveTaxonomy(input.categoryCode(),input.subjectCode());
    }

    void requireActiveTaxonomy(String category,String subject) {
        // Share locks prevent a concurrent taxonomy edit from invalidating the selection.
        var rows=jdbc.query("""
                SELECT s.code FROM education_categories c JOIN education_subjects s ON s.category_code=c.code
                WHERE c.code=? AND s.code=? AND c.active AND s.active FOR SHARE OF c,s
                """,(rs,row)->rs.getString(1),category,subject);
        if(rows.isEmpty())throw fail(HttpStatus.BAD_REQUEST,"INVALID_COURSE_SUBJECT");
    }

    Detail detail(UUID profile,UUID id) {
        List<Detail> rows=jdbc.query("""
                SELECT id,title,description,category_code,subject_code,class_type,capacity,status,version,created_at,updated_at,submitted_at,published_at
                FROM courses WHERE id=? AND teacher_profile_id=? AND (status='DRAFT' OR ?) AND synthetic_only AND NOT public_visible
                """,(rs,row)->new Detail(rs.getObject("id",UUID.class),rs.getString("title"),rs.getString("description"),
                rs.getString("category_code"),rs.getString("subject_code"),CourseClassType.valueOf(rs.getString("class_type")),
                rs.getInt("capacity"),rs.getString("status"),rs.getLong("version"),List.of(),List.of(),
                rs.getObject("created_at",OffsetDateTime.class),rs.getObject("updated_at",OffsetDateTime.class),true,false,rs.getObject("submitted_at",OffsetDateTime.class),
                rs.getObject("published_at",OffsetDateTime.class),List.of()),id,profile,reviewEnabled);
        if(rows.isEmpty())throw fail(HttpStatus.NOT_FOUND,"COURSE_NOT_FOUND");
        var r=rows.getFirst();
        return new Detail(r.id(),r.title(),r.description(),r.categoryCode(),r.subjectCode(),r.classType(),r.capacity(),r.status(),r.version(),
                jdbc.queryForList("SELECT language FROM course_languages WHERE course_id=? ORDER BY language",String.class,id),
                jdbc.queryForList("SELECT objective FROM course_learning_objectives WHERE course_id=? ORDER BY position",String.class,id),
                r.createdAt(),r.updatedAt(),true,false,r.submittedAt(),r.publishedAt(),reviewEnabled?jdbc.query("""
                SELECT reviewed_version,decision,reason_code,decided_at FROM course_review_events WHERE course_id=? ORDER BY reviewed_version DESC LIMIT 100
                """,(rs,row)->new ReviewEvent(rs.getLong(1),rs.getString(2),rs.getString(3),rs.getObject(4,OffsetDateTime.class)),id):List.of());
    }

    private void replaceLists(UUID id,Input input) {
        jdbc.update("DELETE FROM course_languages WHERE course_id=?",id);
        jdbc.update("DELETE FROM course_learning_objectives WHERE course_id=?",id);
        for(String language:input.languages())jdbc.update("INSERT INTO course_languages(course_id,language) VALUES (?,?)",id,language);
        for(int i=0;i<input.learningObjectives().size();i++)
            jdbc.update("INSERT INTO course_learning_objectives(course_id,position,objective) VALUES (?,?,?)",id,i+1,input.learningObjectives().get(i));
    }

    static Input validate(Input raw) {
        if(raw==null||raw.classType()==null||!raw.classType().acceptsCapacity(raw.capacity())
                ||!code(raw.categoryCode())||!code(raw.subjectCode()))throw invalid();
        String title=text(raw.title(),160,false,true);
        String description=text(raw.description(),4000,true,false);
        List<String> languages=labels(raw.languages(),120,true,true);
        List<String> objectives=labels(raw.learningObjectives(),400,false,false);
        return new Input(title,description,raw.categoryCode(),raw.subjectCode(),raw.classType(),raw.capacity(),languages,objectives);
    }

    private static boolean code(String value) { return value!=null&&value.length()<=64&&value.matches("[a-z0-9]+(-[a-z0-9]+)*"); }
    private static String text(String raw,int max,boolean multiline,boolean required) {
        if(raw==null){if(required)throw invalid();return null;}
        if(raw.length()>max||raw.codePoints().anyMatch(c->Character.isISOControl(c)&&(!multiline||(c!='\n'&&c!='\t'&&c!='\r'))))throw invalid();
        String s=raw.strip();
        if(s.isBlank()){if(required)throw invalid();return null;}
        return s;
    }

    private static List<String> labels(List<String> values,int max,boolean nonempty,boolean unique) {
        if(values==null||values.size()>20||(nonempty&&values.isEmpty()))throw invalid();
        var out=new ArrayList<String>();var seen=new HashSet<String>();
        for(String raw:values){
            String value=text(raw,max,false,true);
            if(unique&&!seen.add(value.toLowerCase(Locale.ROOT)))throw invalid();
            out.add(value);
        }
        return List.copyOf(out);
    }

    record Input(String title,String description,String categoryCode,String subjectCode,CourseClassType classType,int capacity,
                 List<String> languages,List<String> learningObjectives) {
        @Override public String toString(){return "CourseDraftInput[redacted]";}
    }
    record Summary(UUID id,String title,String categoryCode,String subjectCode,CourseClassType classType,int capacity,String status,
                   long version,OffsetDateTime updatedAt) {}
    record Page(List<Summary> items,Integer nextOffset) {}
    record Detail(UUID id,String title,String description,String categoryCode,String subjectCode,CourseClassType classType,int capacity,
                  String status,long version,List<String> languages,List<String> learningObjectives,OffsetDateTime createdAt,
                  OffsetDateTime updatedAt,boolean stagingOnly,boolean publicVisible,OffsetDateTime submittedAt,OffsetDateTime publishedAt,
                  List<ReviewEvent> reviewHistory) {
        @Override public String toString(){return "CourseDraftDetail[redacted]";}
    }
    record ReviewEvent(long reviewedVersion,String decision,String reasonCode,OffsetDateTime decidedAt) {}
    static final class CourseFailure extends RuntimeException {
        final HttpStatus status;final String code;
        CourseFailure(HttpStatus status,String code){this.status=status;this.code=code;}
    }
    static CourseFailure fail(HttpStatus status,String code){return new CourseFailure(status,code);}
    private static CourseFailure invalid(){return fail(HttpStatus.BAD_REQUEST,"INVALID_COURSE_DRAFT");}
    private static CourseFailure stale(){return fail(HttpStatus.CONFLICT,"STALE_COURSE");}
}
