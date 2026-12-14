package com.barberbooking.service;

import com.barberbooking.model.PasswordResetToken;
import com.barberbooking.model.User;
import com.barberbooking.repository.PasswordResetTokenRepository;
import com.barberbooking.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PasswordResetServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordResetTokenRepository tokenRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private ObjectProvider<JavaMailSender> mailSenderProvider;

    @Mock
    private JavaMailSender mailSender;

    private PasswordResetService passwordResetService;

    @BeforeEach
    void setUp() {
        passwordResetService = new PasswordResetService(
                userRepository,
                tokenRepository,
                passwordEncoder,
                mailSenderProvider,
                "https://barberlink-six.vercel.app",
                "no-reply@barberlink.example"
        );
    }

    @Test
    void sendsOneTimeLinkAndReplacesPasswordUsingItsToken() {
        when(mailSenderProvider.getIfAvailable()).thenReturn(mailSender);
        User user = new User();
        user.setId(7L);
        user.setEmail("admin@example.com");
        user.setRole("ADMIN");
        when(userRepository.findByEmail("admin@example.com"))
                .thenReturn(Optional.of(user));

        ArgumentCaptor<PasswordResetToken> savedToken =
                ArgumentCaptor.forClass(PasswordResetToken.class);
        ArgumentCaptor<SimpleMailMessage> email =
                ArgumentCaptor.forClass(SimpleMailMessage.class);
        when(tokenRepository.save(any(PasswordResetToken.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        passwordResetService.requestPasswordReset(" ADMIN@EXAMPLE.COM ");

        verify(tokenRepository).save(savedToken.capture());
        verify(mailSender).send(email.capture());
        String rawToken = extractToken(email.getValue().getText());
        assertNotEquals(rawToken, savedToken.getValue().getTokenHash());

        when(tokenRepository.findByTokenHashForUpdate(
                savedToken.getValue().getTokenHash()
        )).thenReturn(Optional.of(savedToken.getValue()));
        when(passwordEncoder.encode("new secure password"))
                .thenReturn("encoded-password");

        passwordResetService.resetPassword(rawToken, "new secure password");

        assertEquals("encoded-password", user.getPassword());
        verify(userRepository).save(user);
        verify(tokenRepository).delete(savedToken.getValue());
    }

    @Test
    void doesNotSendMailForUnknownEmail() {
        when(userRepository.findByEmail("unknown@example.com"))
                .thenReturn(Optional.empty());

        passwordResetService.requestPasswordReset("unknown@example.com");

        verify(mailSenderProvider, never()).getIfAvailable();
        verify(mailSender, never()).send(any(SimpleMailMessage.class));
    }

    @Test
    void reportsWhenEmailDeliveryIsNotConfigured() {
        User user = new User();
        user.setId(7L);
        user.setEmail("admin@example.com");
        when(userRepository.findByEmail("admin@example.com"))
                .thenReturn(Optional.of(user));
        when(mailSenderProvider.getIfAvailable()).thenReturn(null);

        ResponseStatusException error = assertThrows(
                ResponseStatusException.class,
                () -> passwordResetService.requestPasswordReset(
                        "admin@example.com"
                )
        );

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, error.getStatusCode());
        assertEquals(
                "Password recovery email is not configured",
                error.getReason()
        );
        verify(tokenRepository, never()).save(any(PasswordResetToken.class));
    }

    @Test
    void reportsWhenEmailDeliveryFails() {
        when(mailSenderProvider.getIfAvailable()).thenReturn(mailSender);
        User user = new User();
        user.setId(7L);
        user.setEmail("admin@example.com");
        when(userRepository.findByEmail("admin@example.com"))
                .thenReturn(Optional.of(user));
        when(tokenRepository.save(any(PasswordResetToken.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        org.mockito.Mockito.doThrow(new MailSendException("SMTP unavailable"))
                .when(mailSender)
                .send(any(SimpleMailMessage.class));

        ResponseStatusException error = assertThrows(
                ResponseStatusException.class,
                () -> passwordResetService.requestPasswordReset(
                        "admin@example.com"
                )
        );

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, error.getStatusCode());
        assertEquals(
                "Unable to send a password reset email right now",
                error.getReason()
        );
    }

    @Test
    void rejectsExpiredResetToken() {
        PasswordResetToken expiredToken = new PasswordResetToken();
        expiredToken.setExpiresAt(LocalDateTime.now().minusMinutes(1));
        when(tokenRepository.findByTokenHashForUpdate(any()))
                .thenReturn(Optional.of(expiredToken));

        assertThrows(
                IllegalArgumentException.class,
                () -> passwordResetService.resetPassword("expired-token", "new secure password")
        );

        verify(userRepository, never()).save(any(User.class));
    }

    private String extractToken(String emailBody) {
        Matcher matcher = Pattern.compile("#resetToken=([A-Za-z0-9_-]+)")
                .matcher(emailBody);
        if (!matcher.find()) {
            throw new AssertionError("Reset link token was not included in the email");
        }
        return matcher.group(1);
    }
}
