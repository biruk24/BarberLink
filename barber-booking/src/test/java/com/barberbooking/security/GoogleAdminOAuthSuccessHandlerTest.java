package com.barberbooking.security;

import com.barberbooking.model.User;
import com.barberbooking.repository.UserRepository;
import com.barberbooking.service.JwtService;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;

import java.util.Optional;

import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GoogleAdminOAuthSuccessHandlerTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private JwtService jwtService;

    @Mock
    private HttpServletResponse response;

    @Mock
    private OAuth2AuthenticationToken authentication;

    @Mock
    private OidcUser googleUser;

    private GoogleAdminOAuthSuccessHandler successHandler;

    @BeforeEach
    void setUp() {
        successHandler = new GoogleAdminOAuthSuccessHandler(
                userRepository,
                jwtService,
                "https://barberlink-six.vercel.app/"
        );
        when(authentication.getPrincipal()).thenReturn(googleUser);
        when(googleUser.getEmail()).thenReturn("person@example.com");
        when(googleUser.getEmailVerified()).thenReturn(true);
    }

    @Test
    void doesNotAllowGoogleSignInToPromoteANonAdminAccount() throws Exception {
        User barber = new User();
        barber.setEmail("person@example.com");
        barber.setRole("BARBER");
        when(userRepository.findByEmail("person@example.com"))
                .thenReturn(Optional.of(barber));

        successHandler.onAuthenticationSuccess(null, response, authentication);

        verify(response).sendRedirect(
                "https://barberlink-six.vercel.app/login#oauthError=google_account_not_allowed"
        );
        verify(jwtService, never()).generateToken(
                barber.getId(),
                barber.getEmail(),
                barber.getRole()
        );
    }

    @Test
    void issuesJwtOnlyForAnExistingAdminWithVerifiedGoogleEmail() throws Exception {
        User admin = new User();
        admin.setId(5L);
        admin.setEmail("person@example.com");
        admin.setRole("ADMIN");
        when(userRepository.findByEmail("person@example.com"))
                .thenReturn(Optional.of(admin));
        when(jwtService.generateToken(5L, "person@example.com", "ADMIN"))
                .thenReturn("signed-jwt");

        successHandler.onAuthenticationSuccess(null, response, authentication);

        verify(response).sendRedirect(
                "https://barberlink-six.vercel.app/login#token=signed-jwt&role=ADMIN"
        );
    }
}
