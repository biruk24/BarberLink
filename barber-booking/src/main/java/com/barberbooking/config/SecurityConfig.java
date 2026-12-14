
        package com.barberbooking.config;

import com.barberbooking.security.JwtAuthenticationFilter;
import com.barberbooking.security.GoogleAdminOAuthSuccessHandler;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfigurationSource;

@Configuration
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final ObjectProvider<ClientRegistrationRepository>
            clientRegistrationRepositoryProvider;
    private final GoogleAdminOAuthSuccessHandler googleOAuthSuccessHandler;
    private final String frontendUrl;

    public SecurityConfig(
            JwtAuthenticationFilter jwtAuthenticationFilter,
            ObjectProvider<ClientRegistrationRepository>
                    clientRegistrationRepositoryProvider,
            GoogleAdminOAuthSuccessHandler googleOAuthSuccessHandler,
            @Value("${app.frontend-url:https://barberlink-six.vercel.app}")
            String frontendUrl
    ) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.clientRegistrationRepositoryProvider =
                clientRegistrationRepositoryProvider;
        this.googleOAuthSuccessHandler = googleOAuthSuccessHandler;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationEntryPoint authenticationEntryPoint() {
        return (request, response, exception) -> {
            response.setStatus(HttpStatus.UNAUTHORIZED.value());
            response.setContentType("application/json");
            response.setCharacterEncoding("UTF-8");

            response.getWriter().write(
                    "{\"message\":\"Authentication is required to access this resource\"}"
            );
        };
    }

    @Bean
    public AccessDeniedHandler accessDeniedHandler() {
        return (request, response, exception) -> {
            response.setStatus(HttpStatus.FORBIDDEN.value());
            response.setContentType("application/json");
            response.setCharacterEncoding("UTF-8");

            response.getWriter().write(
                    "{\"message\":\"You are not allowed to access this resource\"}"
            );
        };
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            CorsConfigurationSource corsConfigurationSource
    ) throws Exception {

        http
                .cors(cors -> cors.configurationSource(corsConfigurationSource))

                .csrf(csrf -> csrf.disable())

                .sessionManagement(session ->
                        session.sessionCreationPolicy(
                                SessionCreationPolicy.STATELESS
                        )
                )

                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint(authenticationEntryPoint())
                        .accessDeniedHandler(accessDeniedHandler())
                )

                .authorizeHttpRequests(auth -> auth

                        // Public registration and login
                        .requestMatchers(
                                "/api/auth/register",
                                "/api/auth/login",
                                "/api/auth/google",
                                "/api/auth/forgot-password",
                                "/api/auth/reset-password",
                                "/oauth2/**",
                                "/login/oauth2/**"
                        ).permitAll()

                        // ADMIN ONLY
                        .requestMatchers("/api/admin/**")
                        .hasRole("ADMIN")

                        // Public list of all shops
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/shops"
                        ).permitAll()

                        // Public shop lookup by slug
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/shops/slug/**"
                        ).permitAll()

                        // Public shop images are displayed on customer pages
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/shops/*/image"
                        ).permitAll()

                        // Public working hours
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/shops/*/working-hours"
                        ).permitAll()

                        // Public shop details
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/shops/*"
                        ).permitAll()

                        // Public services
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/shops/*/services"
                        ).permitAll()

                        // Public availability
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/shops/*/availability"
                        ).permitAll()

                        // Customers can book without logging in
                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/shops/*/appointments"
                        ).permitAll()

                        // Permit Spring error endpoint
                        .requestMatchers("/error").permitAll()

                        // Everything else requires authentication
                        .anyRequest().authenticated()
                )

                .formLogin(form -> form.disable())
                .httpBasic(basic -> basic.disable())

                .addFilterBefore(
                        jwtAuthenticationFilter,
                        UsernamePasswordAuthenticationFilter.class
                );

        if (clientRegistrationRepositoryProvider.getIfAvailable() != null) {
            http.oauth2Login(oauth2 -> oauth2
                    .successHandler(googleOAuthSuccessHandler)
                    .failureHandler((request, response, exception) ->
                            response.sendRedirect(
                                    frontendUrl
                                            + "/login#oauthError=google_login_failed"
                            )
                    )
            );
        }

        return http.build();
    }
}

