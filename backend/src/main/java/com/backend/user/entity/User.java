package com.backend.user.entity;

import com.backend.user.enums.Role;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "users")
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "last_name", nullable = false, length = 60)
    private String lastName;

    @Column(name = "first_name", nullable = false, length = 60)
    private String firstName;

    @Column(nullable = false, unique = true, length = 120)
    private String email;
    @Column(length = 16)
    private String phone;

    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @Column(name = "session_version", nullable = false)
    private int sessionVersion;

    public void invalidateSessions() {
        sessionVersion++;
    }

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private LocalDateTime updatedAt;

    public static User create(String firstName, String lastName, String email,
                              String phone, String passwordHash, Role role) {
        User user = new User();
        user.firstName = firstName;
        user.lastName = lastName;
        user.email = email;
        user.phone = phone;
        user.passwordHash = passwordHash;
        user.role = role;
        return user;
    }
}