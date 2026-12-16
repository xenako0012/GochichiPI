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

-- 5. Amistades reales (V12): solicitud pending -> accepted; rechazar o
-- eliminar borra la fila. La gestión completa vive en /api/social.
CREATE TABLE IF NOT EXISTS friendships (
  id CHAR(36) NOT NULL,
  requester_id CHAR(36) NOT NULL,
  addressee_id CHAR(36) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_friendship_pair (requester_id, addressee_id),
  KEY idx_friendships_req (requester_id),
  KEY idx_friendships_addr (addressee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Eventos cooperativos reales (V12): action_kind dice qué acción
-- validada en servidor suma puntos (cuidar/regar/jugar). El progreso es la
-- suma de aportaciones reales, nunca un número sembrado.
CREATE TABLE IF NOT EXISTS coop_events (
  id CHAR(36) NOT NULL,
  title VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  target_goal BIGINT NOT NULL DEFAULT 1000,
  current_progress BIGINT NOT NULL DEFAULT 0,
  reward_coins INT NOT NULL DEFAULT 200,
  action_kind VARCHAR(16) NOT NULL DEFAULT 'cuidar',
  completed_at TIMESTAMP NULL DEFAULT NULL,
  start_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  end_date TIMESTAMP NOT NULL DEFAULT (CURRENT_TIMESTAMP + INTERVAL 30 DAY),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS event_contributions (
  id CHAR(36) NOT NULL,
  event_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  points_contributed INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_event_contribution_user (event_id, user_id),
  KEY idx_event_contrib_event (event_id),
  KEY idx_event_contrib_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS event_contribution_log (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  points INT NOT NULL DEFAULT 0,
  action_kind VARCHAR(16) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_event_log_user_day (event_id, user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS event_reward_claims (
  event_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  claimed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (event_id, user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Notificaciones derivadas de hechos reales (amistad/eventos)
CREATE TABLE IF NOT EXISTS notifications (
  id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  type VARCHAR(32) NOT NULL,
  title VARCHAR(150) NOT NULL,
  message VARCHAR(500) NOT NULL,
  related_user_id CHAR(36) NULL,
  event_id CHAR(36) NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notifications_user (user_id, is_read, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Datos iniciales del catálogo de tienda e inventario
INSERT IGNORE INTO items_catalog (id, category, name, icon, description, price, hunger_boost, happy_boost) VALUES
  ('baya_roja', 'food', 'Baya del Claro', '🍓', 'Fruta silvestre dulce recogida junto al claro del bosque.', 15, 15, 5),
  ('pastel_musgo', 'food', 'Pastelito Dulce', '🍰', 'Bizcocho esponjoso horneado con miel de trébol.', 30, 25, 15),
  ('te_hojas', 'food', 'Té de Rocío', '🍵', 'Infusión tibia que reconforta a tu criatura tras jugar.', 20, 10, 10),
  ('lantern', 'decoration', 'Farolillo Retro', '🏮', 'Ilumina el claro del bosque durante el ciclo nocturno.', 45, 0, 0),
  ('picnic', 'decoration', 'Manta de Picnic', '🧺', 'Rincón acogedor a cuadros para descansar en el claro.', 60, 0, 0),
  ('signpost', 'decoration', 'Cartel de Madera', '🪧', 'Señal clásica del sendero junto al árbol del claro.', 50, 0, 0);

-- Eventos cooperativos iniciales: nacen a 0 y solo avanzan con acciones
-- reales validadas en servidor (mismos que siembra ensureSchema.ts).
INSERT IGNORE INTO coop_events (id, title, description, target_goal, current_progress, reward_coins, action_kind, start_date, end_date, is_active) VALUES
  ('11111111-2222-3333-4444-555555555501', 'Festival del Rocío Luminoso', 'Riega los huertos del poblado entre toda la comunidad para encender los farolillos ancestrales del claro. Cada riego recompensado suma 3 puntos.', 90, 0, 180, 'regar', NOW(), '2027-03-01 23:59:59', TRUE),
  ('11111111-2222-3333-4444-555555555502', 'Cosecha de la Gran Bellota Dorada', 'Juega a los minijuegos del claro y suma energía para el festín comunitario. Cada minijuego completado con puntos suma 5 puntos.', 150, 0, 250, 'jugar', NOW(), '2027-03-01 23:59:59', TRUE),
  ('11111111-2222-3333-4444-555555555503', 'Torneo de Guardianes Reliquia', 'Cuida a vuestras mascotas cubriendo sus necesidades reales (comer, jugar, asearse, mimos con sentido). Cada cuidado recompensado suma 2 puntos.', 120, 0, 220, 'cuidar', NOW(), '2027-03-01 23:59:59', TRUE);
