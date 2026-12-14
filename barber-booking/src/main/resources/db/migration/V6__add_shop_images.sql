CREATE TABLE shop_images (
    shop_id BIGINT NOT NULL PRIMARY KEY,
    content_type VARCHAR(32) NOT NULL,
    image_data LONGBLOB NOT NULL,
    CONSTRAINT fk_shop_images_shop
        FOREIGN KEY (shop_id)
        REFERENCES barber_shops(id)
        ON DELETE CASCADE
);
