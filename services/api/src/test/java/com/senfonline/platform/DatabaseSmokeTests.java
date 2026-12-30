package com.senfonline.platform;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@EnabledIfEnvironmentVariable(named = "SENF_DB_SMOKE", matches = "true")
class DatabaseSmokeTests {
    @Autowired
    JdbcTemplate jdbc;

    @Test
    void flywayBaselineExists() {
        assertThat(jdbc.queryForObject("SELECT count(*) FROM platform_schema_baseline", Long.class)).isEqualTo(1L);
    }
}
