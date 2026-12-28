package com.backend.match.service.match;

import com.backend.zone.entity.Zone.Category;
import jakarta.annotation.PostConstruct;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

import static java.math.BigDecimal.ONE;

@Component
@Getter
@Setter
@ConfigurationProperties("app.pricing")
public class PricingRules {
    private BigDecimal base, minimum, maximum;
    private Map<String, BigDecimal> leagues = Map.of(), importance = Map.of(), derbies = Map.of();
    private Map<Integer, BigDecimal> factors = Map.of(), stadiums = Map.of();
    private int defaultRating;
    private Map<Category, BigDecimal> categories = Map.of();
    private NavigableMap<Integer, BigDecimal> demand = new TreeMap<>();

    @PostConstruct
    public void validate() {
        if (defaultRating < 1 || defaultRating > 5 || !factors.keySet().equals(Set.of(1, 2, 3, 4, 5)))
            throw new IllegalArgumentException("Configure all five team popularity factors and a default tier");
        for (int rating = 1; rating <= 5; rating++) {
            var factor = factors.get(rating);
            if (factor.compareTo(new BigDecimal("0.75")) < 0 || factor.compareTo(new BigDecimal("1.40")) > 0
                    || rating > 1 && factor.compareTo(factors.get(rating - 1)) <= 0)
                throw new IllegalArgumentException("Team factors must increase within 0.75 to 1.40");
        }
        if (minimum.signum() < 0 || minimum.compareTo(maximum) > 0 || maximum.precision() - maximum.scale() > 8
                || leagues.values().stream().anyMatch(price -> price.compareTo(maximum) > 0)
                || base.signum() <= 0 || !categories.keySet().containsAll(EnumSet.allOf(Category.class))
                || demand.keySet().stream().anyMatch(p -> p < 0 || p > 100)
                || List.of(leagues, importance, derbies, factors, stadiums, categories, demand).stream()
                .flatMap(map -> map.values().stream()).anyMatch(value -> value.signum() <= 0))
            throw new IllegalArgumentException("Invalid ticket pricing bounds, categories or multipliers");
    }

    public BigDecimal calculate(String competition, int home, int away, int homeRating, int awayRating, int stadium,
                                Category category, long sold, long total) {
        String pair = Math.min(home, away) + "-" + Math.max(home, away);
        var tier = total > 0 && sold >= 0 && sold <= total
                ? demand.floorEntry((int) (sold * 100 / total)) : null;
        return leagues.getOrDefault(competition, base)
                .multiply(factors.get(homeRating).add(factors.get(awayRating)).divide(BigDecimal.valueOf(2)))
                .multiply(importance.getOrDefault(competition, ONE))
                .multiply(derbies.getOrDefault(pair, ONE))
                .multiply(stadiums.getOrDefault(stadium, ONE))
                .multiply(categories.get(category))
                .multiply(tier == null ? ONE : tier.getValue())
                .max(leagues.getOrDefault(competition, minimum)).max(minimum).min(maximum).setScale(2, RoundingMode.HALF_UP);
    }
}
