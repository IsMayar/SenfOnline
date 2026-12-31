package com.senfonline.teacher;

import com.senfonline.identity.AccountStatus;
import com.senfonline.identity.AgeBand;
import com.senfonline.identity.EligibilityState;
import com.senfonline.identity.Role;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import static com.senfonline.teacher.TeacherApplicationStatus.*;
import static org.assertj.core.api.Assertions.assertThat;

class TeacherApplicationPolicyTests {
    @Test
    void candidateMustBeActiveVerifiedEligibleAndSelfDeclaredAdult() {
        assertThat(TeacherApplicationPolicy.isCandidate(AccountStatus.ACTIVE, true,
                AgeBand.AGE_18_PLUS, EligibilityState.ELIGIBLE)).isTrue();
        for (AgeBand age : AgeBand.values()) {
            assertThat(TeacherApplicationPolicy.isCandidate(AccountStatus.ACTIVE, true,
                    age, EligibilityState.ELIGIBLE)).isEqualTo(age == AgeBand.AGE_18_PLUS);
        }
        for (AccountStatus status : AccountStatus.values()) {
            assertThat(TeacherApplicationPolicy.isCandidate(status, true,
                    AgeBand.AGE_18_PLUS, EligibilityState.ELIGIBLE)).isEqualTo(status == AccountStatus.ACTIVE);
        }
        for (EligibilityState state : EligibilityState.values()) {
            assertThat(TeacherApplicationPolicy.isCandidate(AccountStatus.ACTIVE, true,
                    AgeBand.AGE_18_PLUS, state)).isEqualTo(state == EligibilityState.ELIGIBLE);
        }
        assertThat(TeacherApplicationPolicy.isCandidate(AccountStatus.ACTIVE, false,
                AgeBand.AGE_18_PLUS, EligibilityState.ELIGIBLE)).isFalse();
    }

    @Test
    void applicantCannotApproveOrReopenApplication() {
        for (TeacherApplicationStatus from : values()) {
            for (TeacherApplicationStatus to : values()) {
                boolean expected = (from == DRAFT && (to == SUBMITTED || to == WITHDRAWN))
                        || (from == SUBMITTED && to == WITHDRAWN);
                assertThat(TeacherApplicationPolicy.mayApplicantTransition(from, to)).isEqualTo(expected);
            }
        }
    }

    @Test
    void reviewRequiresIndependentAdminWithFreshMfaAndSubmittedApplication() {
        UUID reviewer = UUID.randomUUID();
        UUID applicant = UUID.randomUUID();
        for (TeacherApplicationStatus from : values()) {
            for (TeacherApplicationStatus to : values()) {
                assertThat(TeacherApplicationPolicy.mayAdminReview(Set.of(Role.ADMIN), true,
                        reviewer, applicant, from, to)).isEqualTo(from == SUBMITTED && (to == APPROVED || to == REJECTED));
            }
        }
        for (Role role : Role.values()) {
            assertThat(TeacherApplicationPolicy.mayAdminReview(Set.of(role), true,
                    reviewer, applicant, SUBMITTED, APPROVED)).isEqualTo(role == Role.ADMIN);
        }
        assertThat(TeacherApplicationPolicy.mayAdminReview(Set.of(Role.ADMIN), false,
                reviewer, applicant, SUBMITTED, APPROVED)).isFalse();
        assertThat(TeacherApplicationPolicy.mayAdminReview(Set.of(Role.ADMIN), true,
                applicant, applicant, SUBMITTED, APPROVED)).isFalse();
        assertThat(TeacherApplicationPolicy.mayAdminReview(Set.of(Role.ADMIN), true,
                null, applicant, SUBMITTED, APPROVED)).isFalse();
    }
}
