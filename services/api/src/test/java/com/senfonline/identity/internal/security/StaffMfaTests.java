package com.senfonline.identity.internal.security;

import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class StaffMfaTests {
    @Test
    void rfc6238Sha1VectorsTruncatedToSixDigits() {
        byte[] seed = "12345678901234567890".getBytes(StandardCharsets.US_ASCII);
        assertThat(StaffMfa.totp(seed, 59L / 30)).isEqualTo("287082");
        assertThat(StaffMfa.totp(seed, 1111111109L / 30)).isEqualTo("081804");
        assertThat(StaffMfa.totp(seed, 2000000000L / 30)).isEqualTo("279037");
    }
}
