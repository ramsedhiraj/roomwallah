-- Persistent PostgreSQL blob storage for property media and user avatars
CREATE TABLE IF NOT EXISTS media_blobs (
    object_key VARCHAR(500) PRIMARY KEY,
    content BYTEA NOT NULL,
    mime_type VARCHAR(100),
    content_length BIGINT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
