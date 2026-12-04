-- 003_promotions.sql
-- Feature 3: configurable promotions, frequently-bought-together, promotion attribution.
-- Additive only. Target: MariaDB 11.x.
--
-- BACKUP FIRST:
--   CREATE TABLE products_bak_20261202 AS SELECT * FROM products;

CREATE TABLE IF NOT EXISTS promotions (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  title       VARCHAR(120) NOT NULL,
  type        VARCHAR(20)  NOT NULL,        -- bundle | threshold | free_delivery
  code        VARCHAR(40)  DEFAULT '',      -- optional, lets a promo be coupon-gated
  config      TEXT         NOT NULL,        -- JSON, see below
  starts_at   TIMESTAMP NULL,
  ends_at     TIMESTAMP NULL,
  active      TINYINT NOT NULL DEFAULT 1,
  priority    INT NOT NULL DEFAULT 100,     -- lower number applies first
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_promotions_active (active, starts_at, ends_at, priority)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

/*
config examples (validated server-side, never trusted from the client):

bundle        {"product_slugs":["face-body-lotion-spf","baby-glowing-oil"],"price":18000}
threshold     {"min_subtotal":40000,"type":"percent","value":10}       -- 10% off above ₦40k
threshold     {"min_qty":3,"type":"fixed_off","value":2000}            -- ₦2,000 off 3+ items
free_delivery {"min_subtotal":50000}
bundle        {"required_slug":"purify-glow-cleanser","extra_slugs":["princess-acne-cream"],"price":13000}
*/

-- Attribution: which promotion gave which discount on which order.
CREATE TABLE IF NOT EXISTS order_promotions (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  order_id      INT NOT NULL,
  promotion_id  INT NOT NULL,
  discount      INT NOT NULL DEFAULT 0,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_order_promo (order_id, promotion_id),
  INDEX idx_op_promotion (promotion_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Frequently bought together, rebuilt nightly from orders.items.
CREATE TABLE IF NOT EXISTS product_affinity (
  product_a  VARCHAR(120) NOT NULL,
  product_b  VARCHAR(120) NOT NULL,
  co_count   INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (product_a, product_b),
  INDEX idx_affinity_b (product_b, co_count DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
