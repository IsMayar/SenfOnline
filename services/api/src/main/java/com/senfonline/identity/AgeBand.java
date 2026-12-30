package com.senfonline.identity;

/** Self-declared coarse age, never evidence of identity or legally verified consent. */
public enum AgeBand {
    UNKNOWN, UNDER_13, AGE_13_17, AGE_18_PLUS;

    public boolean minor() { return this == UNDER_13 || this == AGE_13_17; }
}
