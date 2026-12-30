package com.senfonline.identity.internal.registration;

interface RegistrationMailer {
    void sendVerification(String email, String token);
}
