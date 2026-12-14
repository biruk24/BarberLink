package com.barberbooking.service;

import com.barberbooking.model.PasswordResetToken;
import com.barberbooking.model.User;
import com.barberbooking.repository.PasswordResetTokenRepository;
import com.barberbooking.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Optional;

@Service
public class PasswordResetService {

    private static final Logger logger =
            LoggerFactory.getLogger(PasswordResetService.class);
    private static final int TOKEN_BYTES = 32;
    private static final int TOKEN_EXPIRY_MINUTES = 30;

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository tokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final SecureRandom secureRandom = new SecureRandom();
    private final String frontendUrl;
    private final String mailFrom;

    public PasswordResetService(
            UserRepository userRepository,
            PasswordResetTokenRepository tokenRepository,
            PasswordEncoder passwordEncoder,
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${app.frontend-url:https://barberlink-six.vercel.app}")
            String frontendUrl,
            @Value("${app.mail.from:}")
            String mailFrom
    ) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.mailSenderProvider = mailSenderProvider;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
        this.mailFrom = mailFrom;
    }

    @Transactional
    public void requestPasswordReset(String requestedEmail) {
        String email = requestedEmail.trim().toLowerCase(Locale.ROOT);
        Optional<User> matchingUser = userRepository.findByEmail(email);

        if (matchingUser.isEmpty()) {
            return;
        }

        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (mailSender == null) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Password recovery email is not configured"
            );
        }

        User user = matchingUser.get();
        LocalDateTime now = LocalDateTime.now();
        tokenRepository.deleteAllByExpiresAtBefore(now);
        tokenRepository.deleteAllByUser_Id(user.getId());

        String rawToken = createToken();
        PasswordResetToken resetToken = new PasswordResetToken();
        resetToken.setTokenHash(hashToken(rawToken));
        resetToken.setUser(user);
        resetToken.setCreatedAt(now);
        resetToken.setExpiresAt(now.plusMinutes(TOKEN_EXPIRY_MINUTES));
        tokenRepository.save(resetToken);

        String resetUrl = frontendUrl
                + "/login#resetToken="
                + URLEncoder.encode(rawToken, StandardCharsets.UTF_8);

        SimpleMailMessage message = new SimpleMailMessage();
        if (!mailFrom.isBlank()) {
            message.setFrom(mailFrom);
        }
        message.setTo(user.getEmail());
        message.setSubject("Reset your BarberLink password");
        message.setText(
                "We received a request to reset your BarberLink password.\n\n"
                        + "Use this one-time link within 30 minutes:\n"
                        + resetUrl
                        + "\n\nIf you did not request this, you can ignore this email."
        );

        try {
            mailSender.send(message);
        } catch (MailException exception) {
            logger.error("Unable to send a password reset email", exception);
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Unable to send a password reset email right now"
            );
        }
    }

    @Transactional
    public void resetPassword(String rawToken, String newPassword) {
        String tokenHash = hashToken(rawToken);
        LocalDateTime now = LocalDateTime.now();

        PasswordResetToken resetToken = tokenRepository
                .findByTokenHashForUpdate(tokenHash)
                .filter(token -> token.getExpiresAt().isAfter(now))
                .orElseThrow(() -> new IllegalArgumentException(
                        "This password reset link is invalid or has expired"
                ));

        User user = resetToken.getUser();
        user.setPassword(passwordEncoder.encode(newPassword));
        user.setUpdatedAt(now);
        userRepository.save(user);
        tokenRepository.delete(resetToken);
    }

    private String createToken() {
        byte[] tokenBytes = new byte[TOKEN_BYTES];
        secureRandom.nextBytes(tokenBytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(tokenBytes);
    }

    private String hashToken(String rawToken) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is not available", exception);
        }
    }
}
