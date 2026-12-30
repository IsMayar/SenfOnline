package com.senfonline.identity;

import java.util.Set;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class AccountPolicyTests {
    @Test
    void publicRegistrationCannotGrantPrivilegedRoles() {
        assertThat(AccountPolicy.registrationRoles()).containsExactly(Role.STUDENT);
    }

    @Test
    void onlyVerifiedActiveAccountsMayAuthenticate() {
        for (AccountStatus status : AccountStatus.values()) {
            assertThat(AccountPolicy.mayAuthenticate(status, true))
                    .isEqualTo(status == AccountStatus.ACTIVE);
            assertThat(AccountPolicy.mayAuthenticate(status, false)).isFalse();
        }
    }

    @Test
    void onlyEligibleAccountsMayRequestLearningAccess() {
        for (EligibilityState state : EligibilityState.values()) {
            assertThat(AccountPolicy.mayRequestLearningAccess(AccountStatus.ACTIVE, true, state))
                    .isEqualTo(state == EligibilityState.ELIGIBLE);
        }
        assertThat(AccountPolicy.mayRequestLearningAccess(AccountStatus.SUSPENDED, true,
                EligibilityState.ELIGIBLE)).isFalse();
    }

    @Test
    void teacherRoleAloneCannotAuthorizeTeaching() {
        assertThat(AccountPolicy.mayRequestTeaching(AccountStatus.ACTIVE, true,
                EligibilityState.ELIGIBLE, Set.of(Role.TEACHER), false)).isFalse();
        assertThat(AccountPolicy.mayRequestTeaching(AccountStatus.ACTIVE, true,
                EligibilityState.ELIGIBLE, Set.of(Role.STUDENT), true)).isFalse();
        assertThat(AccountPolicy.mayRequestTeaching(AccountStatus.ACTIVE, true,
                EligibilityState.ELIGIBLE, Set.of(Role.TEACHER), true)).isTrue();
    }
}
