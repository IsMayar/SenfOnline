package com.senfonline.catalog.internal;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@Transactional
@EnabledIfEnvironmentVariable(named="SENF_DB_SMOKE",matches="true")
class CatalogSchemaTests {
    @Autowired JdbcTemplate jdbc;

    private UUID user() {
        UUID id=UUID.randomUUID();
        jdbc.update("INSERT INTO users (id,email_normalized,password_hash,display_name) VALUES (?,?,?,?)",
                id,id+"@example.invalid","test-hash","Synthetic catalog user");
        return id;
    }

    private UUID profile() {
        UUID owner=user(), reviewer=user(), application=UUID.randomUUID(), review=UUID.randomUUID(), profile=UUID.randomUUID();
        jdbc.update("INSERT INTO teacher_applications(id,applicant_user_id) VALUES (?,?)",application,owner);
        jdbc.update("""
                UPDATE teacher_applications SET status='SUBMITTED',version=1,submitted_at=CURRENT_TIMESTAMP,
                headline='Test teacher',biography='Test bio',qualifications_summary='Test qualification',years_experience=1 WHERE id=?
                """,application);
        jdbc.update("""
                INSERT INTO teacher_application_reviews(id,application_id,applicant_user_id,reviewer_user_id,submitted_version,decision,decision_code)
                VALUES (?,?,?,?,1,'APPROVED','QUALIFICATIONS_ACCEPTED')
                """,review,application,owner,reviewer);
        jdbc.update("UPDATE teacher_applications SET status='APPROVED',version=2,decided_at=CURRENT_TIMESTAMP WHERE id=?",application);
        jdbc.update("INSERT INTO teacher_profiles(id,application_id,teacher_user_id,review_id,display_name,activated_by) VALUES (?,?,?,?,?,?)",
                profile,application,owner,review,"Synthetic teacher",reviewer);
        return profile;
    }

    private UUID course(UUID profile,String category,String subject,String type,int capacity) {
        UUID id=UUID.randomUUID();
        jdbc.update("""
                INSERT INTO courses(id,teacher_profile_id,category_code,subject_code,title,class_type,capacity)
                VALUES (?,?,?,?,?,?,?)
                """,id,profile,category,subject,"Synthetic live course",type,capacity);
        return id;
    }

    @Test void starterTaxonomyHasLocalizedNamesAndCanGrow() {
        assertThat(jdbc.queryForObject("SELECT count(*) FROM education_categories",Long.class)).isGreaterThanOrEqualTo(16L);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM education_subjects",Long.class)).isGreaterThanOrEqualTo(40L);
        assertThat(jdbc.queryForList("SELECT locale FROM education_category_translations WHERE category_code='mathematics'",String.class))
                .containsExactlyInAnyOrder("en","fa-AF","ps-AF","ar");
        assertThat(jdbc.queryForObject("SELECT name FROM education_subject_translations WHERE category_code='languages' AND subject_code='pashto' AND locale='ps-AF'",String.class)).isEqualTo("پښتو");
        jdbc.update("INSERT INTO education_categories(code,display_order) VALUES ('test-new-category',1000)");
        jdbc.update("INSERT INTO education_subjects(category_code,code,display_order) VALUES ('test-new-category','test-new-subject',10)");
    }

    @Test void privateAndGroupDraftsDefaultToNonPublicWithUnrestrictedLanguages() {
        UUID profile=profile(), privateCourse=course(profile,"mathematics","algebra","PRIVATE",1);
        UUID group=course(profile,"languages","pashto","GROUP",12);
        assertThat(jdbc.queryForMap("SELECT status,version,synthetic_only,public_visible FROM courses WHERE id=?",privateCourse))
                .containsEntry("status","DRAFT").containsEntry("version",0L).containsEntry("synthetic_only",true).containsEntry("public_visible",false);
        jdbc.update("INSERT INTO course_languages VALUES (?,?)",group,"日本語");
        jdbc.update("INSERT INTO course_languages VALUES (?,?)",group,"پښتو");
        jdbc.update("INSERT INTO course_languages VALUES (?,?)",group,"Português");
        assertThat(jdbc.queryForList("SELECT language FROM course_languages WHERE course_id=?",String.class,group))
                .containsExactlyInAnyOrder("日本語","پښتو","Português");
    }

    @Test void rejectsMismatchedCategoryAndSubject() {
        UUID profile=profile();
        assertThatThrownBy(()->course(profile,"mathematics","pashto","PRIVATE",1)).isInstanceOf(DataIntegrityViolationException.class);
    }
    @Test void rejectsPrivateCapacityGreaterThanOne() {
        UUID profile=profile();
        assertThatThrownBy(()->course(profile,"mathematics","algebra","PRIVATE",2)).isInstanceOf(DataIntegrityViolationException.class);
    }
    @Test void rejectsGroupCapacityOfOne() {
        UUID profile=profile();
        assertThatThrownBy(()->course(profile,"mathematics","algebra","GROUP",1)).isInstanceOf(DataIntegrityViolationException.class);
    }
    @Test void rejectsNonLiveClassType() {
        UUID profile=profile();
        assertThatThrownBy(()->course(profile,"mathematics","algebra","RECORDED",1)).isInstanceOf(DataIntegrityViolationException.class);
    }
    @Test void rejectsUnapprovedProfileReference() {
        assertThatThrownBy(()->course(UUID.randomUUID(),"mathematics","algebra","PRIVATE",1)).isInstanceOf(DataIntegrityViolationException.class);
    }
    @Test void disallowsPublicVisibility() {
        UUID id=course(profile(),"mathematics","algebra","PRIVATE",1);
        assertThatThrownBy(()->jdbc.update("UPDATE courses SET public_visible=true WHERE id=?",id)).isInstanceOf(DataIntegrityViolationException.class);
    }
    @Test void disallowsPublicationWithoutReviewTimestamps() {
        UUID id=course(profile(),"mathematics","algebra","PRIVATE",1);
        assertThatThrownBy(()->jdbc.update("UPDATE courses SET status='PUBLISHED' WHERE id=?",id)).isInstanceOf(DataIntegrityViolationException.class);
    }
    @Test void rejectsCaseInsensitiveLanguageDuplicate() {
        UUID id=course(profile(),"mathematics","algebra","PRIVATE",1);
        jdbc.update("INSERT INTO course_languages VALUES (?,?)",id,"English");
        assertThatThrownBy(()->jdbc.update("INSERT INTO course_languages VALUES (?,?)",id,"english")).isInstanceOf(DataIntegrityViolationException.class);
    }
}
