package com.backend.user;

import com.backend.TestcontainersConfiguration;
import com.backend.security.JwtService;
import com.backend.user.entity.User;
import com.backend.user.enums.Role;
import com.backend.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "app.football-data.sync-on-startup-if-empty=false",
        "app.football-data.token=",
        "app.security.rate-limit.enabled=false",
        "app.test.isolated=users"
})
@AutoConfigureMockMvc
class UserControllerAndServiceIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;

    private User admin;
    private String adminToken;

    @BeforeEach
    void setUp() {
        userRepository.deleteAll();
        admin = userRepository.save(User.create(
                "Root", "Admin", "admin.users@example.com", null,
                passwordEncoder.encode("AdminPass123!"), Role.ADMIN));
        adminToken = jwtService.generateToken(admin);
    }

    @Test
    void passwordChangeRequiresProofAndInvalidatesBothTokens() throws Exception {
        String refresh = jwtService.generateRefreshToken(admin);
        for (String current : new String[]{"", "WrongPassword"}) {
            mockMvc.perform(patch("/api/users/me").header("Authorization", "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"password":"ChangedPass123!","currentPassword":"%s"}
                                    """.formatted(current)))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors.currentPassword").exists());
        }
        mockMvc.perform(patch("/api/users/me").header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"password":"ChangedPass123!","currentPassword":"AdminPass123!"}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/users/me").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + refresh + "\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void administratorsCannotRemoveTheirOwnAccessOrResetTheirOwnPassword() throws Exception {
        userRepository.save(User.create("Second", "Admin", "second@example.com", null,
                passwordEncoder.encode("SecondPass123!"), Role.ADMIN));
        String path = "/api/users/" + admin.getId();
        for (String body : new String[]{"{\"role\":\"SUPPORTER\"}", "{\"password\":\"Replacement123!\"}"}) {
            mockMvc.perform(patch(path).header("Authorization", "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isConflict());
        }
        mockMvc.perform(delete(path).header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isConflict());
    }

    @Test
    void adminUserCrudLastAdminProtectionAndValidationErrors() throws Exception {
        // Validation error -> 400 with fieldErrors
        mockMvc.perform(post("/api/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"firstName\":\"\",\"lastName\":\"Doe\",\"email\":\"bad\",\"password\":\"123\",\"role\":\"SUPPORTER\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.email").exists())
                .andExpect(jsonPath("$.fieldErrors.password").exists());

        // Malformed JSON -> 400
        mockMvc.perform(post("/api/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{invalid-json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Malformed request body"));

        // Type mismatch -> 400
        mockMvc.perform(get("/api/users/not-an-int")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        // Create supporter -> 201
        mockMvc.perform(post("/api/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "firstName": "Jane",
                                  "lastName": "Supporter",
                                  "email": "jane.sup@example.com",
                                  "phone": "+212612345678",
                                  "password": "Password123!",
                                  "role": "SUPPORTER"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("User created successfully"))
                .andExpect(jsonPath("$.data.email").value("jane.sup@example.com"))
                .andExpect(jsonPath("$.data.phone").value("+212612345678"));

        // Duplicate email -> 409
        mockMvc.perform(post("/api/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "firstName": "Jane",
                                  "lastName": "Dup",
                                  "email": "JANE.SUP@example.com",
                                  "password": "Password123!",
                                  "role": "SUPPORTER"
                                }
                                """))
                .andExpect(status().isConflict());

        // Cannot demote or delete the last remaining admin -> 409
        mockMvc.perform(patch("/api/users/" + admin.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"SUPPORTER\"}"))
                .andExpect(status().isConflict());

        mockMvc.perform(delete("/api/users/" + admin.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isConflict());

        // Clear phone on supporter -> 200
        User supporter = userRepository.findByEmail("jane.sup@example.com").orElseThrow();
        mockMvc.perform(patch("/api/users/" + supporter.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phone\":\"\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("User updated successfully"))
                .andExpect(jsonPath("$.data.phone").isEmpty());

        // Delete supporter -> 204
        mockMvc.perform(delete("/api/users/" + supporter.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());
    }
}
