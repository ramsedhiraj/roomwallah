package com.roomwallah.media.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "media_blobs")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class MediaBlob {

    @Id
    @Column(name = "object_key", nullable = false, length = 500)
    private String objectKey;

    @Column(name = "content", nullable = false, columnDefinition = "bytea")
    private byte[] content;

    @Column(name = "mime_type", length = 100)
    private String mimeType;

    @Column(name = "content_length", nullable = false)
    private long contentLength;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
}
