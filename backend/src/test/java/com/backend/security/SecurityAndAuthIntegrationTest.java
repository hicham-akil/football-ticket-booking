package com.backend.security;

import com.backend.TestcontainersConfiguration;
import com.backend.auth.dto.AuthResponse;
import com.backend.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.ObjectMapper;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "app.football-data.sync-on-startup-if-empty=false",
        "app.football-data.token=",
        "app.security.rate-limit.enabled=true",
        "app.security.rate-limit.max-requests=5",
        "app.security.rate-limit.window=1m"
})
@AutoConfigureMockMvc
class SecurityAndAuthIntegrationTest {

    @Autowired
    private MockMvc mockMvc;
    @Autowired private org.springframework.data.redis.core.StringRedisTemplate redis;

    @Test
    void countersRepairMissingExpiryAndUseIndependentEndpointBudgets() throws Exception {
        String ip = "192.0.2.45";
        String key = "rate:auth:/api/auth/forgot-password:" + ip;
        redis.opsForValue().set(key, "3");
        mockMvc.perform(post("/api/auth/forgot-password").with(req -> { req.setRemoteAddr(ip); return req; })
                        .header("X-Forwarded-For", "192.0.2.200")
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isTooManyRequests()).andExpect(header().exists("Retry-After"));
        assertThat(redis.getExpire(key)).isBetween(1L, 60L);
        redis.opsForValue().set("rate:auth:/api/auth/refresh:" + ip, "59");
        for (int n = 0; n < 2; n++) {
            mockMvc.perform(post("/api/auth/refresh").with(req -> { req.setRemoteAddr(ip); return req; })
                            .contentType(MediaType.APPLICATION_JSON).content("{}"))
                    .andExpect(n == 0 ? status().isBadRequest() : status().isTooManyRequests());
        }
    }

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @org.springframework.test.context.bean.override.mockito.MockitoBean
    private com.backend.auth.service.RecoveryEmail delivery;

    @Test
    void passwordResetCodeIsSingleUseAndInvalidatesPreviousSessions() throws Exception {
        var user = userRepository.save(com.backend.user.entity.User.create("Test", "Recovery", "recover@example.com",
                null, "old", com.backend.user.enums.Role.SUPPORTER));
        mockMvc.perform(post("/api/auth/forgot-password").contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(java.util.Map.of("email", user.getEmail()))))
                .andExpect(status().isAccepted());
        var code = org.mockito.ArgumentCaptor.forClass(String.class);
        org.mockito.Mockito.verify(delivery, org.mockito.Mockito.timeout(5000))
                .send(org.mockito.Mockito.eq(user.getEmail()), code.capture());
        String body = objectMapper.writeValueAsString(java.util.Map.of("code", code.getValue(), "password", "NewPass123!"));
        mockMvc.perform(post("/api/auth/reset-password").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk());
        assertThat(userRepository.findById(user.getId()).orElseThrow().getSessionVersion()).isEqualTo(1);
        mockMvc.perform(post("/api/auth/reset-password").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
    }

    @Autowired private com.backend.common.JobLocks jobs;
    @Autowired private com.backend.auth.service.PasswordRecovery recovery;
    @Autowired private org.springframework.transaction.support.TransactionTemplate transactions;

    @Test
    void jobLockExcludesAnotherConnectionAndReleasesOnClose() {
        try (var first = jobs.tryAcquire("test")) {
            assertThat(first).isNotNull();
            assertThat(jobs.isRunning("test")).isTrue();
            assertThat(jobs.tryAcquire("test")).isNull();
        }
        assertThat(jobs.isRunning("test")).isFalse();
        try (var next = jobs.tryAcquire("test")) {
            assertThat(next).isNotNull();
        }
    }

    @Test
    void failedDeliveryAllowsImmediateRetryAndRollbackPreservesGrant() {
        var user = userRepository.save(com.backend.user.entity.User.create("Test", "Retry", "retry@example.com",
                null, "old", com.backend.user.enums.Role.SUPPORTER));
        // Invoke the delivery worker synchronously so the retry cannot race the failure.
        com.backend.auth.service.PasswordRecovery worker =
                org.springframework.test.util.AopTestUtils.getUltimateTargetObject(recovery);
        var receiver = new java.util.concurrent.atomic.AtomicReference<String>();
        worker.request(user.getEmail(), (email, code) -> { throw new IllegalStateException(); });
        assertThat(redis.hasKey("reset:cooldown:" + user.getId())).isFalse();
        worker.request(user.getEmail(), (email, code) -> receiver.set(code));
        String code = receiver.get();
        assertThat(code).isNotBlank();
        transactions.executeWithoutResult(tx -> {
            recovery.reset(code, "NewPass123!");
            tx.setRollbackOnly();
        });
        recovery.reset(code, "RetryPass123!");
        assertThat(userRepository.findById(user.getId()).orElseThrow().getSessionVersion()).isEqualTo(1);
    }

    @BeforeEach
    void cleanUsers() {
        userRepository.deleteAll();
    }

    @Test
    void registerLoginRefreshLogoutAndProfileUpdateFlow() throws Exception {
        String registerBody = """
                {
                  "firstName": "Alice",
                  "lastName": "Smith",
                  "email": "alice@example.com",
                  "phone": "",
                  "password": "Password123!"
                }
                """;

        MvcResult regResult = mockMvc.perform(post("/api/auth/register")
                        .header("X-Forwarded-For", "10.0.0.1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("User registered successfully"))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.refreshToken").isNotEmpty())
                .andReturn();

        AuthResponse registered = objectMapper.treeToValue(
                objectMapper.readTree(regResult.getResponse().getContentAsString()).get("data"),
                AuthResponse.class);
        assertThat(registered.accessToken()).isNotBlank();
        assertThat(registered.refreshToken()).isNotBlank();
        assertThat(redis.hasKey("jwt:refresh:" + registered.refreshToken())).isFalse();
        assertThat(redis.hasKey("jwt:refresh-digest:" + com.backend.security.TokenKeys.digest(registered.refreshToken()))).isTrue();
        mockMvc.perform(get("/api/tickets/me").param("sort", "qrToken,asc")
                        .header("Authorization", "Bearer " + registered.accessToken()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_SORT"))
                .andExpect(jsonPath("$.fieldErrors.sort").exists());

        // Unauthenticated -> 401 with ErrorResponse JSON
        mockMvc.perform(get("/api/users/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.message").value("Authentication required"))
                .andExpect(jsonPath("$.path").value("/api/users/me"));

        // Supporter calling admin endpoint -> 403 with ErrorResponse JSON
        mockMvc.perform(get("/api/users")
                        .header("Authorization", "Bearer " + registered.accessToken()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.message").value("Access denied"));

        // Self-service profile update
        mockMvc.perform(patch("/api/users/me")
                        .header("Authorization", "Bearer " + registered.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"firstName\":\"Alicia\",\"phone\":\"+212612345678\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Profile updated successfully"))
                .andExpect(jsonPath("$.data.firstName").value("Alicia"))
                .andExpect(jsonPath("$.data.phone").value("+212612345678"));

        // Refresh token rotates tokens
        MvcResult refreshResult = mockMvc.perform(post("/api/auth/refresh")
                        .header("X-Forwarded-For", "10.0.0.1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + registered.refreshToken() + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Token refreshed successfully"))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.refreshToken").isNotEmpty())
                .andReturn();

        AuthResponse refreshed = objectMapper.treeToValue(
                objectMapper.readTree(refreshResult.getResponse().getContentAsString()).get("data"),
                AuthResponse.class);
        assertThat(refreshed.refreshToken()).isNotEqualTo(registered.refreshToken());

        // Old refresh token cannot be reused
        mockMvc.perform(post("/api/auth/refresh")
                        .header("X-Forwarded-For", "10.0.0.1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + registered.refreshToken() + "\"}"))
                .andExpect(status().isUnauthorized());

        // Logout revokes access & refresh tokens
        mockMvc.perform(post("/api/auth/logout")
                        .header("Authorization", "Bearer " + refreshed.accessToken())
                        .header("X-Refresh-Token", refreshed.refreshToken()))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + refreshed.accessToken()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void loginRateLimitingReturns429AfterThreshold() throws Exception {
        String loginBody = """
                {
                  "email": "nobody@example.com",
                  "password": "WrongPassword123"
                }
                """;

        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post("/api/auth/login")
                            .header("X-Forwarded-For", "10.0.0.99")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(loginBody))
                    .andExpect(status().isUnauthorized());
        }

        mockMvc.perform(post("/api/auth/login")
                        .header("X-Forwarded-For", "10.0.0.99")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.status").value(429));
    }
}
