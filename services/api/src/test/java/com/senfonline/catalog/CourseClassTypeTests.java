package com.senfonline.catalog;

import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class CourseClassTypeTests {
    @Test void privateIsOneToOneAndGroupHasBoundedCapacity() {
        assertThat(CourseClassType.PRIVATE.acceptsCapacity(1)).isTrue();
        assertThat(CourseClassType.PRIVATE.acceptsCapacity(0)).isFalse();
        assertThat(CourseClassType.PRIVATE.acceptsCapacity(2)).isFalse();
        assertThat(CourseClassType.GROUP.acceptsCapacity(1)).isFalse();
        assertThat(CourseClassType.GROUP.acceptsCapacity(2)).isTrue();
        assertThat(CourseClassType.GROUP.acceptsCapacity(50)).isTrue();
        assertThat(CourseClassType.GROUP.acceptsCapacity(51)).isFalse();
        assertThat(CourseClassType.values()).containsExactly(CourseClassType.PRIVATE,CourseClassType.GROUP);
    }
}
