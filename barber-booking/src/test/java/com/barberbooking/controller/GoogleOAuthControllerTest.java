package com.barberbooking.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GoogleOAuthControllerTest {

    @Mock
    private ObjectProvider<ClientRegistrationRepository>
            clientRegistrationRepositoryProvider;

    @Mock
    private ClientRegistrationRepository clientRegistrationRepository;

    @Test
    void showsTheFrontendWhenGoogleCredentialsAreNotConfigured()
            throws Exception {
        when(clientRegistrationRepositoryProvider.getIfAvailable())
                .thenReturn(null);
        GoogleOAuthController controller = new GoogleOAuthController(
                clientRegistrationRepositoryProvider,
                "https://barberlink-six.vercel.app/"
        );
        MockHttpServletResponse response = new MockHttpServletResponse();

        controller.beginGoogleSignIn(response);

        assertEquals(
                "https://barberlink-six.vercel.app/login#oauthError=google_not_configured",
                response.getRedirectedUrl()
        );
    }

    @Test
    void startsGoogleAuthorizationWhenClientIsConfigured() throws Exception {
        when(clientRegistrationRepositoryProvider.getIfAvailable())
                .thenReturn(clientRegistrationRepository);
        GoogleOAuthController controller = new GoogleOAuthController(
                clientRegistrationRepositoryProvider,
                "https://barberlink-six.vercel.app"
        );
        MockHttpServletResponse response = new MockHttpServletResponse();

        controller.beginGoogleSignIn(response);

        assertEquals(
                "/oauth2/authorization/google",
                response.getRedirectedUrl()
        );
    }
}
