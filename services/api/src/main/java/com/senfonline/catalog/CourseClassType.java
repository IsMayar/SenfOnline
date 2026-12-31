package com.senfonline.catalog;

/** Live class formats; a course never represents a prerecorded upload. */
public enum CourseClassType {
    PRIVATE, GROUP;

    /** Initial synthetic draft capacity limits, matching the database constraint. */
    public boolean acceptsCapacity(int capacity) {
        return switch (this) {
            case PRIVATE -> capacity == 1;
            case GROUP -> capacity >= 2 && capacity <= 50;
        };
    }
}
