package com.senfonline.identity.internal.registration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "senfonline.registration.enabled", havingValue = "true")
class SmtpRegistrationMailer implements RegistrationMailer {
    private final JavaMailSender sender;
    private final String from;

    SmtpRegistrationMailer(JavaMailSender sender, @Value("${senfonline.registration.from-email:}") String from) {
        if (from.isBlank()) throw new IllegalArgumentException("Registration sender address is required");
        this.sender = sender;
        this.from = from;
    }

    @Override
    public void sendVerification(String email, String token) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(email);
        message.setSubject("Verify your SenfOnline account");
        message.setText("Enter this verification token in SenfOnline:\n\n" + token
                + "\n\nIt expires in 30 minutes. If you did not request this, ignore this email.");
        sender.send(message);
    }
    @Override
    public void sendPasswordReset(String email, String token) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(email);
        message.setSubject("Reset your SenfOnline password");
        message.setText("Enter this password reset token in SenfOnline:\n\n" + token
                + "\n\nIt expires in 15 minutes. If you did not request it, ignore this email.");
        sender.send(message);
    }

    @Override
    public void sendPasswordChanged(String email) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(email);
        message.setSubject("Your SenfOnline password was reset");
        message.setText("Your password was reset and existing sessions were signed out. "
                + "If this was not you, contact SenfOnline support.");
        sender.send(message);
    }
}
