-- 001_order_tracking.sql
-- Feature 1: tracking references, shipment info, status timeline, notification log.
-- Additive only. Target: MariaDB 11.x (uses ADD COLUMN IF NOT EXISTS).
--
-- BACKUP FIRST:
--   CREATE TABLE orders_bak_20261202 AS SELECT * FROM orders;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS courier          VARCHAR(80)  DEFAULT '' AFTER status,
  ADD COLUMN IF NOT EXISTS tracking_number  VARCHAR(120) DEFAULT '' AFTER courier,
  ADD COLUMN IF NOT EXISTS tracking_url     VARCHAR(300) DEFAULT '' AFTER tracking_number,
  ADD COLUMN IF NOT EXISTS updated_at       TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;

ALTER TABLE orders
  ADD INDEX IF NOT EXISTS idx_orders_status_created (status, created_at),
  ADD INDEX IF NOT EXISTS idx_orders_phone          (phone),
  ADD INDEX IF NOT EXISTS idx_orders_email          (email);

CREATE TABLE IF NOT EXISTS order_events (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  order_id     INT NOT NULL,
  from_status  VARCHAR(20)  DEFAULT '',
  to_status    VARCHAR(20)  NOT NULL,
  actor        VARCHAR(20)  DEFAULT 'system',   -- system | admin | customer | payment
  note         VARCHAR(300) DEFAULT '',
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_oe_order (order_id, id),
  INDEX idx_oe_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One row per outbound message. dedupe_key makes duplicates impossible,
-- e.g. 'order:rmb-20261202-ab12:paid:email'.
CREATE TABLE IF NOT EXISTS notifications (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  order_id         INT NULL,
  cart_id          INT NULL,
  channel          VARCHAR(10)  NOT NULL,        -- email | whatsapp
  template         VARCHAR(60)  NOT NULL,        -- order_received | order_paid | shipped | ...
  recipient        VARCHAR(190) NOT NULL,
  dedupe_key       VARCHAR(190) NOT NULL,
  status           VARCHAR(12)  NOT NULL DEFAULT 'queued', -- queued|sent|failed|skipped_no_provider
  attempts         INT NOT NULL DEFAULT 0,
  next_attempt_at  TIMESTAMP NULL,
  last_error       VARCHAR(500) DEFAULT '',
  provider_ref     VARCHAR(120) DEFAULT '',
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  sent_at          TIMESTAMP NULL,
  UNIQUE KEY uq_notifications_dedupe (dedupe_key),
  INDEX idx_notifications_status (status, next_attempt_at),
  INDEX idx_notifications_order (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
