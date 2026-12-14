package com.barberbooking.service;

import java.util.Locale;

final class ServiceNameNormalizer {

    private ServiceNameNormalizer() {
    }

    static String normalize(String name) {
        if (name == null) {
            return "";
        }

        String normalized = name.trim()
                .toLowerCase(Locale.ROOT)
                .replace('\u2019', '\'');

        return "men's haircut".equals(normalized) ? "haircut" : normalized;
    }
}
