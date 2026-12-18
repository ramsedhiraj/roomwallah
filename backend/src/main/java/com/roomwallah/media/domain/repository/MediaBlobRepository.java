package com.roomwallah.media.domain.repository;

import com.roomwallah.media.domain.entity.MediaBlob;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface MediaBlobRepository extends JpaRepository<MediaBlob, String> {
}
