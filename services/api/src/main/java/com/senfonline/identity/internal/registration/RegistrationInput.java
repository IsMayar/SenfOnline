package com.senfonline.identity.internal.registration;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.net.IDN;
import java.time.ZoneId;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

public record RegistrationInput(
        @NotBlank @Size(max = 320) String email,
        @NotBlank @Size(min = 15, max = 128) String password,
        @NotBlank @Size(max = 120) String displayName,
        @Size(max = 16) String locale,
        @Size(max = 64) String timeZone) {

    private static final Set<String> LOCALES = Set.of("en", "fa-AF", "ps-AF", "ar");
    private static final Pattern LOCAL = Pattern.compile("[A-Za-z0-9!#$%&'*+/=?^_`{|}~.-]{1,64}");
    private static final Pattern DOMAIN = Pattern.compile("[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?");

    String canonicalEmail() {
        return canonicalize(email);
    }

    public static String canonicalize(String address) {
        if (address == null || address.length() > 320) throw new IllegalArgumentException("Invalid email");
        String trimmed = address.strip();
        int at = trimmed.lastIndexOf('@');
        if (at <= 0 || at == trimmed.length() - 1 || trimmed.indexOf('@') != at) {
            throw new IllegalArgumentException("Invalid email");
        }
        String local = trimmed.substring(0, at);
        if (!LOCAL.matcher(local).matches() || local.startsWith(".") || local.endsWith(".")
                || local.contains("..")) throw new IllegalArgumentException("Invalid email");
        String domain = IDN.toASCII(trimmed.substring(at + 1), IDN.USE_STD3_ASCII_RULES)
                .toLowerCase(Locale.ROOT);
        if (domain.length() > 253 || !DOMAIN.matcher(domain).matches()
                || !domain.contains(".") || domain.contains("..")) throw new IllegalArgumentException("Invalid email");
        String canonical = local.toLowerCase(Locale.ROOT) + "@" + domain;
        if (canonical.length() > 254) throw new IllegalArgumentException("Invalid email");
        return canonical;
    }

    String checkedLocale() {
        if (locale == null || locale.isBlank()) return "en";
        if (!LOCALES.contains(locale)) throw new IllegalArgumentException("Invalid locale");
        return locale;
    }

    String checkedTimeZone() {
        if (timeZone == null || timeZone.isBlank()) return "UTC";
        if (!ZoneId.getAvailableZoneIds().contains(timeZone) && !timeZone.equals("UTC")) {
            throw new IllegalArgumentException("Invalid timezone");
        }
        return timeZone;
    }

    @Override
    public String toString() {
        return "RegistrationInput[redacted]";
    }
}
