package com.barberbooking.repository;

import com.barberbooking.model.ShopImage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Set;

public interface ShopImageRepository extends JpaRepository<ShopImage, Long> {

    @Query("select image.shopId from ShopImage image")
    Set<Long> findShopIdsWithImages();
}
