package com.roomwallah.identity.infrastructure.adapter;

import com.roomwallah.identity.domain.port.AuthType;
import com.roomwallah.identity.domain.port.AuthenticationProviderStrategy;
import com.roomwallah.identity.domain.port.PasswordEncoderPort;
import com.roomwallah.user.entity.AccountStatus;
import com.roomwallah.user.entity.User;
import com.roomwallah.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.util.Optional;

@Slf4j
@Component
@RequiredArgsConstructor
public class PasswordAuthenticationProviderStrategy implements AuthenticationProviderStrategy {

    private final UserRepository userRepository;
    private final PasswordEncoderPort passwordEncoderPort;
    private final Clock clock;

    @Value("${roomwallah.auth.require-email-verification:false}")
    private boolean requireEmailVerification = true;

    @Override
    public boolean supports(AuthType type) {
        return AuthType.PASSWORD == type;
    }

    @Override
    public User authenticate(String identity, String credentials) {
        if (identity == null || identity.isBlank() || credentials == null || credentials.isBlank()) {
            throw new IllegalArgumentException("Invalid email/phone or password");
        }
        String trimmedIdentity = identity.trim();
        // Find user by email first (case-insensitive), then by phone
        Optional<User> userOpt = userRepository.findByEmail(trimmedIdentity.toLowerCase());
        if (userOpt.isEmpty()) {
            userOpt = userRepository.findByEmail(trimmedIdentity);
        }
        if (userOpt.isEmpty()) {
            userOpt = userRepository.findByPhone(trimmedIdentity);
        }

        // Return generic error if not found, soft deleted, or password mismatch
        if (userOpt.isEmpty() || userOpt.get().isDeleted()) {
            log.warn("Login failure - user [{}] not found or deleted.", identity);
            throw new IllegalArgumentException("Invalid email/phone or password");
        }

        User user = userOpt.get();

        // Block login attempts if account is LOCKED, DISABLED, or SUSPENDED
        if (user.getStatus() == AccountStatus.LOCKED) {
            if (user.getLockUntil() != null && user.getLockUntil().isBefore(Instant.now(clock))) {
                user.setStatus(AccountStatus.ACTIVE);
                user.setLockUntil(null);
                user.setFailedLoginCount(0);
                userRepository.save(user);
            } else {
                log.warn("Login failure - account is locked for user [{}].", identity);
                throw new IllegalArgumentException("Account is temporarily locked. Please try again later.");
            }
        }
        if (user.getStatus() == AccountStatus.DISABLED) {
            log.warn("Login failure - account is disabled for user [{}].", identity);
            throw new IllegalArgumentException("Account is disabled");
        }
        if (user.getStatus() == AccountStatus.SUSPENDED) {
            log.warn("Login failure - account is suspended for user [{}].", identity);
            throw new IllegalArgumentException("Account is suspended");
        }

        if (user.getPasswordHash() == null || !passwordEncoderPort.matches(credentials, user.getPasswordHash())) {
            log.warn("Login failure - password mismatch for user [{}].", identity);
            throw new IllegalArgumentException("Invalid email/phone or password");
        }

        if (requireEmailVerification && !user.isEmailVerified()) {
            log.warn("Login failure - email [{}] is not verified.", identity);
            throw new IllegalArgumentException("Please verify your email address before logging in.");
        }

        return user;
    }
}
