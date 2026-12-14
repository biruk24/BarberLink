package com.barberbooking.service;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class PasswordResetEmailSenderTest {

    @Test
    void sendsPasswordResetEmailThroughResendHttpsApi() {
        RestClient.Builder restClientBuilder = RestClient.builder();
        MockRestServiceServer server =
                MockRestServiceServer.bindTo(restClientBuilder).build();
        PasswordResetEmailSender sender = new PasswordResetEmailSender(
                restClientBuilder.build(),
                "test-api-key",
                "BarberLink <no-reply@example.com>"
        );
        server.expect(requestTo("https://api.resend.com/emails"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer test-api-key"))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(content().json(
                        "{\"from\":\"BarberLink <no-reply@example.com>\","
                                + "\"to\":\"admin@example.com\","
                                + "\"subject\":\"Reset your BarberLink password\","
                                + "\"text\":\"Use the secure link\"}"
                ))
                .andRespond(withSuccess(
                        "{\"id\":\"email-id\"}",
                        MediaType.APPLICATION_JSON
                ));

        sender.send(
                "admin@example.com",
                "Reset your BarberLink password",
                "Use the secure link"
        );

        server.verify();
        assertTrue(sender.isConfigured());
    }

    @Test
    void reportsMissingResendConfigurationBeforeSending() {
        PasswordResetEmailSender sender = new PasswordResetEmailSender(
                RestClient.create(),
                "",
                ""
        );

        assertFalse(sender.isConfigured());
        assertThrows(
                IllegalStateException.class,
                () -> sender.send("admin@example.com", "Reset", "Link")
        );
    }
}
