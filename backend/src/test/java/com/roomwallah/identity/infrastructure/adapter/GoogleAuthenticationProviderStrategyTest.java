package com.roomwallah.identity.infrastructure.adapter;

import com.roomwallah.identity.domain.port.AuthType;
import com.roomwallah.user.entity.AccountStatus;
import com.roomwallah.user.entity.User;
import com.roomwallah.user.entity.UserRole;
import com.roomwallah.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class GoogleAuthenticationProviderStrategyTest {

    @Mock
    private UserRepository userRepository;

    private Clock clock;
    private GoogleAuthenticationProviderStrategy strategy;

    @BeforeEach
    void setUp() {
        clock = Clock.fixed(Instant.parse("2026-09-15T10:00:00Z"), ZoneId.of("UTC"));
        strategy = new GoogleAuthenticationProviderStrategy(userRepository, clock);
        ReflectionTestUtils.setField(strategy, "googleClientId", "test-client-id.apps.googleusercontent.com");
        ReflectionTestUtils.setField(strategy, "allowMockGoogle", false);
    }

    @Test
    void supports_returnsTrueOnlyForGoogle() {
        assertTrue(strategy.supports(AuthType.GOOGLE));
        assertFalse(strategy.supports(AuthType.PASSWORD));
    }

    @Test
    void authenticate_whenTokenBlank_throwsIllegalArgument() {
        assertThrows(IllegalArgumentException.class, () -> strategy.authenticate("TENANT", "  "));
    }

    @Test
    void authenticate_whenMockDisabled_rejectsMockTokenAndCallsRealValidation() {
        // With allowMockGoogle=false, mock-google-token-* must NOT bypass real token verification
        assertThrows(IllegalArgumentException.class, () ->
                strategy.authenticate("TENANT", "mock-google-token-:user@example.com:User:sub-1"));
    }

    @Test
    void authenticate_whenGoogleClientIdMissing_throwsIllegalState() {
        ReflectionTestUtils.setField(strategy, "googleClientId", "");
        assertThrows(IllegalStateException.class, () ->
                strategy.authenticate("TENANT", "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig"));
    }

    @Test
    void authenticate_whenMockEnabledInTestProfile_autoProvisionsNewUser() {
        ReflectionTestUtils.setField(strategy, "allowMockGoogle", true);
        when(userRepository.findByEmail("new.google@example.com")).thenReturn(Optional.empty());
        when(userRepository.findByProviderAndProviderId("GOOGLE", "sub-999")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(UUID.randomUUID());
            return u;
        });

        User result = strategy.authenticate("OWNER", "mock-google-token-:new.google@example.com:Priya Sharma:sub-999");

        assertNotNull(result);
        assertEquals("new.google@example.com", result.getEmail());
        assertEquals("Priya Sharma", result.getFullName());
        assertEquals("GOOGLE", result.getProvider());
        assertEquals("sub-999", result.getProviderId());
        assertEquals(UserRole.OWNER, result.getRole());
        assertTrue(result.isEmailVerified());
        verify(userRepository).save(any(User.class));
    }

    @Test
    void authenticate_whenExistingLocalUserMatchesEmail_linksGoogleAccount() {
        ReflectionTestUtils.setField(strategy, "allowMockGoogle", true);
        User existing = new User();
        existing.setId(UUID.randomUUID());
        existing.setEmail("existing@example.com");
        existing.setFullName("Existing User");
        existing.setProvider("LOCAL");
        existing.setStatus(AccountStatus.ACTIVE);
        existing.setEmailVerified(false);

        when(userRepository.findByEmail("existing@example.com")).thenReturn(Optional.of(existing));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User result = strategy.authenticate("TENANT", "mock-google-token-:existing@example.com:Existing User:google-sub-1");

        assertEquals("GOOGLE", result.getProvider());
        assertEquals("google-sub-1", result.getProviderId());
        assertTrue(result.isEmailVerified());
        verify(userRepository).save(existing);
    }
}
