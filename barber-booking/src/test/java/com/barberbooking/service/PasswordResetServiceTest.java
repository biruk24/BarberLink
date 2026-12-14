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
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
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
    private PasswordResetEmailSender emailSender;

    private PasswordResetService passwordResetService;

    @BeforeEach
    void setUp() {
        passwordResetService = new PasswordResetService(
                userRepository,
                tokenRepository,
                passwordEncoder,
                emailSender,
                "https://barberlink-six.vercel.app"
        );
    }

    @Test
    void sendsOneTimeLinkAndReplacesPasswordUsingItsToken() {
        when(emailSender.isConfigured()).thenReturn(true);
        User user = new User();
        user.setId(7L);
        user.setEmail("admin@example.com");
        user.setRole("ADMIN");
        when(userRepository.findByEmail("admin@example.com"))
                .thenReturn(Optional.of(user));

        ArgumentCaptor<PasswordResetToken> savedToken =
                ArgumentCaptor.forClass(PasswordResetToken.class);
        ArgumentCaptor<String> emailBody = ArgumentCaptor.forClass(String.class);
        when(tokenRepository.save(any(PasswordResetToken.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        passwordResetService.requestPasswordReset(" ADMIN@EXAMPLE.COM ");

        verify(tokenRepository).save(savedToken.capture());
        verify(emailSender).send(
                eq("admin@example.com"),
                eq("Reset your BarberLink password"),
                emailBody.capture()
        );
        String rawToken = extractToken(emailBody.getValue());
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

        verify(emailSender, never()).send(any(), any(), any());
    }

    @Test
    void reportsWhenEmailDeliveryIsNotConfigured() {
        User user = new User();
        user.setId(7L);
        user.setEmail("admin@example.com");
        when(userRepository.findByEmail("admin@example.com"))
                .thenReturn(Optional.of(user));
        when(emailSender.isConfigured()).thenReturn(false);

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
        verify(emailSender, never()).send(any(), any(), any());
        verify(tokenRepository, never()).save(any(PasswordResetToken.class));
    }

    @Test
    void reportsWhenEmailDeliveryFails() {
        when(emailSender.isConfigured()).thenReturn(true);
        User user = new User();
        user.setId(7L);
        user.setEmail("admin@example.com");
        when(userRepository.findByEmail("admin@example.com"))
                .thenReturn(Optional.of(user));
        when(tokenRepository.save(any(PasswordResetToken.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        doThrow(new RestClientException("Resend unavailable"))
                .when(emailSender)
                .send(any(), any(), any());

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
