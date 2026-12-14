package com.barberbooking.controller;

import com.barberbooking.dto.ShopRequest;
import com.barberbooking.dto.ShopResponse;
import com.barberbooking.model.ShopImage;
import com.barberbooking.service.ShopImageService;
import com.barberbooking.service.ShopService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/shops")
public class ShopController {

    private final ShopService shopService;
    private final ShopImageService shopImageService;

    public ShopController(
            ShopService shopService,
            ShopImageService shopImageService
    ) {
        this.shopService = shopService;
        this.shopImageService = shopImageService;
    }

    @PostMapping
    public ResponseEntity<ShopResponse> createShop(
            Authentication authentication,
            @Valid @RequestBody ShopRequest request
    ) {

        if (authentication == null || !authentication.isAuthenticated()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        ShopResponse response = shopService.createShop(
                authentication.getName(),
                request
        );

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<List<ShopResponse>> getAllShops() {
        return ResponseEntity.ok(shopService.getAllShops());
    }

    @GetMapping("/{shopId}/image")
    public ResponseEntity<byte[]> getShopImage(
            @PathVariable Long shopId
    ) {
        Optional<ShopImage> image = shopImageService.getImage(shopId);
        if (image.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        ShopImage shopImage = image.get();
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(shopImage.getContentType()))
                .cacheControl(CacheControl.noCache())
                .body(shopImage.getImageData());
    }

    @PutMapping(
            value = "/{shopId}/image",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<ShopResponse> uploadShopImage(
            @PathVariable Long shopId,
            Authentication authentication,
            @RequestParam("file") MultipartFile file
    ) {
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        shopImageService.uploadImage(
                shopId,
                authentication.getName(),
                file
        );
        return ResponseEntity.ok(shopService.getShop(shopId));
    }

    @DeleteMapping("/{shopId}/image")
    public ResponseEntity<ShopResponse> deleteShopImage(
            @PathVariable Long shopId,
            Authentication authentication
    ) {
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        shopImageService.deleteImage(shopId, authentication.getName());
        return ResponseEntity.ok(shopService.getShop(shopId));
    }

    @GetMapping("/{shopId}")
    public ResponseEntity<ShopResponse> getShop(
            @PathVariable Long shopId
    ) {
        return ResponseEntity.ok(shopService.getShop(shopId));
    }

    // Public endpoint: find a barber shop using its unique URL slug.
    @GetMapping("/slug/{slug}")
    public ResponseEntity<ShopResponse> getShopBySlug(
            @PathVariable String slug
    ) {
        return ResponseEntity.ok(shopService.getShopBySlug(slug));
    }

    @PutMapping("/{shopId}")
    public ResponseEntity<ShopResponse> updateShop(
            @PathVariable Long shopId,
            Authentication authentication,
            @Valid @RequestBody ShopRequest request
    ) {

        if (authentication == null || !authentication.isAuthenticated()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        ShopResponse response = shopService.updateShop(
                shopId,
                authentication.getName(),
                request
        );

        return ResponseEntity.ok(response);
    }
}

