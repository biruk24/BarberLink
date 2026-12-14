package com.barberbooking.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.Map;

@Service
public class PasswordResetEmailSender {

    private static final String RESEND_EMAILS_URL = "https://api.resend.com/emails";

    private final RestClient restClient;
    private final String apiKey;
    private final String fromAddress;

    public PasswordResetEmailSender(
            RestClient.Builder restClientBuilder,
            @Value("${app.mail.resend.api-key:}") String apiKey,
            @Value("${app.mail.from:}") String fromAddress
    ) {
        this.restClient = restClientBuilder.build();
        this.apiKey = apiKey;
        this.fromAddress = fromAddress;
    }

    public boolean isConfigured() {
        return !apiKey.isBlank() && !fromAddress.isBlank();
    }

    public void send(String recipient, String subject, String text) {
        if (!isConfigured()) {
            throw new IllegalStateException("Resend email delivery is not configured");
        }

        restClient.post()
                .uri(RESEND_EMAILS_URL)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of(
                        "from", fromAddress,
                        "to", recipient,
                        "subject", subject,
                        "text", text
                ))
                .retrieve()
                .toBodilessEntity();
    }
}
