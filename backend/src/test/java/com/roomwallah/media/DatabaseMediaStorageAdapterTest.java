package com.roomwallah.media;

import com.roomwallah.media.domain.entity.MediaBlob;
import com.roomwallah.media.domain.repository.MediaBlobRepository;
import com.roomwallah.media.infrastructure.adapter.DatabaseMediaStorageAdapter;
import com.roomwallah.media.infrastructure.adapter.LocalStorageAdapter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DatabaseMediaStorageAdapterTest {

    @Mock
    private MediaBlobRepository mediaBlobRepository;

    @Mock
    private LocalStorageAdapter localStorageFallback;

    private DatabaseMediaStorageAdapter adapter;

    @BeforeEach
    void setUp() {
        adapter = new DatabaseMediaStorageAdapter(mediaBlobRepository, localStorageFallback);
    }

    @Test
    void storeAndRetrieve_persistsAndReadsFromDatabase() throws Exception {
        String key = "properties/123/image/photo.jpg";
        byte[] payload = "binary-image-bytes".getBytes(StandardCharsets.UTF_8);

        adapter.store(key, new ByteArrayInputStream(payload), "image/jpeg", payload.length);

        ArgumentCaptor<MediaBlob> captor = ArgumentCaptor.forClass(MediaBlob.class);
        verify(mediaBlobRepository).save(captor.capture());
        assertEquals(key, captor.getValue().getObjectKey());
        assertArrayEquals(payload, captor.getValue().getContent());

        when(mediaBlobRepository.findById(key)).thenReturn(Optional.of(
                new MediaBlob(key, payload, "image/jpeg", payload.length, Instant.now())
        ));

        try (InputStream is = adapter.retrieve(key)) {
            assertArrayEquals(payload, is.readAllBytes());
        }
        verifyNoInteractions(localStorageFallback);
    }

    @Test
    void generateUrl_returnsApiMediaFilesPath() {
        assertEquals("/api/v1/media/files/properties/1/img.png", adapter.generateUrl("properties/1/img.png"));
    }
}
