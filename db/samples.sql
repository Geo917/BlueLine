INSERT INTO public."User" ("Fname", "Lname", birth_date, role, password_hash, created_at)
VALUES
  ('Geo', 'Hassan', '2001-04-12', 'buyer', 'test_hash_buyer_1', NOW()),
  ('mouza', 'fateh', '1998-09-23', 'seller', 'test_hash_seller_1', NOW()),
  ('Nabil', 'ibn3mti', '1996-01-17', 'courier', 'test_hash_courier_1', NOW());

  INSERT INTO public."Contact" (id,"User_id", type, value, is_main)
VALUES
  (1,1, 'email', 'geo.test@example.com', TRUE),
  (2,2, 'email', 'mouz.store@example.com', TRUE),
  (3,2, 'phone', '+963900000003', False)

  INSERT INTO public."Address" (id,"User_id", region, country, city, street, lat, lng)
VALUES
  (1,2, 'Homs', 'Syria', 'Homs', 'Al-Dablan Street', 34.7324000, 36.7135000),
  (2,1, 'Homs', 'Syria', 'Homs', 'Al-Hadara Street', 34.7268000, 36.7089000);


  INSERT INTO public."Store" (id,"User_id", name, "Address_id")
VALUES
  (1,2, 'Homs-Tech', 1);


INSERT INTO public."Product" (id,name, type, price, "Store_id", "Address_id", stock, created_at)
VALUES
  (1,'Mechanical Keyboard', 'peripherals', 45.00, 1, 1, 12, NOW()),
  (2,'USB-C Hub', 'adapters', 18.50, 1, NULL, 25, NOW());


INSERT INTO public."Media" (id,"Product_id", media_type, media_url, sort_order, created_at)
VALUES
  (1,1, 'image', '/uploads/keyboard-main.jpg', 0, NOW()),
  (2,1, 'video', '/uploads/keyboard-soundtest.mp4', 1, NOW()),
  (3,2, 'image', '/uploads/usbc-hub.jpg', 0, NOW());


INSERT INTO public."Order" (id,date, "User_id", total_price, status, "Address_id", "User_courier_id", created_at)
VALUES
  (1,CURRENT_DATE, 1, 63.50, 'pending', 2, 3, NOW());

INSERT INTO public."Item" (id,"Order_id", "Product_id", unit_price, quantity)
VALUES
  (1,1, 1, 45.00, 65),
  (2,1, 2, 18.50, 1)

-----------------will fail---------------------
INSERT INTO public."Contact" (id,"User_id", type, value, is_main)
VALUES (12,1, 'email', 'geo.test@example.com', FALSE);


  