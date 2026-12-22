package com.backend.common;

import java.util.Locale;

public final class CountryFlags {
    private CountryFlags() {}

    public static String key(String country) {
        if (country == null) return null;
        return switch (country.trim().toLowerCase(Locale.ROOT)) {
            case "england", "gb-eng" -> "gb-eng";
            case "spain", "es" -> "es";
            case "germany", "de" -> "de";
            case "italy", "it" -> "it";
            case "france", "fr" -> "fr";
            case "monaco", "mc" -> "mc";
            case "morocco", "ma" -> "ma";
            default -> null;
        };
    }
}
