import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import "dotenv/config";
import { pool } from "../src/db.js";
import {
  COOP_DAILY_POINT_CAP,
  COOP_POINTS,
  describeCoopContributions,
} from "../src/database/coopEvents.js";

/**
 * Fase V12: amigos y eventos cooperativos reales.
 * Integración contra la API y MariaDB/MySQL reales (backend en marcha):
 * solicitudes enviar/aceptar/rechazar, privacidad sin correo, visita al
 * claro solo para amigos, contribución por cuidar/regar/jugar y
 * reclamación de recompensa una sola vez.
 */
const API_BASE = `http://localhost:${process.env.PORT || 3001}/api`;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

after(async () => {
  await pool.end();
});

test("Eventos (unidad): puntos por acción y tope diario anti-grindeo", () => {
  assert.equal(COOP_POINTS.cuidar, 2);
  assert.equal(COOP_POINTS.regar, 3);
  assert.equal(COOP_POINTS.jugar, 5);
  assert.ok(COOP_DAILY_POINT_CAP >= COOP_POINTS.jugar);
  assert.equal(describeCoopContributions([]), "");
  assert.match(
    describeCoopContributions([
      {
        eventId: "e1",
        title: "Festival",
        points: 3,
        progress: 90,
        target: 90,
        completedNow: true,
      },
    ]),
    /\+3 al evento «Festival» \(90\/90\) ¡completado!/,
  );
});

interface TestUser {
  userId: string;
  username: string;
  email: string;
  headers: Record<string, string>;
}

async function registerUser(tag: string, eggId: string, petName: string): Promise<TestUser> {
  const suffix = `${Date.now().toString(36)}${tag}`;
  const username = `TestAmigos_${suffix}`;
  const email = `testamigos_${suffix}@relicpocket.local`;
  const reg = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, email, password: "ClaveSegura123" }),
  });
  assert.equal(reg.status, 201);
  const data = (await reg.json()) as { token: string; user: { id: string } };
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${data.token}`,
  };
  const select = await fetch(`${API_BASE}/pet/select`, {
    method: "POST",
    headers,
    body: JSON.stringify({ eggId, petName }),
  });
  assert.equal(select.status, 201);
  return { userId: data.user.id, username, email, headers };
}

async function cleanupUsers(users: TestUser[]): Promise<void> {
  for (const user of users) {
    await pool.query(`DELETE FROM notifications WHERE user_id = ? OR related_user_id = ?`, [
      user.userId,
      user.userId,
    ]);
    await pool.query(
      `DELETE FROM friendships WHERE requester_id = ? OR addressee_id = ?`,
      [user.userId, user.userId],
    );
    await pool.query(`DELETE FROM event_contribution_log WHERE user_id = ?`, [user.userId]);
    await pool.query(`DELETE FROM event_contributions WHERE user_id = ?`, [user.userId]);
    await pool.query(`DELETE FROM event_reward_claims WHERE user_id = ?`, [user.userId]);
    await pool.query(`DELETE FROM garden_watering_events WHERE user_id = ?`, [user.userId]);
    await pool.query(`DELETE FROM pet_care_events WHERE user_id = ?`, [user.userId]);
    await pool.query(`DELETE FROM minigame_sessions WHERE user_id = ?`, [user.userId]);
    await pool.query(`DELETE FROM minigame_scores WHERE user_id = ?`, [user.userId]);
    await pool.query(`DELETE FROM user_settings WHERE user_id = ?`, [user.userId]);
    await pool.query(`DELETE FROM pocket_inventory WHERE user_id = ?`, [user.userId]);
    await pool.query(`DELETE FROM user_houses WHERE user_id = ?`, [user.userId]);
    await pool.query(`DELETE FROM pets WHERE user_id = ?`, [user.userId]);
    await pool.query(`DELETE FROM users WHERE id = ?`, [user.userId]);
  }
  // El progreso compartido vuelve a ser la suma de aportaciones que quedan.
  await pool.query(`
    UPDATE coop_events e
    SET e.current_progress = (
      SELECT COALESCE(SUM(ec.points_contributed), 0)
      FROM event_contributions ec WHERE ec.event_id = e.id
    ),
    e.completed_at = CASE
      WHEN e.current_progress >= e.target_goal THEN e.completed_at
      ELSE NULL
    END
  `);
}

test("Integración: solicitud enviar/aceptar/rechazar, privacidad y visita al claro", async () => {
  const ana = await registerUser("ana", "huevo1", "Broti");
  const bruno = await registerUser("bruno", "huevo3", "Nebula");
  const carla = await registerUser("carla", "huevo2", "Chispa");
  try {
    // Buscar por nombre: aparece su mascota real y jamás su correo.
    const search = await fetch(
      `${API_BASE}/social/search?q=${encodeURIComponent(bruno.username.slice(0, 14))}`,
      { headers: ana.headers },
    );
    assert.equal(search.status, 200);
    const searchText = await search.text();
    assert.ok(!searchText.includes(bruno.email), "la búsqueda no expone el correo");
    assert.ok(!searchText.includes("@relicpocket.local"), "sin correos en la respuesta");
    const searchData = JSON.parse(searchText) as {
      players: Array<{
        userId: string;
        relation: string;
        pet: { name: string; formName: string } | null;
      }>;
    };
    const found = searchData.players.find((p) => p.userId === bruno.userId);
    assert.ok(found, "Bruno aparece en la búsqueda");
    assert.equal(found.relation, "none");
    assert.equal(found.pet?.name, "Nebula");
    assert.equal(found.pet?.formName, "Astrolín");

    // No puedes pedirte amistad a ti ni duplicar la solicitud.
    const selfRequest = await fetch(`${API_BASE}/social/friends/request`, {
      method: "POST",
      headers: ana.headers,
      body: JSON.stringify({ userId: ana.userId }),
    });
    assert.equal(selfRequest.status, 400);

    const request = await fetch(`${API_BASE}/social/friends/request`, {
      method: "POST",
      headers: ana.headers,
      body: JSON.stringify({ userId: bruno.userId }),
    });
    assert.equal(request.status, 201);
    const { friendshipId } = (await request.json()) as { friendshipId: string };

    const duplicate = await fetch(`${API_BASE}/social/friends/request`, {
      method: "POST",
      headers: ana.headers,
      body: JSON.stringify({ userId: bruno.userId }),
    });
    assert.equal(duplicate.status, 409);

    const reverse = await fetch(`${API_BASE}/social/friends/request`, {
      method: "POST",
      headers: bruno.headers,
      body: JSON.stringify({ userId: ana.userId }),
    });
    assert.equal(reverse.status, 409);

    // Bruno la ve como recibida y con notificación real; Carla no puede aceptarla.
    const brunoFriends = await fetch(`${API_BASE}/social/friends`, {
      headers: bruno.headers,
    });
    const brunoData = (await brunoFriends.json()) as {
      incomingRequests: Array<{ friendshipId: string; username: string }>;
    };
    assert.equal(brunoData.incomingRequests.length, 1);
    assert.equal(brunoData.incomingRequests[0].username, ana.username);

    const brunoNotifs = await fetch(`${API_BASE}/social/notifications`, {
      headers: bruno.headers,
    });
    const brunoNotifsData = (await brunoNotifs.json()) as {
      notifications: Array<{ type: string }>;
      unreadCount: number;
    };
    assert.equal(brunoNotifsData.unreadCount, 1);
    assert.equal(brunoNotifsData.notifications[0].type, "friend_request");

    const carlaAccept = await fetch(
      `${API_BASE}/social/friends/${friendshipId}/accept`,
      { method: "POST", headers: carla.headers, body: JSON.stringify({}) },
    );
    assert.equal(carlaAccept.status, 404);

    // Sin ser amigos aún, el claro es privado.
    const earlyVisit = await fetch(`${API_BASE}/social/friends/${bruno.userId}/claro`, {
      headers: ana.headers,
    });
    assert.equal(earlyVisit.status, 403);

    const accept = await fetch(`${API_BASE}/social/friends/${friendshipId}/accept`, {
      method: "POST",
      headers: bruno.headers,
      body: JSON.stringify({}),
    });
    assert.equal(accept.status, 200);

    // Ana recibe la notificación de aceptación y ve a Bruno con su mascota.
    const anaNotifs = await fetch(`${API_BASE}/social/notifications`, {
      headers: ana.headers,
    });
    const anaNotifsData = (await anaNotifs.json()) as {
      notifications: Array<{ type: string }>;
      unreadCount: number;
    };
    assert.equal(anaNotifsData.notifications[0].type, "friend_accepted");

    const anaFriends = await fetch(`${API_BASE}/social/friends`, { headers: ana.headers });
    const anaFriendsText = await anaFriends.text();
    assert.ok(!anaFriendsText.includes(bruno.email), "la lista de amigos no expone correos");
    const anaFriendsData = JSON.parse(anaFriendsText) as {
      friends: Array<{ username: string; pet: { formName: string; level: number } | null }>;
    };
    assert.equal(anaFriendsData.friends.length, 1);
    assert.equal(anaFriendsData.friends[0].pet?.formName, "Astrolín");

    // Visita de solo lectura al claro del amigo.
    const visit = await fetch(`${API_BASE}/social/friends/${bruno.userId}/claro`, {
      headers: ana.headers,
    });
    assert.equal(visit.status, 200);
    const visitData = (await visit.json()) as {
      pet: { name: string };
      decorations: unknown[];
    };
    assert.equal(visitData.pet.name, "Nebula");
    assert.ok(Array.isArray(visitData.decorations));

    // Marcar avisos como leídos deja el contador a cero.
    await fetch(`${API_BASE}/social/notifications/read`, {
      method: "POST",
      headers: ana.headers,
      body: JSON.stringify({}),
    });
    const anaNotifsAfter = await fetch(`${API_BASE}/social/notifications`, {
      headers: ana.headers,
    });
    assert.equal(
      ((await anaNotifsAfter.json()) as { unreadCount: number }).unreadCount,
      0,
    );

    // Eliminar amigo y volver a pedir: el rechazo no bloquea para siempre.
    const remove = await fetch(`${API_BASE}/social/friends/${bruno.userId}`, {
      method: "DELETE",
      headers: ana.headers,
    });
    assert.equal(remove.status, 200);

    const again = await fetch(`${API_BASE}/social/friends/request`, {
      method: "POST",
      headers: ana.headers,
      body: JSON.stringify({ userId: bruno.userId }),
    });
    assert.equal(again.status, 201);
    const { friendshipId: secondId } = (await again.json()) as { friendshipId: string };

    const reject = await fetch(`${API_BASE}/social/friends/${secondId}/reject`, {
      method: "POST",
      headers: bruno.headers,
      body: JSON.stringify({}),
    });
    assert.equal(reject.status, 200);

    const anaFriendsAfter = await fetch(`${API_BASE}/social/friends`, {
      headers: ana.headers,
    });
    const afterData = (await anaFriendsAfter.json()) as {
      friends: unknown[];
      outgoingRequests: unknown[];
    };
    assert.equal(afterData.friends.length, 0);
    assert.equal(afterData.outgoingRequests.length, 0);
  } finally {
    await cleanupUsers([ana, bruno, carla]);
  }
});

test("Integración: contribución a eventos (cuidar/regar/jugar) y reclamación única", async () => {
  const ana = await registerUser("eva", "huevo1", "Broti");
  const bruno = await registerUser("fede", "huevo2", "Chispa");
  const eventIds = [randomUUID(), randomUUID(), randomUUID()];
  try {
    // Eventos de prueba con objetivos alcanzables en el test; se borran al
    // final. Los eventos reales del poblado no se tocan.
    await pool.query(
      `INSERT INTO coop_events
         (id, title, description, target_goal, current_progress, reward_coins,
          action_kind, start_date, end_date, is_active)
       VALUES
         (?, 'Evento test cuidar', 'Cuidar en el test.', 2, 0, 37, 'cuidar', NOW(), NOW() + INTERVAL 2 DAY, TRUE),
         (?, 'Evento test regar', 'Regar en el test.', 3, 0, 41, 'regar', NOW(), NOW() + INTERVAL 2 DAY, TRUE),
         (?, 'Evento test jugar', 'Jugar en el test.', 5, 0, 43, 'jugar', NOW(), NOW() + INTERVAL 2 DAY, TRUE)`,
      eventIds,
    );

    // CUIDAR: alimentar cubriendo una necesidad real suma 2 y completa.
    const care = await fetch(`${API_BASE}/pet/care`, {
      method: "POST",
      headers: ana.headers,
      body: JSON.stringify({ action: "feed" }),
    });
    assert.equal(care.status, 200);
    const careData = (await care.json()) as {
      coopContributions: Array<{ eventId: string; points: number; completedNow: boolean }>;
    };
    const cuidar = careData.coopContributions.find((c) => c.eventId === eventIds[0]);
    assert.ok(cuidar, "el cuidado recompensado aporta al evento cuidar");
    assert.equal(cuidar.points, 2);
    assert.equal(cuidar.completedNow, true);

    // REGAR: Bruno riega el huerto de Ana y completa el evento regar.
    const water = await fetch(`${API_BASE}/house/${ana.userId}/water`, {
      method: "POST",
      headers: bruno.headers,
      body: JSON.stringify({}),
    });
    assert.equal(water.status, 200);
    const waterData = (await water.json()) as {
      coopContributions: Array<{ eventId: string; points: number; completedNow: boolean }>;
    };
    const regar = waterData.coopContributions.find((c) => c.eventId === eventIds[1]);
    assert.ok(regar, "el riego recompensado aporta al evento regar");
    assert.equal(regar.points, 3);
    assert.equal(regar.completedNow, true);

    // JUGAR: minijuego completado con puntos y nonce válido suma 5.
    const start = await fetch(`${API_BASE}/minigames/start`, {
      method: "POST",
      headers: ana.headers,
      body: JSON.stringify({ gameId: "rhythm" }),
    });
    assert.equal(start.status, 201);
    const session = (await start.json()) as { sessionId: string; nonce: string };
    await sleep(3200);
    const complete = await fetch(`${API_BASE}/minigames/complete`, {
      method: "POST",
      headers: ana.headers,
      body: JSON.stringify({
        gameId: "rhythm",
        score: 300,
        durationSec: 3,
        sessionId: session.sessionId,
        nonce: session.nonce,
      }),
    });
    assert.equal(complete.status, 200);

    // Progreso compartido visible y aportaciones por persona.
    const eventsRes = await fetch(`${API_BASE}/social/events`, { headers: ana.headers });
    const eventsData = (await eventsRes.json()) as {
      events: Array<{
        id: string;
        progress: number;
        target: number;
        completed: boolean;
        myPoints: number;
        canClaim: boolean;
      }>;
    };
    for (const [index, expectedMine] of [
      [0, 2],
      [1, 0],
      [2, 5],
    ] as const) {
      const event = eventsData.events.find((e) => e.id === eventIds[index]);
      assert.ok(event, `evento test ${index} visible`);
      assert.equal(event.completed, true);
      assert.equal(event.progress, event.target);
      assert.equal(event.myPoints, expectedMine);
    }

    // Quien no aportó no puede reclamar; quien aportó, una sola vez.
    const brunoClaimCuidar = await fetch(
      `${API_BASE}/social/events/${eventIds[0]}/claim`,
      { method: "POST", headers: bruno.headers, body: JSON.stringify({}) },
    );
    assert.equal(brunoClaimCuidar.status, 403);

    const pocketBefore = await fetch(`${API_BASE}/pocket`, { headers: ana.headers });
    const coinsBefore = ((await pocketBefore.json()) as { coins: number }).coins;

    const claim = await fetch(`${API_BASE}/social/events/${eventIds[0]}/claim`, {
      method: "POST",
      headers: ana.headers,
      body: JSON.stringify({}),
    });
    assert.equal(claim.status, 200);
    const claimData = (await claim.json()) as { rewardCoins: number; coins: number };
    assert.equal(claimData.rewardCoins, 37);
    assert.equal(claimData.coins, coinsBefore + 37);

    const claimAgain = await fetch(`${API_BASE}/social/events/${eventIds[0]}/claim`, {
      method: "POST",
      headers: ana.headers,
      body: JSON.stringify({}),
    });
    assert.equal(claimAgain.status, 409);

    const pocketAfter = await fetch(`${API_BASE}/pocket`, { headers: ana.headers });
    assert.equal(
      ((await pocketAfter.json()) as { coins: number }).coins,
      coinsBefore + 37,
      "la segunda reclamación no paga otra vez",
    );

    // Bruno reclama el evento que completó regando.
    const brunoClaim = await fetch(`${API_BASE}/social/events/${eventIds[1]}/claim`, {
      method: "POST",
      headers: bruno.headers,
      body: JSON.stringify({}),
    });
    assert.equal(brunoClaim.status, 200);
    assert.equal(((await brunoClaim.json()) as { rewardCoins: number }).rewardCoins, 41);

    // Notificaciones reales de evento completado para quien aportó.
    const anaNotifs = await fetch(`${API_BASE}/social/notifications`, {
      headers: ana.headers,
    });
    const anaNotifsData = (await anaNotifs.json()) as {
      notifications: Array<{ type: string; eventId: string | null }>;
    };
    assert.ok(
      anaNotifsData.notifications.some(
        (n) => n.type === "event_completed" && n.eventId === eventIds[0],
      ),
      "Ana recibe el aviso del evento cuidar completado",
    );
    assert.ok(
      anaNotifsData.notifications.some(
        (n) => n.type === "event_completed" && n.eventId === eventIds[2],
      ),
      "Ana recibe el aviso del evento jugar completado",
    );
  } finally {
    await pool.query(`DELETE FROM notifications WHERE event_id IN (?, ?, ?)`, eventIds);
    await pool.query(`DELETE FROM event_reward_claims WHERE event_id IN (?, ?, ?)`, eventIds);
    await pool.query(`DELETE FROM event_contribution_log WHERE event_id IN (?, ?, ?)`, eventIds);
    await pool.query(`DELETE FROM event_contributions WHERE event_id IN (?, ?, ?)`, eventIds);
    await pool.query(`DELETE FROM coop_events WHERE id IN (?, ?, ?)`, eventIds);
    await cleanupUsers([ana, bruno]);
  }
});
