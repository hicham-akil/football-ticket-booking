package com.backend;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "app.football-data.sync-on-startup-if-empty=false",
        "app.football-data.token="
})
class BackendApplicationTests {

    @Test
    void redisCommandsTimeOutBeforeTheBrowserRequest(
            @org.springframework.beans.factory.annotation.Autowired
            org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory redis) {
        org.assertj.core.api.Assertions.assertThat(redis.getClientConfiguration().getCommandTimeout())
                .isPositive().isLessThan(java.time.Duration.ofSeconds(20));
    }

    @Test
    void sandboxRequiresAnExplicitIsolatedProfile() {
        var environment = new org.springframework.mock.env.MockEnvironment();
        var payments = new com.backend.order.service.PaymentMode(environment);
        for (String[] profiles : java.util.List.of(new String[0], new String[]{"production"},
                new String[]{"sandbox", "prod"}, new String[]{"demo", "production"})) {
            environment.setActiveProfiles(profiles);
            org.assertj.core.api.Assertions.assertThatThrownBy(payments::requireSandbox)
                    .isInstanceOfSatisfying(org.springframework.web.server.ResponseStatusException.class,
                            ex -> org.assertj.core.api.Assertions.assertThat(ex.getStatusCode().value()).isEqualTo(503));
        }
        environment.setActiveProfiles("sandbox");
        payments.requireSandbox();
        environment.setActiveProfiles("demo");
        payments.requireSandbox();
    }

	@Test
	void contextLoads() {
	}

}
