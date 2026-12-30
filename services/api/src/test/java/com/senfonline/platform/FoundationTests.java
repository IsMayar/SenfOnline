package com.senfonline.platform;

import com.senfonline.SenfOnlineApplication;
import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;
import static org.assertj.core.api.Assertions.assertThat;

class FoundationTests {
    @Test
    void healthContract() {
        assertThat(new HealthController().health()).containsEntry("status", "UP");
    }

    @Test
    void moduleBoundaries() {
        ApplicationModules.of(SenfOnlineApplication.class).verify();
    }
}
