package com.barberbooking.security;

import com.barberbooking.model.User;
import com.barberbooking.repository.UserRepository;
import com.barberbooking.service.JwtService;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Optional;

@Component
public class GoogleAdminOAuthSuccessHandler
        implements AuthenticationSuccessHandler {

    private final UserRepository userRepository;
    private final JwtService jwtService;
    private final String frontendUrl;

    public GoogleAdminOAuthSuccessHandler(
            UserRepository userRepository,
            JwtService jwtService,
            @Value("${app.frontend-url:https://barberlink-six.vercel.app}")
            String frontendUrl
    ) {
        this.userRepository = userRepository;
        this.jwtService = jwtService;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
    }

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication
    ) throws IOException, ServletException {
        if (!(authentication instanceof OAuth2AuthenticationToken)
                || !(authentication.getPrincipal() instanceof OidcUser googleUser)
                || !Boolean.TRUE.equals(googleUser.getEmailVerified())
                || googleUser.getEmail() == null) {
            redirectToLogin(response, "google_account_not_allowed");
            return;
        }

        String email = googleUser.getEmail().trim().toLowerCase(Locale.ROOT);
        Optional<User> matchingUser = userRepository.findByEmail(email);
        if (matchingUser.isEmpty()
                || !"ADMIN".equalsIgnoreCase(matchingUser.get().getRole())) {
            redirectToLogin(response, "google_account_not_allowed");
            return;
        }

        User admin = matchingUser.get();
        String token = jwtService.generateToken(
                admin.getId(),
                admin.getEmail(),
                admin.getRole()
        );
        response.sendRedirect(
                frontendUrl
                        + "/login#token="
                        + URLEncoder.encode(token, StandardCharsets.UTF_8)
                        + "&role=ADMIN"
        );
    }

    private void redirectToLogin(
            HttpServletResponse response,
            String error
    ) throws IOException {
        response.sendRedirect(frontendUrl + "/login#oauthError=" + error);
    }
}
