package com.tecnocampus.LS2.protube_back.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "users", schema = "public",
        uniqueConstraints = @UniqueConstraint(name = "users_username_unique", columnNames = "username"))
@Getter
@Setter
@NoArgsConstructor
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 254)
    private String email;

    @Column(name = "password_hash", nullable = false, columnDefinition = "text")
    private String passwordHash;

    @Column(nullable = false)
    private boolean enabled = true;

    @Column(name = "display_name", nullable = false, length = 100)
    private String displayName;

    @Column(length = 30)
    private String username;

    @Column(name = "person_name", length = 100)
    private String personName;

    @Column(name = "birth_date")
    private LocalDate birthDate;

    public String publicName() {
        return username == null ? displayName : username;
    }

    @Column(name = "avatar_path", columnDefinition = "text")
    private String avatarPath;

    @Column(nullable = false, columnDefinition = "text")
    private String description = "";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();
}
