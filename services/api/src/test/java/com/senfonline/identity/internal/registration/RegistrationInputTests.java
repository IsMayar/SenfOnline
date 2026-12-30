package com.senfonline.identity.internal.registration;

import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RegistrationInputTests {
    @Test
    void canonicalizesCommonEmailAndInternationalDomain() {
        assertThat(RegistrationInput.canonicalize("  Student@Example.COM  ")).isEqualTo("student@example.com");
        assertThat(RegistrationInput.canonicalize("student@bücher.example"))
                .isEqualTo("student@xn--bcher-kva.example");
    }

    @Test
    void invalidEmailCannotPass() {
        for (String value : new String[]{"abc", "student@localhost", "a..b@example.com", "student@example..com",
                "a@b@example.com", "a\n@example.com"}) {
            assertThatThrownBy(() -> RegistrationInput.canonicalize(value)).isInstanceOf(IllegalArgumentException.class);
        }
    }

    @Test
    void randomTokensAreOpaqueAndHashable() {
        String first = VerificationTokens.generate();
        String second = VerificationTokens.generate();
        assertThat(first).hasSize(43).isNotEqualTo(second);
        assertThat(VerificationTokens.validFormat(first)).isTrue();
        assertThat(VerificationTokens.digest(first)).matches("[a-f0-9]{64}").isNotEqualTo(first);
    }
}
