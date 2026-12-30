package com.senfonline.identity;

/** Implemented account capabilities only; role names alone grant no privilege. */
public enum AccountPermission {
    PROFILE_READ("profile:read"),
    PROFILE_WRITE("profile:write");

    private final String key;

    AccountPermission(String key) { this.key = key; }
    public String key() { return key; }
}
