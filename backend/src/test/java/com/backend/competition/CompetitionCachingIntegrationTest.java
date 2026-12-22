package com.backend.competition;

import com.backend.TestcontainersConfiguration;
import com.backend.common.response.PagedResponse;
import com.backend.competition.dto.CompetitionRequest;
import com.backend.competition.dto.CompetitionResponse;
import com.backend.competition.service.CompetitionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageRequest;

import static org.assertj.core.api.Assertions.assertThat;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "app.football-data.sync-on-startup-if-empty=false",
        "app.football-data.token="
})
class CompetitionCachingIntegrationTest {

    @Autowired
    private CompetitionService competitionService;

    @Autowired
    private com.backend.competition.repository.CompetitionRepository competitionRepository;

    @Autowired
    private CacheManager cacheManager;

    @Test
    void getAllAndGetByIdSerializeAndDeserializeCleanlyWithRedis() {
        PageRequest pageable = PageRequest.of(0, 10);

        PagedResponse<CompetitionResponse> first = competitionService.getAll(null, null, null, pageable);
        PagedResponse<CompetitionResponse> second = competitionService.getAll(null, null, null, pageable);

        assertThat(first.content()).isNotEmpty();
        assertThat(second.content()).hasSize(first.content().size());
        assertThat(second.content().getFirst()).isInstanceOf(CompetitionResponse.class);

        assertThat(competitionService.getAll(null, null, "premier", pageable).content())
                .extracting(CompetitionResponse::code).containsExactly("PL");
        assertThat(competitionService.getAll(null, null, "bundes", pageable).content())
                .extracting(CompetitionResponse::code).containsExactly("BL1");

        Integer id = first.content().getFirst().id();
        CompetitionResponse byIdFirst = competitionService.getById(id);
        CompetitionResponse byIdSecond = competitionService.getById(id);
        assertThat(byIdSecond).isEqualTo(byIdFirst);

        Cache cache = cacheManager.getCache("competitions");
        assertThat(cache).isNotNull();

        CompetitionResponse created = competitionService.create(
                new CompetitionRequest("TEST", "Test League", "Testland"));
        try {
            assertThat(competitionRepository.count()).isEqualTo(first.totalElements() + 1);
            assertThat(cache.get("page:0:size:10:sort:UNSORTED:country::code::name:")).isNull();
            PagedResponse<CompetitionResponse> afterCreate = competitionService.getAll(null, null, null, pageable);
            assertThat(afterCreate.totalElements()).isEqualTo(first.totalElements() + 1);
        } finally {
            competitionService.delete(created.id());
        }
    }
}
