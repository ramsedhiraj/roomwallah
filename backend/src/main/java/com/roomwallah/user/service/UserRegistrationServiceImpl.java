package com.roomwallah.user.service;

import com.roomwallah.user.entity.User;
import com.roomwallah.user.entity.UserPreferences;
import com.roomwallah.user.entity.UserRole;
import com.roomwallah.user.event.UserRegisteredEvent;
import com.roomwallah.user.repository.UserRepository;
import com.roomwallah.identity.domain.port.EventPublisherPort;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserRegistrationServiceImpl implements UserRegistrationService {

    private final UserRepository userRepository;
    private final EventPublisherPort eventPublisher;
    private final Clock clock;
    private final com.roomwallah.identity.application.service.EmailVerificationService emailVerificationService;

    @Value("${roomwallah.auth.require-email-verification:false}")
    private boolean requireEmailVerification;

    @Override
    @Transactional
    public User registerUser(String fullName, String email, String phone, String passwordHash, UserRole role) {
        String normalizedEmail = email != null ? email.trim().toLowerCase() : null;
        String normalizedPhone = (phone != null && !phone.isBlank()) ? phone.trim() : null;
        UserRole effectiveRole = role != null ? role : UserRole.TENANT;

        if (normalizedEmail == null || normalizedEmail.isBlank()) {
            throw new IllegalArgumentException("Email is required");
        }
        if (userRepository.findByEmail(normalizedEmail).isPresent()) {
            throw new IllegalArgumentException("Email is already registered");
        }
        if (normalizedPhone != null && userRepository.findByPhone(normalizedPhone).isPresent()) {
            throw new IllegalArgumentException("Phone number is already registered");
        }

        User user = new User();
        user.setFullName(fullName != null ? fullName.trim() : "");
        user.setEmail(normalizedEmail);
        user.setPhone(normalizedPhone);
        user.setPasswordHash(passwordHash);
        user.setRole(effectiveRole);
        user.setProvider("LOCAL");
        user.setDeleted(false);

        if (!requireEmailVerification) {
            user.setEmailVerified(true);
            user.setEmailVerifiedAt(Instant.now(clock));
        }

        UserPreferences preferences = new UserPreferences();
        preferences.setUser(user);
        preferences.setDarkModePreferred(false);
        preferences.setEmailNotificationsEnabled(true);
        preferences.setPushNotificationsEnabled(true);
        preferences.setMarketingNotificationsEnabled(false);
        preferences.setPreferredLanguage("en");
        preferences.setPreferredContactMethod("EMAIL");
        user.setPreferences(preferences);

        User savedUser = userRepository.save(user);

        // Generate email verification token and send verification email if verification is enabled
        if (requireEmailVerification) {
            try {
                emailVerificationService.createAndSendVerification(savedUser);
            } catch (Exception e) {
                log.warn("Could not send verification email for {}: {}", savedUser.getEmail(), e.getMessage());
            }
        }

        // Publish registration domain event
        UserRegisteredEvent event = UserRegisteredEvent.builder()
                .userId(savedUser.getId())
                .email(savedUser.getEmail())
                .fullName(savedUser.getFullName())
                .role(savedUser.getRole())
                .registeredAt(Instant.now(clock))
                .build();
        eventPublisher.publish(event);

        return savedUser;
    }
}
