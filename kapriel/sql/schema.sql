-- Kapriel Ordering System - MySQL Schema
-- Run this in phpMyAdmin or: mysql -u root < schema.sql

CREATE DATABASE IF NOT EXISTS kapriel
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE kapriel;

-- Staff (extends Person)
CREATE TABLE staff (
  id          VARCHAR(10)  PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  contact     VARCHAR(50)  DEFAULT '',
  role        VARCHAR(50)  NOT NULL,
  created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Customers (extends Person)
CREATE TABLE customers (
  id          VARCHAR(10)  PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  contact     VARCHAR(50)  DEFAULT '',
  created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Menu / Food items
CREATE TABLE menu_items (
  id          VARCHAR(10)  PRIMARY KEY,
  name        VARCHAR(120) NOT NULL,
  price       DECIMAL(10,2) NOT NULL,
  description TEXT,
  category    VARCHAR(50)  NOT NULL,
  available   TINYINT(1)   NOT NULL DEFAULT 1,
  created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Orders
CREATE TABLE orders (
  id          VARCHAR(15)  PRIMARY KEY,
  customer_id VARCHAR(10)  NOT NULL,
  staff_id    VARCHAR(10)  DEFAULT NULL,
  status      ENUM('Pending','Processing','Completed','Cancelled') NOT NULL DEFAULT 'Pending',
  order_date  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_order_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
  CONSTRAINT fk_order_staff    FOREIGN KEY (staff_id)    REFERENCES staff(id)
) ENGINE=InnoDB;

-- Order lines (Order contains FoodItems with quantity)
CREATE TABLE order_items (
  id          INT          AUTO_INCREMENT PRIMARY KEY,
  order_id    VARCHAR(15)  NOT NULL,
  item_id     VARCHAR(10)  NOT NULL,
  quantity    INT          NOT NULL DEFAULT 1,
  unit_price  DECIMAL(10,2) NOT NULL,  -- snapshot of price at order time
  CONSTRAINT fk_oi_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_oi_item  FOREIGN KEY (item_id)  REFERENCES menu_items(id),
  UNIQUE KEY uq_order_item (order_id, item_id)
) ENGINE=InnoDB;

-- Payments (Cash or GCash)
CREATE TABLE payments (
  id          VARCHAR(15)  PRIMARY KEY,
  order_id    VARCHAR(15)  NOT NULL UNIQUE,
  amount      DECIMAL(10,2) NOT NULL,
  method      ENUM('Cash','GCash') NOT NULL,
  tendered    DECIMAL(10,2) DEFAULT NULL,   -- for Cash
  change_amt  DECIMAL(10,2) DEFAULT NULL,   -- for Cash
  reference   VARCHAR(100) DEFAULT NULL,    -- for GCash
  paid_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pay_order FOREIGN KEY (order_id) REFERENCES orders(id)
) ENGINE=InnoDB;

-- Helpful indexes
CREATE INDEX idx_orders_status   ON orders(status);
CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_menu_category   ON menu_items(category);
CREATE INDEX idx_menu_available  ON menu_items(available);
