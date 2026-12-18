package com.roomwallah.user.service;

import com.roomwallah.exception.ResourceNotFoundException;
import com.roomwallah.identity.domain.port.ObjectStoragePort;
import com.roomwallah.property.domain.entity.PropertyStatus;
import com.roomwallah.property.domain.repository.PropertyRepository;
import com.roomwallah.user.entity.User;
import com.roomwallah.user.entity.UserRole;
import com.roomwallah.user.presentation.dto.PublicOwnerProfileResponse;
import com.roomwallah.user.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Slf4j
@Service
public class OwnerProfileServiceImpl implements OwnerProfileService {

    private final UserRepository userRepository;
    private final ObjectStoragePort objectStoragePort;
    private PropertyRepository propertyRepository;

    public OwnerProfileServiceImpl(UserRepository userRepository, ObjectStoragePort objectStoragePort) {
        this.userRepository = userRepository;
        this.objectStoragePort = objectStoragePort;
    }

    @Autowired(required = false)
    public void setPropertyRepository(PropertyRepository propertyRepository) {
        this.propertyRepository = propertyRepository;
    }

    @Override
    public PublicOwnerProfileResponse getPublicOwnerProfile(UUID ownerId) {
        log.info("Fetching public owner profile for user: {}", ownerId);

        User user = userRepository.findById(ownerId)
                .orElseThrow(() -> new ResourceNotFoundException("Owner not found with ID: " + ownerId));

        long activeListingsCount = 0L;
        boolean hasListings = false;
        if (propertyRepository != null) {
            activeListingsCount = propertyRepository.countByOwnerIdAndStatusAndDeletedFalse(ownerId, PropertyStatus.ACTIVE);
            hasListings = !propertyRepository.findByOwnerIdAndDeletedFalse(ownerId).isEmpty();
        }

        if (user.getRole() != UserRole.OWNER && !hasListings) {
            throw new IllegalArgumentException("User with ID: " + ownerId + " is not a property owner");
        }

        String avatarUrl = user.getAvatarKey() != null ? objectStoragePort.getPublicUrl(user.getAvatarKey()) : null;

        return PublicOwnerProfileResponse.builder()
                .id(user.getId())
                .displayName(user.getFullName())
                .avatarUrl(avatarUrl)
                .joinDate(user.getCreatedAt())
                .verifiedOwner(user.isIdentityVerified() || user.isEmailVerified())
                .trustScore(user.isIdentityVerified() ? 95 : 85)
                .listingsCount((int) activeListingsCount)
                .build();
    }
}
