package com.backend.match.controller.match;

import com.backend.common.response.ApiResponse;
import com.backend.match.dto.match.PublishMatchRequest;
import com.backend.match.dto.match.PublishMatchResponse;
import com.backend.match.service.match.PricingService;
import com.backend.match.service.match.MatchPricing;
import com.backend.match.service.match.PricingService.Template;
import com.backend.match.service.match.PricingService.Selection;
import com.backend.match.service.match.TeamPopularity;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasAnyRole('ADMIN','MANAGEMENT')")
@RequiredArgsConstructor
public class PricingController {
    private final PricingService pricing;
    private final MatchPricing matchPricing;
    private final TeamPopularity popularity;

    public record RatingChange(
            @NotNull @Min(1) @Max(5) @Digits(integer = 1, fraction = 0) BigDecimal rating,
            @NotNull @Min(1) @Max(5) @Digits(integer = 1, fraction = 0) BigDecimal previous) {}

    @GetMapping("/team-popularity")
    public ApiResponse<TeamPopularity.Ratings> ratings() {
        return ApiResponse.of("Team popularity", popularity.list());
    }

    @PutMapping("/team-popularity/{id}")
    public ApiResponse<TeamPopularity.Club> updateRating(@PathVariable int id,
                                                        @Valid @RequestBody RatingChange change) {
        return ApiResponse.of("Rating saved",
                popularity.update(id, change.previous().intValueExact(), change.rating().intValueExact()));
    }

    @GetMapping("/matches/{id}/pricing")
    public ApiResponse<MatchPricing.Quote> preview(@PathVariable Integer id) {
        return ApiResponse.of("Match pricing", matchPricing.preview(id));
    }

    @PutMapping("/matches/{id}/pricing")
    public ApiResponse<MatchPricing.Quote> update(
            @PathVariable Integer id, @Valid @RequestBody PublishMatchRequest request) {
        return ApiResponse.of("Match prices saved", matchPricing.save(id, request, false));
    }

    @GetMapping("/stadiums/{id}/pricing")
    public ApiResponse<Template> get(@PathVariable Integer id) {
        return ApiResponse.of("Stadium pricing", pricing.get(id));
    }

    @PutMapping("/stadiums/{id}/pricing")
    public ApiResponse<Template> save(@PathVariable Integer id,
                                      @Valid @RequestBody PublishMatchRequest request) {
        return ApiResponse.of("Pricing saved", pricing.save(id, request));
    }

    public record Batch(@NotNull @Size(min = 1, max = 10) List<@NotNull @Valid Selection> matches) {}

    @PostMapping("/matches/bulk-publish")
    public ApiResponse<List<PublishMatchResponse>> publish(@Valid @RequestBody Batch request) {
        return ApiResponse.of("Matches published", pricing.publish(request.matches()));
    }
}
