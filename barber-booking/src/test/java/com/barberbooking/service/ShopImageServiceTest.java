package com.barberbooking.service;

import com.barberbooking.model.BarberShop;
import com.barberbooking.model.ShopImage;
import com.barberbooking.repository.ShopImageRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ShopImageServiceTest {

    @Mock
    private ShopImageRepository shopImageRepository;

    @Mock
    private ShopAuthorizationService shopAuthorizationService;

    private ShopImageService shopImageService;

    @BeforeEach
    void setUp() {
        shopImageService = new ShopImageService(
                shopImageRepository,
                shopAuthorizationService
        );
    }

    @Test
    void savesAValidPngForTheAuthenticatedShopOwner() throws IOException {
        long shopId = 12L;
        BarberShop shop = new BarberShop();
        shop.setId(shopId);
        byte[] imageBytes = createPng();
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "shop.png",
                "image/png",
                imageBytes
        );

        when(shopAuthorizationService.requireShopOwner(
                shopId,
                "owner@example.com"
        )).thenReturn(shop);
        when(shopImageRepository.findById(shopId)).thenReturn(Optional.empty());

        shopImageService.uploadImage(shopId, "owner@example.com", file);

        ArgumentCaptor<ShopImage> savedImage =
                ArgumentCaptor.forClass(ShopImage.class);
        verify(shopImageRepository).save(savedImage.capture());
        assertEquals(shopId, savedImage.getValue().getShopId());
        assertEquals("image/png", savedImage.getValue().getContentType());
        assertArrayEquals(imageBytes, savedImage.getValue().getImageData());
    }

    @Test
    void rejectsUnsupportedFilesBeforeSaving() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "shop.svg",
                "image/svg+xml",
                "<svg/>".getBytes()
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> shopImageService.uploadImage(12L, "owner@example.com", file)
        );

        verify(shopImageRepository, never()).save(any(ShopImage.class));
    }

    @Test
    void reportsWhenAShopHasNoImage() {
        when(shopImageRepository.findById(12L)).thenReturn(Optional.empty());

        assertTrue(shopImageService.getImage(12L).isEmpty());
    }

    private byte[] createPng() throws IOException {
        BufferedImage image = new BufferedImage(
                2,
                2,
                BufferedImage.TYPE_INT_RGB
        );
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        ImageIO.write(image, "png", output);
        return output.toByteArray();
    }
}
