BEGIN;
CREATE SCHEMA IF NOT EXISTS zathi;
CREATE TABLE IF NOT EXISTS zathi.categories (
  id text PRIMARY KEY,
  name text NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS zathi.products (
  id text PRIMARY KEY,
  category_id text NOT NULL REFERENCES zathi.categories(id),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price integer NOT NULL CHECK (price >= 0),
  images jsonb NOT NULL DEFAULT '[]',
  example boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS zathi.variants (
  id text PRIMARY KEY,
  product_id text NOT NULL REFERENCES zathi.products(id),
  size text NOT NULL,
  color text NOT NULL,
  stock integer NOT NULL CHECK (stock >= 0),
  UNIQUE(product_id, size, color)
);
CREATE TABLE IF NOT EXISTS zathi.shipping_rates (
  code text PRIMARY KEY,
  name text NOT NULL,
  fee integer NOT NULL CHECK (fee >= 0)
);
CREATE TABLE IF NOT EXISTS zathi.orders (
  id text PRIMARY KEY,
  recipient text NOT NULL,
  address_line text NOT NULL,
  region text NOT NULL REFERENCES zathi.shipping_rates(code),
  subtotal integer NOT NULL,
  shipping integer NOT NULL,
  total integer NOT NULL,
  payment text NOT NULL,
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS zathi.order_items (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id text NOT NULL REFERENCES zathi.orders(id),
  product_id text NOT NULL REFERENCES zathi.products(id),
  variant_id text NOT NULL REFERENCES zathi.variants(id),
  name text NOT NULL,
  size text NOT NULL,
  color text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price integer NOT NULL CHECK (unit_price > 0)
);
INSERT INTO zathi.categories (id,name) VALUES
  ('outer','Outer'),('jaket','Jaket'),('kemeja','Kemeja'),('aksesori','Aksesori')
ON CONFLICT DO NOTHING;
INSERT INTO zathi.products (id,category_id,name,description,price,images,example,created_at) VALUES
  ('zathi-outer','outer','Outer Hitam Zathi','Foto koleksi Ramadhan Zathi. Harga dan varian merupakan data demo.',289000,'["assets/zathi/IMG_5903.jpg","assets/zathi/IMG_5970.jpg","assets/zathi/IMG_5953.jpg"]',true,'2027-01-07'),
  ('sample-jacket','jaket','City Jacket','Produk contoh jaket.',895000,'["assets/blazer.jpg"]',true,'2027-01-06'),
  ('sample-shirt','kemeja','Classic Shirt','Produk contoh kemeja.',475000,'["assets/shirt.jpg"]',true,'2027-01-05'),
  ('sample-bag','aksesori','Everyday Bag','Produk contoh tas.',1250000,'["assets/bag.jpg"]',true,'2027-01-04'),
  ('sample-coat','outer','Tailored Coat','Produk contoh mantel.',1490000,'["assets/dress.jpg"]',true,'2027-01-03'),
  ('sample-studio','jaket','Studio Jacket','Produk contoh jaket.',975000,'["assets/coat.jpg"]',true,'2027-01-02'),
  ('sample-shoes','aksesori','Pointed Heels','Produk contoh sepatu.',790000,'["assets/shoes.jpg"]',true,'2027-01-01')
ON CONFLICT DO NOTHING;
INSERT INTO zathi.variants (id,product_id,size,color,stock) VALUES
  ('outer-s-black','zathi-outer','S','Hitam',10),
  ('outer-m-black','zathi-outer','M','Hitam',12),
  ('outer-l-black','zathi-outer','L','Hitam',8),
  ('jacket-m','sample-jacket','M','Cokelat',8),
  ('shirt-m','sample-shirt','M','Putih',12),
  ('bag-os','sample-bag','One size','Cokelat',5),
  ('coat-m','sample-coat','M','Cokelat',6),
  ('studio-m','sample-studio','M','Olive',7),
  ('shoes-38','sample-shoes','38','Netral',4)
ON CONFLICT DO NOTHING;
INSERT INTO zathi.shipping_rates (code,name,fee) VALUES
  ('JAWA','Jawa (demo)',15000),('SUMATERA','Sumatera (demo)',25000),
  ('LAIN','Wilayah lain (demo)',35000)
ON CONFLICT DO NOTHING;
COMMIT;
