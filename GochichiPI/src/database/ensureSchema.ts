import type { RowDataPacket } from "mysql2";
import { pool } from "../db.js";

interface ColumnRow extends RowDataPacket {
  TABLE_NAME: string;
  COLUMN_NAME: string;
}

interface CollationRow extends RowDataPacket {
  COLLATION_NAME: string | null;
}

/**
 * Asegura de forma idempotente que la base de datos tenga las tablas y columnas
 * necesarias para RelicPocket aunque ya existiera un esquema previo de Gochichi.
 */
export async function ensureDatabaseSchema(): Promise<void> {
  await pool.query(`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS pocket_inventory (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      user_id CHAR(36) NOT NULL,
      item_id VARCHAR(64) NOT NULL,
      quantity INT UNSIGNED NOT NULL DEFAULT 0,
      is_placed BOOLEAN NOT NULL DEFAULT FALSE,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_pocket_inventory_item (user_id, item_id),
      CONSTRAINT fk_pocket_inventory_item FOREIGN KEY (item_id) REFERENCES items_catalog (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    INSERT IGNORE INTO items_catalog (id, category, name, icon, description, price, hunger_boost, happy_boost) VALUES
      ('baya_roja', 'food', 'Baya del Claro', '🍓', 'Fruta silvestre dulce recogida junto al claro del bosque.', 15, 15, 5),
      ('manzana_claro', 'food', 'Manzana Crujiente', '🍎', 'Manzana roja fresca; tu mascota la disfruta mordisco a mordisco hasta el corazón.', 18, 18, 8),
      ('platano_dulce', 'food', 'Plátano Dorado', '🍌', 'Fruta energética del claro; recarga fuerzas al instante tras pelarla.', 16, 14, 10),
      ('onigiri_bosque', 'food', 'Onigiri Clásico', '🍙', 'Bola de arroz triangular con alga nori crujiente; sacia rápido.', 22, 26, 8),
      ('pastel_musgo', 'food', 'Pastelito Dulce', '🍰', 'Bizcocho esponjoso horneado con miel de trébol.', 30, 25, 15),
      ('te_hojas', 'food', 'Té de Rocío', '🍵', 'Infusión tibia que reconforta a tu criatura tras jugar.', 20, 10, 10),
      ('sopa_letras', 'food', 'Sopa de Letras', '🍲', 'Tazón humeante con letras A-B-C-D flotantes; sube mucho el ánimo.', 34, 28, 18),
      ('tortitas_miel', 'food', 'Torre de Tortitas', '🥞', 'Torre esponjosa con mantequilla y sirope dorado; el festín favorito del claro.', 40, 32, 24),
      ('burger_estrella', 'food', 'Burger Estrella', '🍔', 'Hamburguesa con queso fundido y palillo estelar para grandes aventuras.', 45, 38, 20),
      ('lantern', 'decoration', 'Farolillo Retro', '🏮', 'Ilumina el claro del bosque durante el ciclo nocturno.', 45, 0, 0),
      ('picnic', 'decoration', 'Manta de Picnic', '🧺', 'Rincón acogedor a cuadros para descansar en el claro.', 60, 0, 0),
      ('signpost', 'decoration', 'Cartel de Madera', '🪧', 'Señal clásica del sendero junto al árbol del claro.', 50, 0, 0),
      ('apple_basket', 'decoration', 'Cesta de Manzanas', '🍏', 'Cesta rústica de manzanas frescas que atrae una abejita al claro.', 55, 0, 0),
      ('cheese_table', 'decoration', 'Tabla de Quesos', '🧀', 'Rueda de queso dorado sobre tabla de madera para el rincón gourmet.', 65, 0, 0),
      ('honey_jar', 'decoration', 'Tarro de Miel', '🍯', 'Tarrito de miel tibia con lazo de tela que endulza el claro.', 50, 0, 0)
  `);

  // Salones multijugador: cada grupo tiene un código corto para compartir con amigos.
  // Se copia la collation de users.id para poder hacer JOIN sin errores de "Illegal mix of collations"
  // aunque la tabla users venga de un esquema anterior con otra collation.
  const [userIdCol] = await pool.query<CollationRow[]>(
    `SELECT COLLATION_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'id'`,
  );
  const rawCollation = userIdCol[0]?.COLLATION_NAME ?? "utf8mb4_unicode_ci";
  // Solo se aceptan nombres de collation seguros antes de interpolarlos en el SQL.
  const userCollation = /^[a-z0-9_]+$/i.test(rawCollation) ? rawCollation : "utf8mb4_unicode_ci";

  await pool.query(`
    CREATE TABLE IF NOT EXISTS party_rooms (
      id CHAR(36) NOT NULL,
      code CHAR(6) NOT NULL,
      name VARCHAR(40) NOT NULL,
      host_user_id CHAR(36) NOT NULL,
      max_members TINYINT UNSIGNED NOT NULL DEFAULT 4,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_party_rooms_code (code),
      KEY idx_party_rooms_host (host_user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  // Miembros de cada salón (un mismo usuario puede pertenecer a varios grupos).
  await pool.query(`
    CREATE TABLE IF NOT EXISTS party_members (
      room_id CHAR(36) NOT NULL,
      user_id CHAR(36) NOT NULL,
      joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (room_id, user_id),
      KEY idx_party_members_user (user_id),
      CONSTRAINT fk_party_members_room FOREIGN KEY (room_id) REFERENCES party_rooms (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  // Si las tablas ya existían con otra collation, las unifica con users.id para evitar ER_CANT_AGGREGATE_2COLLATIONS.
  await pool.query(`ALTER TABLE party_members DROP FOREIGN KEY fk_party_members_room`).catch(() => {});
  await pool.query(`ALTER TABLE party_rooms CONVERT TO CHARACTER SET utf8mb4 COLLATE ${userCollation}`);
  await pool.query(`ALTER TABLE party_members CONVERT TO CHARACTER SET utf8mb4 COLLATE ${userCollation}`);
  await pool.query(
    `ALTER TABLE party_members ADD CONSTRAINT fk_party_members_room FOREIGN KEY (room_id) REFERENCES party_rooms (id) ON DELETE CASCADE`,
  ).catch(() => {});

  // Interior decorado de la casa de cada jugador en el Mapa del Poblado (/mapa).
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_houses (
      user_id CHAR(36) NOT NULL,
      furniture_json TEXT NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  const [cols] = await pool.query<ColumnRow[]>(
    `SELECT TABLE_NAME, COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()`,
  );
  const hasColumn = (table: string, column: string): boolean =>
    cols.some((row) => row.TABLE_NAME === table && row.COLUMN_NAME === column);

  if (!hasColumn("users", "tutorial_seen")) {
    await pool.query(`ALTER TABLE users ADD COLUMN tutorial_seen BOOLEAN NOT NULL DEFAULT FALSE`);
  }

  if (!hasColumn("pets", "egg_id")) {
    await pool.query(
      `ALTER TABLE pets ADD COLUMN egg_id ENUM('huevo1', 'huevo2', 'huevo3') NOT NULL DEFAULT 'huevo1' AFTER name`,
    );
    await pool.query(
      `UPDATE pets SET egg_id = CASE egg_type WHEN 'rosa' THEN 'huevo2' WHEN 'azul' THEN 'huevo3' ELSE 'huevo1' END`,
    );
  }

  if (!hasColumn("pets", "xp")) {
    await pool.query(`ALTER TABLE pets ADD COLUMN xp INT UNSIGNED NOT NULL DEFAULT 0 AFTER level`);
  }

  if (!hasColumn("pets", "is_light_on")) {
    await pool.query(
      `ALTER TABLE pets ADD COLUMN is_light_on BOOLEAN NOT NULL DEFAULT TRUE AFTER hygiene`,
    );
  }

  if (!hasColumn("pets", "last_updated_at")) {
    await pool.query(
      `ALTER TABLE pets ADD COLUMN last_updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`,
    );
  }
}
