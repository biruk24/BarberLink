package com.barberbooking.controller;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;

@RestController
@RequestMapping("/api/auth")
public class GoogleOAuthController {

    private final ObjectProvider<ClientRegistrationRepository>
            clientRegistrationRepositoryProvider;
    private final String frontendUrl;

    public GoogleOAuthController(
            ObjectProvider<ClientRegistrationRepository>
                    clientRegistrationRepositoryProvider,
            @Value("${app.frontend-url:https://barberlink-six.vercel.app}")
            String frontendUrl
    ) {
        this.clientRegistrationRepositoryProvider =
                clientRegistrationRepositoryProvider;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
    }

    @GetMapping("/google")
    public void beginGoogleSignIn(HttpServletResponse response)
            throws IOException {
        if (clientRegistrationRepositoryProvider.getIfAvailable() == null) {
            response.sendRedirect(
                    frontendUrl + "/login#oauthError=google_not_configured"
            );
            return;
        }

        response.sendRedirect("/oauth2/authorization/google");
    }
}
