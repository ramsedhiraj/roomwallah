package com.roomwallah.media.infrastructure.adapter;

import com.roomwallah.media.domain.entity.MediaBlob;
import com.roomwallah.media.domain.port.MediaStoragePort;
import com.roomwallah.media.domain.repository.MediaBlobRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.time.Instant;
import java.util.Optional;

@Slf4j
@Component
@Primary
@RequiredArgsConstructor
public class DatabaseMediaStorageAdapter implements MediaStoragePort {

    private final MediaBlobRepository mediaBlobRepository;
    private final LocalStorageAdapter localStorageFallback;

    @Value("${roomwallah.media.cdn-prefix:}")
    private String cdnPrefix;

    @Override
    @Transactional
    public void store(String key, InputStream content, String mimeType, long contentLength) {
        try {
            byte[] bytes = content.readAllBytes();
            MediaBlob blob = new MediaBlob(
                    key,
                    bytes,
                    mimeType,
                    bytes.length,
                    Instant.now()
            );
            mediaBlobRepository.save(blob);
            log.debug("Stored media blob in PostgreSQL: key={}, size={}", key, bytes.length);
        } catch (IOException e) {
            throw new IllegalStateException("Failed to read media stream for storage: " + key, e);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public InputStream retrieve(String key) {
        Optional<MediaBlob> blobOpt = mediaBlobRepository.findById(key);
        if (blobOpt.isPresent()) {
            return new ByteArrayInputStream(blobOpt.get().getContent());
        }
        // Fallback to local disk for any legacy files stored before DB migration
        return localStorageFallback.retrieve(key);
    }

    @Override
    @Transactional
    public void delete(String key) {
        if (mediaBlobRepository.existsById(key)) {
            mediaBlobRepository.deleteById(key);
        }
        localStorageFallback.delete(key);
    }

    @Override
    public String generateUrl(String key) {
        if (cdnPrefix != null && !cdnPrefix.isBlank()) {
            String trimmed = cdnPrefix.replaceAll("/+$", "");
            return trimmed + "/" + key;
        }
        return "/api/v1/media/files/" + key;
    }

    @Override
    public String generatePresignedUploadUrl(String key, long expirationSeconds) {
        long expiresAt = Instant.now().getEpochSecond() + expirationSeconds;
        return generateUrl(key) + "?action=upload&expires=" + expiresAt;
    }

    @Override
    public String generatePresignedDownloadUrl(String key, long expirationSeconds) {
        long expiresAt = Instant.now().getEpochSecond() + expirationSeconds;
        return generateUrl(key) + "?action=download&expires=" + expiresAt;
    }
}
