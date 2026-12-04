-- 002_abandoned_carts.sql
-- Feature 2: persistent carts, consent, reminder bookkeeping.
-- Additive only. Target: MariaDB 11.x.
--
-- BACKUP FIRST:
--   CREATE TABLE coupons_bak_20261202 AS SELECT * FROM coupons;

CREATE TABLE IF NOT EXISTS carts (
  id                 INT AUTO_INCREMENT PRIMARY KEY,
  token              VARCHAR(64)  NOT NULL,          -- anonymous browser id
  email              VARCHAR(190) DEFAULT '',
  phone              VARCHAR(40)  DEFAULT '',
  items              TEXT         NOT NULL,          -- JSON snapshot [{id,name,qty,price,color}]
  subtotal           INT NOT NULL DEFAULT 0,
  coupon             VARCHAR(40)  DEFAULT '',
  consent_email      TINYINT NOT NULL DEFAULT 0,
  consent_whatsapp   TINYINT NOT NULL DEFAULT 0,
  consent_at         TIMESTAMP NULL,
  unsubscribed_at    TIMESTAMP NULL,
  status             VARCHAR(12) NOT NULL DEFAULT 'active', -- active|abandoned|recovered|expired
  recovered_order_ref VARCHAR(60) DEFAULT '',
  last_activity_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at         TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_carts_token (token),
  INDEX idx_carts_status_activity (status, last_activity_at),
  INDEX idx_carts_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Unique (cart_id, kind) is what prevents a second "1h" or "24h" reminder.
CREATE TABLE IF NOT EXISTS cart_reminders (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  cart_id    INT NOT NULL,
  kind       VARCHAR(10) NOT NULL,   -- 1h | 24h
  channel    VARCHAR(10) NOT NULL DEFAULT 'email',
  sent_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_cart_reminder (cart_id, kind),
  INDEX idx_cart_reminders_sent (sent_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
