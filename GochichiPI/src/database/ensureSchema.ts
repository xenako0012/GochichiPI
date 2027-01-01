import type { RowDataPacket } from "mysql2";
import { pool } from "../db.js";

interface ColumnRow extends RowDataPacket {
  TABLE_NAME: string;
  COLUMN_NAME: string;
}

interface CollationRow extends RowDataPacket {
  COLLATION_NAME: string | null;
}

interface IndexRow extends RowDataPacket {
  TABLE_NAME: string;
  INDEX_NAME: string;
}

/**
 * Asegura de forma idempotente que la base de datos tenga todas las tablas y columnas
 * necesarias para RelicPocket tanto en bases nuevas como sobre el esquema previo de Gochichi.
 */
export async function ensureDatabaseSchema(): Promise<void> {
  // 1. Tablas base por si se despliega en una base MySQL vacía desde cero.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id CHAR(36) NOT NULL,
      email VARCHAR(255) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      username VARCHAR(50) NOT NULL,
      avatar_url VARCHAR(255) NULL,
      coins INT NOT NULL DEFAULT 240,
      tutorial_seen BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_users_email (email),
      UNIQUE KEY uq_users_username (username)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  const [userIdCol] = await pool.query<CollationRow[]>(
    `SELECT COLLATION_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'id'`,
  );
  const rawCollation = userIdCol[0]?.COLLATION_NAME ?? "utf8mb4_unicode_ci";
  const userCollation = /^[a-z0-9_]+$/i.test(rawCollation) ? rawCollation : "utf8mb4_unicode_ci";

  await pool.query(`
    CREATE TABLE IF NOT EXISTS pets (
      id CHAR(36) NOT NULL,
      user_id CHAR(36) NOT NULL,
      name VARCHAR(50) NOT NULL,
      egg_id ENUM('huevo1', 'huevo2', 'huevo3') NOT NULL DEFAULT 'huevo1',
      egg_type VARCHAR(20) NOT NULL DEFAULT 'verde',
      stage INT NOT NULL DEFAULT 1,
      level INT NOT NULL DEFAULT 1,
      xp INT UNSIGNED NOT NULL DEFAULT 0,
      hunger INT NOT NULL DEFAULT 82,
      happiness INT NOT NULL DEFAULT 82,
      energy INT NOT NULL DEFAULT 82,
      hygiene INT NOT NULL DEFAULT 82,
      is_light_on BOOLEAN NOT NULL DEFAULT TRUE,
      last_interaction TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      last_updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_pets_user (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  // Amistades reales (V12): solicitud pending → accepted; rechazar o
  // eliminar borra la fila, así se puede volver a pedir más adelante.
  await pool.query(`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  // Eventos cooperativos reales (V12): action_kind dice qué acción validada
  // en servidor suma puntos (cuidar/regar/jugar) y completed_at marca el
  // momento en que la comunidad alcanzó el objetivo.
  await pool.query(`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  await pool.query(`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  // Auditoría de aportaciones: sostiene el tope diario por persona y
  // permite comprobar de dónde salió cada punto del progreso compartido.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS event_contribution_log (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      event_id CHAR(36) NOT NULL,
      user_id CHAR(36) NOT NULL,
      points INT NOT NULL DEFAULT 0,
      action_kind VARCHAR(16) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_event_log_user_day (event_id, user_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  // Notificaciones derivadas de hechos reales (amistad/eventos), nunca
  // avisos estáticos de demostración.
  await pool.query(`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS event_reward_claims (
      event_id CHAR(36) NOT NULL,
      user_id CHAR(36) NOT NULL,
      claimed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (event_id, user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  // 2. Catálogo e inventario del Libro de Bolsillo.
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

  // 3. Salones multijugador y casas del poblado.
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

  await pool.query(`ALTER TABLE party_members DROP FOREIGN KEY fk_party_members_room`).catch(() => {});
  await pool.query(`ALTER TABLE party_rooms CONVERT TO CHARACTER SET utf8mb4 COLLATE ${userCollation}`);
  await pool.query(`ALTER TABLE party_members CONVERT TO CHARACTER SET utf8mb4 COLLATE ${userCollation}`);
  await pool
    .query(
      `ALTER TABLE party_members ADD CONSTRAINT fk_party_members_room FOREIGN KEY (room_id) REFERENCES party_rooms (id) ON DELETE CASCADE`,
    )
    .catch(() => {});

  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_houses (
      user_id CHAR(36) NOT NULL,
      furniture_json TEXT NOT NULL,
      layout_json TEXT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  const [layoutCol] = await pool.query<ColumnRow[]>(`SELECT TABLE_NAME, COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='user_houses' AND COLUMN_NAME='layout_json'`);
  if (!layoutCol[0]) await pool.query(`ALTER TABLE user_houses ADD COLUMN layout_json TEXT NULL`);
  await pool.query(`CREATE TABLE IF NOT EXISTS village_plots (user_id CHAR(36) NOT NULL, slot INT NOT NULL, crop_id VARCHAR(32) NULL, planted_at TIMESTAMP NULL, watered_at TIMESTAMP NULL, PRIMARY KEY(user_id,slot)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}`);
  await pool.query(`CREATE TABLE IF NOT EXISTS village_catches (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, user_id CHAR(36) NOT NULL, fish_label VARCHAR(80) NOT NULL, coins INT NOT NULL DEFAULT 0, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(id), KEY idx_catch_user_day(user_id,created_at)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}`);
  await pool.query(`CREATE TABLE IF NOT EXISTS village_npc_friendship (user_id CHAR(36) NOT NULL, npc_id VARCHAR(32) NOT NULL, points INT NOT NULL DEFAULT 0, last_talk_at TIMESTAMP NULL, PRIMARY KEY(user_id,npc_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}`);
  const [talkCol] = await pool.query<ColumnRow[]>(`SELECT TABLE_NAME, COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='village_npc_friendship' AND COLUMN_NAME='last_talk_at'`);
  if (!talkCol[0]) await pool.query(`ALTER TABLE village_npc_friendship ADD COLUMN last_talk_at TIMESTAMP NULL`);
  // 4. Ajustes de usuario, mejoras/evolución, récords de minijuegos y partidas de Ajedrez Relic.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_settings (
      user_id CHAR(36) NOT NULL,
      theme_dark BOOLEAN NOT NULL DEFAULT FALSE,
      vision_profile ENUM('est', 'deu', 'pro', 'tri') NOT NULL DEFAULT 'est',
      sound_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      reduced_motion BOOLEAN NOT NULL DEFAULT FALSE,
      bio VARCHAR(160) NOT NULL DEFAULT '',
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS pet_upgrades (
      user_id CHAR(36) NOT NULL,
      upgrade_id VARCHAR(48) NOT NULL,
      unlocked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, upgrade_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS minigame_scores (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      user_id CHAR(36) NOT NULL,
      game_id VARCHAR(32) NOT NULL,
      score INT UNSIGNED NOT NULL DEFAULT 0,
      duration_sec INT UNSIGNED NOT NULL DEFAULT 0,
      coins_earned INT UNSIGNED NOT NULL DEFAULT 0,
      xp_earned INT UNSIGNED NOT NULL DEFAULT 0,
      room_code CHAR(6) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_minigame_user_game (user_id, game_id),
      KEY idx_minigame_game_score (game_id, score)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  // Sesiones de partida individual con nonce anti-trampas: inicio, pausas y
  // pistas cobradas quedan registrados en MySQL; el nonce es de un solo uso.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS minigame_sessions (
      id CHAR(36) NOT NULL,
      user_id CHAR(36) NOT NULL,
      game_id VARCHAR(32) NOT NULL,
      nonce_hash CHAR(64) NOT NULL,
      status ENUM('active', 'completed', 'abandoned', 'expired') NOT NULL DEFAULT 'active',
      started_at_ms BIGINT NOT NULL,
      paused_total_ms BIGINT NOT NULL DEFAULT 0,
      pause_started_at_ms BIGINT NULL,
      hints_used INT UNSIGNED NOT NULL DEFAULT 0,
      hint_coins_charged INT UNSIGNED NOT NULL DEFAULT 0,
      expires_at_ms BIGINT NOT NULL,
      completed_at TIMESTAMP NULL,
      final_score INT UNSIGNED NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_minigame_session_user_game (user_id, game_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  // Migración de alias antiguos con marcas ajenas a los identificadores
  // propios actuales. Es idempotente y los datos viejos siguen leyéndose:
  // normalizeMinigameId también acepta los alias al recibir peticiones.
  await pool.query(
    `UPDATE minigame_scores SET game_id = 'caldero_boom' WHERE game_id = 'bowser_boom'`,
  );
  await pool.query(
    `UPDATE minigame_scores SET game_id = 'espora_golf' WHERE game_id = 'bobomb_golf'`,
  );
  await pool.query(
    `UPDATE party_game_sessions SET game_id = 'caldero_boom' WHERE game_id = 'bowser_boom'`,
  ).catch(() => {});
  await pool.query(
    `UPDATE party_game_sessions SET game_id = 'espora_golf' WHERE game_id = 'bobomb_golf'`,
  ).catch(() => {});

  // Eventos de cuidado recompensados: sostienen en MySQL el enfriamiento por
  // acción, los rendimientos decrecientes y el tope diario de XP por cuidados.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS pet_care_events (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      user_id CHAR(36) NOT NULL,
      pet_id CHAR(36) NOT NULL,
      action VARCHAR(16) NOT NULL,
      xp_awarded INT UNSIGNED NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_care_user_day (user_id, created_at),
      KEY idx_care_user_action (user_id, action, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  // Riegos de huerto recompensados: una vez por casa y día, con tope diario,
  // para que regar no sea una fuente infinita de monedas.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS garden_watering_events (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      user_id CHAR(36) NOT NULL,
      house_user_id CHAR(36) NOT NULL,
      coins_awarded INT UNSIGNED NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_garden_user_day (user_id, created_at),
      KEY idx_garden_user_house (user_id, house_user_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  // Sesiones party autoritativas: la sala de espera, el estado compartido y
  // el resultado/recompensas sobreviven a cerrar el navegador.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS party_game_sessions (
      id CHAR(36) NOT NULL,
      room_id CHAR(36) NOT NULL,
      room_code CHAR(6) NOT NULL,
      game_id VARCHAR(32) NOT NULL,
      host_user_id CHAR(36) NOT NULL,
      seed INT UNSIGNED NOT NULL DEFAULT 0,
      status ENUM('waiting', 'countdown', 'playing', 'finished', 'cancelled') NOT NULL DEFAULT 'waiting',
      include_bots BOOLEAN NOT NULL DEFAULT FALSE,
      target_players TINYINT UNSIGNED NOT NULL DEFAULT 2,
      state_json TEXT NULL,
      result_json TEXT NULL,
      starts_at TIMESTAMP NULL,
      ends_at TIMESTAMP NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      finished_at TIMESTAMP NULL,
      PRIMARY KEY (id),
      KEY idx_party_session_room_game (room_code, game_id, status),
      KEY idx_party_session_host (host_user_id),
      CONSTRAINT fk_party_session_room FOREIGN KEY (room_id) REFERENCES party_rooms (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS party_game_players (
      session_id CHAR(36) NOT NULL,
      player_key VARCHAR(80) NOT NULL,
      user_id CHAR(36) NULL,
      username VARCHAR(80) NOT NULL,
      pet_name VARCHAR(80) NOT NULL,
      egg_id ENUM('huevo1', 'huevo2', 'huevo3') NOT NULL DEFAULT 'huevo1',
      is_bot BOOLEAN NOT NULL DEFAULT FALSE,
      is_host BOOLEAN NOT NULL DEFAULT FALSE,
      connected BOOLEAN NOT NULL DEFAULT TRUE,
      ready BOOLEAN NOT NULL DEFAULT FALSE,
      score INT NOT NULL DEFAULT 0,
      combo INT NOT NULL DEFAULT 0,
      status VARCHAR(80) NOT NULL DEFAULT '',
      alive BOOLEAN NOT NULL DEFAULT TRUE,
      finished BOOLEAN NOT NULL DEFAULT FALSE,
      placement TINYINT UNSIGNED NULL,
      coins_awarded INT UNSIGNED NOT NULL DEFAULT 0,
      xp_awarded INT UNSIGNED NOT NULL DEFAULT 0,
      reward_json TEXT NULL,
      joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (session_id, player_key),
      UNIQUE KEY uq_party_player_user (session_id, user_id),
      KEY idx_party_player_user (user_id),
      CONSTRAINT fk_party_player_session FOREIGN KEY (session_id) REFERENCES party_game_sessions (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS chess_matches (
      id CHAR(36) NOT NULL,
      white_user_id CHAR(36) NULL,
      black_user_id CHAR(36) NULL,
      mode ENUM('ai_easy', 'ai_hard', 'multiplayer') NOT NULL DEFAULT 'ai_easy',
      room_code CHAR(6) NULL,
      status ENUM('active', 'paused', 'checkmate', 'stalemate', 'draw', 'resigned', 'abandoned') NOT NULL DEFAULT 'active',
      winner ENUM('white', 'black', 'draw') NULL,
      turn_color ENUM('w', 'b') NOT NULL DEFAULT 'w',
      board_state_json TEXT NOT NULL,
      moves_json TEXT NOT NULL,
      coins_awarded INT UNSIGNED NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_chess_white (white_user_id),
      KEY idx_chess_black (black_user_id),
      KEY idx_chess_room (room_code)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  // Ajedrez Hexagonal para 6 jugadores: salón propio con código de 6
  // caracteres, separado de los salones party de máximo 4 (intactos).
  await pool.query(`
    CREATE TABLE IF NOT EXISTS hex_chess_matches (
      id CHAR(36) NOT NULL,
      code CHAR(6) NOT NULL,
      host_user_id CHAR(36) NOT NULL,
      status ENUM('lobby', 'active', 'finished') NOT NULL DEFAULT 'lobby',
      fill_bots BOOLEAN NOT NULL DEFAULT TRUE,
      turn_seconds INT UNSIGNED NOT NULL DEFAULT 60,
      state_json TEXT NOT NULL,
      moves_json TEXT NOT NULL,
      turn_seat TINYINT UNSIGNED NOT NULL DEFAULT 0,
      turn_deadline TIMESTAMP NULL DEFAULT NULL,
      winner_seat TINYINT UNSIGNED NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_hex_chess_code (code),
      KEY idx_hex_chess_host (host_user_id),
      KEY idx_hex_chess_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS hex_chess_players (
      match_id CHAR(36) NOT NULL,
      seat TINYINT UNSIGNED NOT NULL,
      user_id CHAR(36) NULL,
      display_name VARCHAR(50) NOT NULL,
      is_bot BOOLEAN NOT NULL DEFAULT FALSE,
      alive BOOLEAN NOT NULL DEFAULT TRUE,
      score INT NOT NULL DEFAULT 0,
      coins_awarded INT UNSIGNED NOT NULL DEFAULT 0,
      xp_awarded INT UNSIGNED NOT NULL DEFAULT 0,
      PRIMARY KEY (match_id, seat),
      UNIQUE KEY uq_hex_player_user (match_id, user_id),
      KEY idx_hex_player_user (user_id),
      CONSTRAINT fk_hex_players_match FOREIGN KEY (match_id) REFERENCES hex_chess_matches (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=${userCollation}
  `);

  // 5. Migración idempotente de columnas sobre bases existentes.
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

  // 6. Amigos y eventos reales (V12): columnas e índices sobre bases previas.
  if (!hasColumn("friendships", "updated_at")) {
    await pool.query(
      `ALTER TABLE friendships ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`,
    );
  }
  if (!hasColumn("coop_events", "action_kind")) {
    await pool.query(
      `ALTER TABLE coop_events ADD COLUMN action_kind VARCHAR(16) NOT NULL DEFAULT 'cuidar'`,
    );
  }
  if (!hasColumn("coop_events", "completed_at")) {
    await pool.query(
      `ALTER TABLE coop_events ADD COLUMN completed_at TIMESTAMP NULL DEFAULT NULL`,
    );
  }

  const [indexes] = await pool.query<IndexRow[]>(
    `SELECT TABLE_NAME, INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE()`,
  );
  const hasIndex = (table: string, index: string): boolean =>
    indexes.some((row) => row.TABLE_NAME === table && row.INDEX_NAME === index);

  if (!hasIndex("friendships", "uq_friendship_pair")) {
    // Sin duplicados previos conocidos; si los hubiera, el índice único
    // fallaría y preferimos que el arranque lo diga a seguir con datos mal.
    await pool.query(
      `ALTER TABLE friendships ADD UNIQUE KEY uq_friendship_pair (requester_id, addressee_id)`,
    );
  }
  if (!hasIndex("event_contributions", "uq_event_contribution_user")) {
    await pool.query(
      `ALTER TABLE event_contributions ADD UNIQUE KEY uq_event_contribution_user (event_id, user_id)`,
    );
  }

  // Eventos iniciales reales y jugables: nacen a 0 y solo avanzan con
  // acciones validadas en servidor. Antes se sembraban con progreso
  // inventado (340/520/210) sin forma de moverlo; eso se corrige abajo
  // recalculando el progreso desde las aportaciones reales (0 al principio).
  await pool.query(`
    INSERT IGNORE INTO coop_events (id, title, description, target_goal, current_progress, reward_coins, action_kind, start_date, end_date, is_active) VALUES
      ('11111111-2222-3333-4444-555555555501', 'Festival del Rocío Luminoso', 'Riega los huertos del poblado entre toda la comunidad para encender los farolillos ancestrales del claro. Cada riego recompensado suma 3 puntos.', 90, 0, 180, 'regar', NOW(), '2027-03-01 23:59:59', TRUE),
      ('11111111-2222-3333-4444-555555555502', 'Cosecha de la Gran Bellota Dorada', 'Juega a los minijuegos del claro y suma energía para el festín comunitario. Cada minijuego completado con puntos suma 5 puntos.', 150, 0, 250, 'jugar', NOW(), '2027-03-01 23:59:59', TRUE),
      ('11111111-2222-3333-4444-555555555503', 'Torneo de Guardianes Reliquia', 'Cuida a vuestras mascotas cubriendo sus necesidades reales (comer, jugar, asearse, mimos con sentido). Cada cuidado recompensado suma 2 puntos.', 120, 0, 220, 'cuidar', NOW(), '2027-03-01 23:59:59', TRUE)
  `);

  // Las filas sembradas en versiones anteriores conservan su identidad pero
  // adoptan el objetivo/acción reales de la V12 (nunca hubo endpoints que
  // aportaran, así que no se pierde progreso de nadie).
  await pool.query(`
    UPDATE coop_events SET
      title = CASE id
        WHEN '11111111-2222-3333-4444-555555555501' THEN 'Festival del Rocío Luminoso'
        WHEN '11111111-2222-3333-4444-555555555502' THEN 'Cosecha de la Gran Bellota Dorada'
        WHEN '11111111-2222-3333-4444-555555555503' THEN 'Torneo de Guardianes Reliquia'
        ELSE title END,
      description = CASE id
        WHEN '11111111-2222-3333-4444-555555555501' THEN 'Riega los huertos del poblado entre toda la comunidad para encender los farolillos ancestrales del claro. Cada riego recompensado suma 3 puntos.'
        WHEN '11111111-2222-3333-4444-555555555502' THEN 'Juega a los minijuegos del claro y suma energía para el festín comunitario. Cada minijuego completado con puntos suma 5 puntos.'
        WHEN '11111111-2222-3333-4444-555555555503' THEN 'Cuida a vuestras mascotas cubriendo sus necesidades reales (comer, jugar, asearse, mimos con sentido). Cada cuidado recompensado suma 2 puntos.'
        ELSE description END,
      target_goal = CASE id
        WHEN '11111111-2222-3333-4444-555555555501' THEN 90
        WHEN '11111111-2222-3333-4444-555555555502' THEN 150
        WHEN '11111111-2222-3333-4444-555555555503' THEN 120
        ELSE target_goal END,
      action_kind = CASE id
        WHEN '11111111-2222-3333-4444-555555555501' THEN 'regar'
        WHEN '11111111-2222-3333-4444-555555555502' THEN 'jugar'
        WHEN '11111111-2222-3333-4444-555555555503' THEN 'cuidar'
        ELSE action_kind END,
      end_date = '2027-03-01 23:59:59',
      is_active = TRUE
    WHERE id IN (
      '11111111-2222-3333-4444-555555555501',
      '11111111-2222-3333-4444-555555555502',
      '11111111-2222-3333-4444-555555555503'
    )
  `);

  // El progreso compartido es, por definición, la suma de aportaciones
  // reales registradas. Recalcularlo al arrancar borra cualquier número
  // sembrado de versiones anteriores y mantiene honesta la portada.
  await pool.query(`
    UPDATE coop_events e
    SET e.current_progress = (
      SELECT COALESCE(SUM(ec.points_contributed), 0)
      FROM event_contributions ec
      WHERE ec.event_id = e.id
    )
  `);
  await pool.query(`
    UPDATE coop_events
    SET completed_at = CASE
      WHEN current_progress >= target_goal THEN COALESCE(completed_at, NOW())
      ELSE NULL
    END
  `);
}
