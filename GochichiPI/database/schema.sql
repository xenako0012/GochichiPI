-- Esquema inicial de base de datos para RelicPocket (base GochichiPI)
-- Compatible con MySQL 8+ / MariaDB 10.6+

CREATE DATABASE IF NOT EXISTS gochichi
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE gochichi;

-- 1. Cuentas de usuario y monedero global
CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) NOT NULL,
  username VARCHAR(40) NOT NULL,
  email VARCHAR(120) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  coins INT UNSIGNED NOT NULL DEFAULT 240,
  tutorial_seen BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Mascotas asignadas (vínculo estricto: una mascota activa por usuario)
CREATE TABLE IF NOT EXISTS pets (
  id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  name VARCHAR(40) NOT NULL,
  egg_id ENUM('huevo1', 'huevo2', 'huevo3') NOT NULL,
  egg_type ENUM('verde', 'rosa', 'azul') NOT NULL,
  stage TINYINT UNSIGNED NOT NULL DEFAULT 1,
  level INT UNSIGNED NOT NULL DEFAULT 1,
  xp INT UNSIGNED NOT NULL DEFAULT 0,
  hunger TINYINT UNSIGNED NOT NULL DEFAULT 82,
  happiness TINYINT UNSIGNED NOT NULL DEFAULT 82,
  energy TINYINT UNSIGNED NOT NULL DEFAULT 82,
  hygiene TINYINT UNSIGNED NOT NULL DEFAULT 82,
  is_light_on BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pets_user (user_id),
  CONSTRAINT fk_pets_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Catálogo maestro de comida y decoraciones del claro del bosque
CREATE TABLE IF NOT EXISTS items_catalog (
  id VARCHAR(64) NOT NULL,
  category ENUM('food', 'decoration') NOT NULL,
  name VARCHAR(80) NOT NULL,
  icon VARCHAR(16) NOT NULL,
  description VARCHAR(255) NOT NULL,
  price INT UNSIGNED NOT NULL DEFAULT 0,
  hunger_boost TINYINT UNSIGNED NOT NULL DEFAULT 0,
  happy_boost TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Inventario y objetos colocados de cada jugador (sincronizado con /libro y /mascota)
CREATE TABLE IF NOT EXISTS user_inventory (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id CHAR(36) NOT NULL,
  item_id VARCHAR(64) NOT NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 0,
  is_placed BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_user_inventory_item (user_id, item_id),
  CONSTRAINT fk_inventory_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_inventory_item FOREIGN KEY (item_id) REFERENCES items_catalog (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Relación de amistad entre jugadores
CREATE TABLE IF NOT EXISTS friendships (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id CHAR(36) NOT NULL,
  friend_id CHAR(36) NOT NULL,
  status ENUM('pending', 'accepted') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_friendship_pair (user_id, friend_id),
  CONSTRAINT fk_friendships_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_friendships_friend FOREIGN KEY (friend_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Eventos cooperativos (portada y futuro Salón de Eventos)
CREATE TABLE IF NOT EXISTS coop_events (
  id VARCHAR(64) NOT NULL,
  title VARCHAR(120) NOT NULL,
  description VARCHAR(255) NOT NULL,
  target_goal INT UNSIGNED NOT NULL DEFAULT 1000,
  current_progress INT UNSIGNED NOT NULL DEFAULT 0,
  reward_coins INT UNSIGNED NOT NULL DEFAULT 100,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  end_date DATETIME NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Datos iniciales del catálogo de tienda e inventario
INSERT IGNORE INTO items_catalog (id, category, name, icon, description, price, hunger_boost, happy_boost) VALUES
  ('baya_roja', 'food', 'Baya del Claro', '🍓', 'Fruta silvestre dulce recogida junto al claro del bosque.', 15, 15, 5),
  ('pastel_musgo', 'food', 'Pastelito Dulce', '🍰', 'Bizcocho esponjoso horneado con miel de trébol.', 30, 25, 15),
  ('te_hojas', 'food', 'Té de Rocío', '🍵', 'Infusión tibia que reconforta a tu criatura tras jugar.', 20, 10, 10),
  ('lantern', 'decoration', 'Farolillo Retro', '🏮', 'Ilumina el claro del bosque durante el ciclo nocturno.', 45, 0, 0),
  ('picnic', 'decoration', 'Manta de Picnic', '🧺', 'Rincón acogedor a cuadros para descansar en el claro.', 60, 0, 0),
  ('signpost', 'decoration', 'Cartel de Madera', '🪧', 'Señal clásica del sendero junto al árbol del claro.', 50, 0, 0);

-- Evento cooperativo activo por defecto para la portada
INSERT IGNORE INTO coop_events (id, title, description, target_goal, current_progress, reward_coins, is_active, end_date) VALUES
  ('evt_claro_retro_01', 'Festival del Claro Retro', 'Cuida a tu criatura y reúne energía comunitaria para encender las luciérnagas del bosque.', 1000, 340, 120, TRUE, DATE_ADD(NOW(), INTERVAL 14 DAY));
