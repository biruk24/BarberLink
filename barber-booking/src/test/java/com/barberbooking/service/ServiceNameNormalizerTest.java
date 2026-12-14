package com.barberbooking.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ServiceNameNormalizerTest {

    @Test
    void treatsMensHaircutAsHaircut() {
        assertEquals("haircut", ServiceNameNormalizer.normalize("Men's Haircut"));
        assertEquals("haircut", ServiceNameNormalizer.normalize("Men\u2019s Haircut"));
    }

    @Test
    void preservesExistingServiceCategories() {
        assertEquals("haircut", ServiceNameNormalizer.normalize(" Haircut "));
        assertEquals("beard trim", ServiceNameNormalizer.normalize("Beard Trim"));
        assertEquals("", ServiceNameNormalizer.normalize(null));
    }
}
