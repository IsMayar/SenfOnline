package com.senfonline.identity;

import java.util.Objects;
import java.util.Set;

/**
 * Conservative account-level policy. Resource ownership, teacher approval, guardian
 * verification and entitlement checks remain separate, mandatory controls.
 */
public final class AccountPolicy {
    private AccountPolicy() {}

    public static Set<Role> registrationRoles() {
        // Teacher and guardian status require their own reviewed workflows.
        return Set.of(Role.STUDENT);
    }

    public static boolean mayAuthenticate(AccountStatus status, boolean emailVerified) {
        return Objects.requireNonNull(status) == AccountStatus.ACTIVE && emailVerified;
    }

    public static boolean mayRequestLearningAccess(
            AccountStatus status, boolean emailVerified, EligibilityState eligibility) {
        Objects.requireNonNull(eligibility);
        // Eligibility is necessary, not sufficient. Domain entry points must also apply
        // reviewed age/guardian/consent checks, ownership and enrollment authorization.
        return mayAuthenticate(status, emailVerified) && eligibility == EligibilityState.ELIGIBLE;
    }

    public static boolean mayRequestTeaching(
            AccountStatus status, boolean emailVerified, EligibilityState eligibility,
            Set<Role> roles, boolean teacherApproved) {
        return mayRequestLearningAccess(status, emailVerified, eligibility)
                && Objects.requireNonNull(roles).contains(Role.TEACHER) && teacherApproved;
    }
}
