package com.roomwallah.identity.infrastructure.adapter;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.roomwallah.identity.domain.port.AuthType;
import com.roomwallah.identity.domain.port.AuthenticationProviderStrategy;
import com.roomwallah.user.entity.AccountStatus;
import com.roomwallah.user.entity.User;
import com.roomwallah.user.entity.UserPreferences;
import com.roomwallah.user.entity.UserRole;
import com.roomwallah.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Slf4j
@Component
@RequiredArgsConstructor
public class GoogleAuthenticationProviderStrategy implements AuthenticationProviderStrategy {

    private static final Set<String> VALID_ISSUERS = Set.of(
            "https://accounts.google.com",
            "accounts.google.com"
    );

    private final UserRepository userRepository;
    private final Clock clock;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    @Value("${google.client-id:${GOOGLE_CLIENT_ID:}}")
    private String googleClientId;

    @Value("${roomwallah.auth.allow-mock-google:false}")
    private boolean allowMockGoogle;

    @Override
    public boolean supports(AuthType type) {
        return AuthType.GOOGLE == type;
    }

    @Override
    public User authenticate(String identity, String credentials) {
        if (credentials == null || credentials.isBlank()) {
            throw new IllegalArgumentException("Google ID Token is required");
        }

        GoogleTokenClaims claims;
        if (allowMockGoogle && credentials.startsWith("mock-google-token-")) {
            claims = parseMockClaims(credentials);
        } else {
            claims = verifyGoogleIdToken(credentials.trim());
        }

        String normalizedEmail = claims.email().trim().toLowerCase();
        String sub = claims.sub().trim();
        String name = claims.name();

        // Find or auto-provision the user securely by verified email or provider subject
        Optional<User> userOpt = userRepository.findByEmail(normalizedEmail);
        if (userOpt.isEmpty()) {
            userOpt = userRepository.findByProviderAndProviderId("GOOGLE", sub);
        }

        User user;
        if (userOpt.isPresent()) {
            user = userOpt.get();
            // Securely link Google identity to existing verified email account without removing password capability
            if (user.getProviderId() == null || !sub.equals(user.getProviderId())) {
                if (user.getProvider() == null || "LOCAL".equalsIgnoreCase(user.getProvider())) {
                    user.setProvider("GOOGLE");
                }
                user.setProviderId(sub);
            }
            if (!user.isEmailVerified()) {
                user.setEmailVerified(true);
                user.setEmailVerifiedAt(Instant.now(clock));
            }
            if ((user.getFullName() == null || user.getFullName().isBlank()) && name != null && !name.isBlank()) {
                user.setFullName(name.trim());
            }
            user = userRepository.save(user);
        } else {
            UserRole requestedRole = resolveRequestedRole(identity);
            user = new User();
            user.setFullName(name != null && !name.isBlank() ? name.trim() : normalizedEmail.split("@")[0]);
            user.setEmail(normalizedEmail);
            user.setProvider("GOOGLE");
            user.setProviderId(sub);
            user.setRole(requestedRole);
            user.setStatus(AccountStatus.ACTIVE);
            user.setEmailVerified(true);
            user.setEmailVerifiedAt(Instant.now(clock));
            user.setDeleted(false);

            UserPreferences preferences = new UserPreferences();
            preferences.setUser(user);
            preferences.setDarkModePreferred(false);
            preferences.setEmailNotificationsEnabled(true);
            preferences.setPushNotificationsEnabled(true);
            preferences.setMarketingNotificationsEnabled(false);
            preferences.setPreferredLanguage("en");
            preferences.setPreferredContactMethod("EMAIL");
            user.setPreferences(preferences);

            user = userRepository.save(user);
            log.info("Auto-provisioned new Google user: {}", normalizedEmail);
        }

        if (user.isDeleted()) {
            throw new IllegalArgumentException("Account has been deleted");
        }
        if (user.getStatus() == AccountStatus.LOCKED) {
            if (user.getLockUntil() != null && user.getLockUntil().isBefore(Instant.now(clock))) {
                user.setStatus(AccountStatus.ACTIVE);
                user.setLockUntil(null);
                user.setFailedLoginCount(0);
                userRepository.save(user);
            } else {
                throw new IllegalArgumentException("Account is temporarily locked. Please try again later.");
            }
        }
        if (user.getStatus() == AccountStatus.DISABLED) {
            throw new IllegalArgumentException("Account is disabled");
        }
        if (user.getStatus() == AccountStatus.SUSPENDED) {
            throw new IllegalArgumentException("Account is suspended");
        }

        return user;
    }

    private GoogleTokenClaims verifyGoogleIdToken(String idToken) {
        if (googleClientId == null || googleClientId.isBlank()) {
            throw new IllegalStateException("Google OAuth is not configured on the server. Missing GOOGLE_CLIENT_ID.");
        }

        try {
            String encodedToken = URLEncoder.encode(idToken, StandardCharsets.UTF_8);
            URI uri = URI.create("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodedToken);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(uri)
                    .timeout(Duration.ofSeconds(10))
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                log.warn("Google ID token verification rejected by Google tokeninfo: status={}", response.statusCode());
                throw new IllegalArgumentException("Invalid or expired Google ID token");
            }

            Map<?, ?> payload = objectMapper.readValue(response.body(), Map.class);
            String iss = asString(payload.get("iss"));
            String aud = asString(payload.get("aud"));
            String expStr = asString(payload.get("exp"));
            String email = asString(payload.get("email"));
            String sub = asString(payload.get("sub"));
            String name = asString(payload.get("name"));
            Object emailVerifiedObj = payload.get("email_verified");

            if (iss == null || !VALID_ISSUERS.contains(iss)) {
                throw new IllegalArgumentException("Invalid Google token issuer");
            }
            if (!googleClientId.trim().equals(aud)) {
                throw new IllegalArgumentException("Google token audience does not match application client ID");
            }
            if (expStr == null) {
                throw new IllegalArgumentException("Google token missing expiration claim");
            }
            long expEpoch = Long.parseLong(expStr);
            if (Instant.ofEpochSecond(expEpoch).isBefore(Instant.now(clock))) {
                throw new IllegalArgumentException("Google token has expired");
            }
            boolean isVerified = Boolean.TRUE.equals(emailVerifiedObj)
                    || "true".equalsIgnoreCase(String.valueOf(emailVerifiedObj));
            if (!isVerified) {
                throw new IllegalArgumentException("Google email address is not verified");
            }
            if (email == null || email.isBlank() || sub == null || sub.isBlank()) {
                throw new IllegalArgumentException("Could not extract verified identity claims from Google token");
            }

            return new GoogleTokenClaims(email, name, sub);
        } catch (IllegalArgumentException | IllegalStateException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to verify Google ID token", e);
            throw new IllegalArgumentException("Unable to verify Google authentication token. Please try again.");
        }
    }

    private GoogleTokenClaims parseMockClaims(String credentials) {
        String[] parts = credentials.split(":");
        String email = parts.length > 1 ? parts[1] : "mock.google.user@example.com";
        String name = parts.length > 2 ? parts[2] : "Google Mock User";
        String sub = parts.length > 3 ? parts[3] : "google-mock-id-123456";
        return new GoogleTokenClaims(email, name, sub);
    }

    private UserRole resolveRequestedRole(String roleHint) {
        if (roleHint != null && !roleHint.isBlank()) {
            try {
                UserRole parsed = UserRole.valueOf(roleHint.trim().toUpperCase());
                if (parsed == UserRole.OWNER || parsed == UserRole.TENANT) {
                    return parsed;
                }
            } catch (IllegalArgumentException ignored) {
                // Default to TENANT
            }
        }
        return UserRole.TENANT;
    }

    private String asString(Object value) {
        return value != null ? String.valueOf(value) : null;
    }

    private record GoogleTokenClaims(String email, String name, String sub) {}
}
