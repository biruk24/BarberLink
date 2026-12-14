package com.barberbooking.service;

import com.barberbooking.model.BarberShop;
import com.barberbooking.model.ShopImage;
import com.barberbooking.repository.ShopImageRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;

@Service
public class ShopImageService {

    private static final long MAX_IMAGE_SIZE_BYTES = 2L * 1024 * 1024;
    private static final int MAX_IMAGE_DIMENSION = 4096;
    private static final long MAX_IMAGE_PIXELS = 16_000_000L;
    private static final Set<String> ALLOWED_CONTENT_TYPES =
            Set.of("image/jpeg", "image/png");

    private final ShopImageRepository shopImageRepository;
    private final ShopAuthorizationService shopAuthorizationService;

    public ShopImageService(
            ShopImageRepository shopImageRepository,
            ShopAuthorizationService shopAuthorizationService
    ) {
        this.shopImageRepository = shopImageRepository;
        this.shopAuthorizationService = shopAuthorizationService;
    }

    @Transactional
    public void uploadImage(
            Long shopId,
            String authenticatedEmail,
            MultipartFile file
    ) {
        BarberShop shop = shopAuthorizationService.requireShopOwner(
                shopId,
                authenticatedEmail
        );
        ValidatedImage validatedImage = validateImage(file);
        ShopImage image = shopImageRepository.findById(shopId)
                .orElseGet(ShopImage::new);

        image.setShopId(shopId);
        image.setBarberShop(shop);
        image.setContentType(validatedImage.contentType());
        image.setImageData(validatedImage.data());
        shopImageRepository.save(image);
    }

    @Transactional(readOnly = true)
    public ShopImage getImage(Long shopId) {
        return shopImageRepository.findById(shopId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "This shop does not have an image"
                ));
    }

    @Transactional
    public void deleteImage(Long shopId, String authenticatedEmail) {
        shopAuthorizationService.requireShopOwner(shopId, authenticatedEmail);
        shopImageRepository.deleteById(shopId);
    }

    private ValidatedImage validateImage(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Choose an image to upload");
        }

        if (file.getSize() > MAX_IMAGE_SIZE_BYTES) {
            throw new IllegalArgumentException(
                    "Shop images must be 2 MB or smaller"
            );
        }

        String declaredContentType = file.getContentType();
        if (declaredContentType == null
                || !ALLOWED_CONTENT_TYPES.contains(
                        declaredContentType.toLowerCase(Locale.ROOT))) {
            throw new IllegalArgumentException(
                    "Shop images must be JPEG or PNG files"
            );
        }

        try {
            byte[] data = file.getBytes();
            try (ImageInputStream input = ImageIO.createImageInputStream(
                    new ByteArrayInputStream(data))) {
                if (input == null) {
                    throw new IllegalArgumentException(
                            "The uploaded file is not a valid image"
                    );
                }

                Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
                if (!readers.hasNext()) {
                    throw new IllegalArgumentException(
                            "The uploaded file is not a valid JPEG or PNG image"
                    );
                }

                ImageReader reader = readers.next();
                try {
                    reader.setInput(input, true, true);
                    String detectedType = switch (
                            reader.getFormatName().toLowerCase(Locale.ROOT)) {
                        case "jpg", "jpeg" -> "image/jpeg";
                        case "png" -> "image/png";
                        default -> "";
                    };
                    if (!declaredContentType.equalsIgnoreCase(detectedType)) {
                        throw new IllegalArgumentException(
                                "The image contents do not match the file type"
                        );
                    }

                    int width = reader.getWidth(0);
                    int height = reader.getHeight(0);
                    if (width <= 0
                            || height <= 0
                            || width > MAX_IMAGE_DIMENSION
                            || height > MAX_IMAGE_DIMENSION
                            || (long) width * height > MAX_IMAGE_PIXELS) {
                        throw new IllegalArgumentException(
                                "Image dimensions must be 4096 by 4096 pixels or smaller"
                        );
                    }
                } finally {
                    reader.dispose();
                }
            }

            return new ValidatedImage(
                    declaredContentType.toLowerCase(Locale.ROOT),
                    data
            );
        } catch (IOException exception) {
            throw new IllegalArgumentException(
                    "The uploaded file could not be read as an image",
                    exception
            );
        }
    }

    private record ValidatedImage(String contentType, byte[] data) {
    }
}
