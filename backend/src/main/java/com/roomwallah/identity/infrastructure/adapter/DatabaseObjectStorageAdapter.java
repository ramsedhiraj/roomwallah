package com.roomwallah.identity.infrastructure.adapter;

import com.roomwallah.identity.domain.port.ObjectStoragePort;
import com.roomwallah.media.domain.port.MediaStoragePort;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;

@Slf4j
@Component
@Primary
@RequiredArgsConstructor
public class DatabaseObjectStorageAdapter implements ObjectStoragePort {

    private final MediaStoragePort mediaStoragePort;

    @Override
    public void uploadFile(InputStream inputStream, String objectKey, String contentType) {
        try {
            byte[] bytes = inputStream.readAllBytes();
            mediaStoragePort.store(objectKey, new java.io.ByteArrayInputStream(bytes), contentType, bytes.length);
            log.info("Stored object persistently at key: {}", objectKey);
        } catch (IOException e) {
            throw new IllegalStateException("Failed to upload object: " + objectKey, e);
        }
    }

    @Override
    public void deleteFile(String objectKey) {
        mediaStoragePort.delete(objectKey);
    }

    @Override
    public String getPublicUrl(String objectKey) {
        if (objectKey == null || objectKey.isBlank()) {
            return null;
        }
        return mediaStoragePort.generateUrl(objectKey);
    }
}
