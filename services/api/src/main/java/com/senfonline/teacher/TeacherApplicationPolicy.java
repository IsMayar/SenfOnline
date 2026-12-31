package com.senfonline.teacher;

import com.senfonline.identity.AccountPolicy;
import com.senfonline.identity.AccountStatus;
import com.senfonline.identity.AgeBand;
import com.senfonline.identity.EligibilityState;
import com.senfonline.identity.Role;
import java.util.Set;
import java.util.UUID;

/** Necessary conditions only. No application endpoints or production eligibility checks exist yet. */
public final class TeacherApplicationPolicy {
    private TeacherApplicationPolicy() {}

    public static boolean isCandidate(AccountStatus status, boolean emailVerified,
                                      AgeBand ageBand, EligibilityState eligibility) {
        // Self-declared age is not verified identity. Only synthetic testing is supported here.
        return ageBand == AgeBand.AGE_18_PLUS
                && AccountPolicy.mayRequestLearningAccess(status, emailVerified, eligibility);
    }

    public static boolean mayApplicantTransition(TeacherApplicationStatus from, TeacherApplicationStatus to) {
        return (from == TeacherApplicationStatus.DRAFT
                    && (to == TeacherApplicationStatus.SUBMITTED || to == TeacherApplicationStatus.WITHDRAWN))
                || (from == TeacherApplicationStatus.SUBMITTED && to == TeacherApplicationStatus.WITHDRAWN);
    }

    public static boolean mayAdminReview(Set<Role> roles, boolean freshMfa,
                                         UUID reviewer, UUID applicant,
                                         TeacherApplicationStatus from, TeacherApplicationStatus to) {
        return roles != null && roles.contains(Role.ADMIN) && freshMfa
                && reviewer != null && applicant != null && !reviewer.equals(applicant)
                && from == TeacherApplicationStatus.SUBMITTED
                && (to == TeacherApplicationStatus.APPROVED || to == TeacherApplicationStatus.REJECTED);
    }
}
