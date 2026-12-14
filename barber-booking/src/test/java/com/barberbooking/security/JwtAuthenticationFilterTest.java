package com.barberbooking.security;

import com.barberbooking.service.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;

class JwtAuthenticationFilterTest {

    private final TestableJwtAuthenticationFilter filter =
            new TestableJwtAuthenticationFilter();

    @Test
    void skipsJwtForPublicShopGetRoutes() {
        assertPublicGet("/api/shops");
        assertPublicGet("/api/shops/12");
        assertPublicGet("/api/shops/slug/example-shop");
        assertPublicGet("/api/shops/12/image");
        assertPublicGet("/api/shops/12/working-hours");
        assertPublicGet("/api/shops/12/services");
        assertPublicGet("/api/shops/12/availability");
    }

    @Test
    void authenticatesProtectedAppointmentGetRoutes() {
        assertRequiresJwt("/api/shops/12/appointments");
        assertRequiresJwt("/api/shops/12/appointments/34");
        assertRequiresJwt("/api/shops/12/appointments/customer");
    }

    @Test
    void keepsCustomerBookingPublic() {
        assertTrue(shouldSkipJwt("POST", "/api/shops/12/appointments"));
    }

    @Test
    void keepsPasswordRecoveryEndpointsPublic() {
        assertTrue(shouldSkipJwt("GET", "/api/auth/google"));
        assertTrue(shouldSkipJwt("POST", "/api/auth/forgot-password"));
        assertTrue(shouldSkipJwt("POST", "/api/auth/reset-password"));
    }

    private void assertPublicGet(String path) {
        assertTrue(shouldSkipJwt("GET", path), path);
    }

    private void assertRequiresJwt(String path) {
        assertFalse(shouldSkipJwt("GET", path), path);
    }

    private boolean shouldSkipJwt(String method, String path) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setMethod(method);
        request.setServletPath(path);
        return filter.shouldSkipJwt(request);
    }

    private static class TestableJwtAuthenticationFilter
            extends JwtAuthenticationFilter {
        private TestableJwtAuthenticationFilter() {
            super(mock(JwtService.class));
        }

        private boolean shouldSkipJwt(MockHttpServletRequest request) {
            return super.shouldNotFilter(request);
        }
    }
}
