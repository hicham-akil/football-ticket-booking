package com.backend;

import com.backend.match.service.match.PricingRules;
import com.backend.zone.entity.Zone.Category;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Map;
import java.util.TreeMap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PricingRulesTest {
    private PricingRules rules() {
        var rules = new PricingRules();
        rules.setMinimum(BigDecimal.valueOf(20));
        rules.setMaximum(BigDecimal.valueOf(400));
        rules.setBase(new BigDecimal("50.005"));
        rules.setLeagues(Map.of("PL", BigDecimal.valueOf(60)));
        rules.setCategories(Map.of(Category.STANDARD, BigDecimal.ONE, Category.PREMIUM, new BigDecimal("1.5"),
                Category.VIP, BigDecimal.valueOf(2)));
        rules.setDefaultRating(3);
        rules.setFactors(Map.of(1, new BigDecimal("0.8"), 2, new BigDecimal("0.9"), 3, BigDecimal.ONE,
                4, new BigDecimal("1.2"), 5, new BigDecimal("1.4")));
        rules.setDemand(new TreeMap<>(Map.of(70, new BigDecimal("1.2"))));
        return rules;
    }

    @Test
    void bothClubsContributeEquallyWithoutMultiplyingRawScores() {
        var rules = rules();
        assertThat(rules.calculate("PL", 66, 64, 5, 5, 7, Category.STANDARD, 0, 0)).isEqualByComparingTo("84");
        assertThat(rules.calculate("PL", 66, 71, 5, 2, 7, Category.STANDARD, 0, 0)).isEqualByComparingTo("69");
        assertThat(rules.calculate("PL", 71, 66, 2, 5, 7, Category.STANDARD, 0, 0)).isEqualByComparingTo("69");
        assertThat(rules.calculate("PL", 62, 341, 3, 3, 7, Category.STANDARD, 0, 0)).isEqualByComparingTo("60");
        assertThat(rules.calculate("PL", 71, 1076, 2, 2, 7, Category.STANDARD, 0, 0)).isEqualByComparingTo("60");
        rules.setDefaultRating(6);
        assertThatThrownBy(rules::validate).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void combinesRivalriesDemandAndBoundsWithSingleRounding() {
        var rules = rules();
        rules.setLeagues(Map.of("PL", BigDecimal.valueOf(100), "LOW", BigDecimal.ONE));
        rules.setImportance(Map.of("PL", new BigDecimal("1.2")));
        rules.setDerbies(Map.of("1-2", new BigDecimal("1.5")));
        rules.setStadiums(Map.of(7, new BigDecimal("1.1")));
        assertThat(rules.calculate("LOW", 3, 4, 1, 1, 5, Category.STANDARD, 0, 0)).isEqualByComparingTo("20");
        assertThat(rules.calculate("NEW", 3, 4, 3, 3, 5, Category.STANDARD, 0, 0)).isEqualByComparingTo("50.01");
        assertThat(rules.calculate("PL", 2, 1, 3, 4, 7, Category.STANDARD, 69, 100)).isEqualByComparingTo("217.80");
        assertThat(rules.calculate("PL", 1, 2, 4, 3, 7, Category.STANDARD, 70, 100)).isEqualByComparingTo("261.36");
        assertThat(rules.calculate("PL", 1, 2, 4, 3, 7, Category.VIP, 70, 100)).isEqualByComparingTo("400");
    }
}
