import { createServer } from "node:http";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { pool } from "./db.js";
import { ensureDatabaseSchema } from "./database/ensureSchema.js";
import { initSocketServer } from "./realtime/socketServer.js";
import authRoutes from "./routes/auth.routes.js";
import chessRoutes from "./routes/chess.routes.js";
import hexChessRoutes from "./routes/hexChess.routes.js";
import { resumeHexChessTimers } from "./database/hexChess.js";
import houseRoutes from "./routes/house.routes.js";
import landingRoutes from "./routes/landing.routes.js";
import minigamesRoutes from "./routes/minigames.routes.js";
import petRoutes from "./routes/pet.routes.js";
import pocketRoutes from "./routes/pocket.routes.js";
import roomsRoutes from "./routes/rooms.routes.js";
import villageRoutes from "./routes/village.routes.js";
import socialRoutes from "./routes/social.routes.js";

// Carga variables de entorno (.env) antes de inicializar rutas y base de datos.
dotenv.config();

// Crea la aplicación HTTP de Express que atenderá las peticiones del frontend.
const app = express();
// Permite cambiar el puerto mediante el entorno; 3001 es el valor local predeterminado.
const PORT = Number(process.env.PORT) || 3001;
const CORS_ORIGIN = process.env.CORS_ORIGIN || "http://localhost:5173";

// Durante el desarrollo, permite que el frontend de Vite (puerto 5173) consulte esta API.
app.use(cors({ origin: CORS_ORIGIN }));
// Convierte cuerpos JSON de las peticiones en objetos disponibles desde req.body.
app.use(express.json());

// Comprobación rápida de estado del servidor y conexión MySQL.
app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true, database: "connected" });
  } catch (error) {
    console.error("Error de conexión MySQL en /api/health:", error);
    res.status(503).json({ ok: false, database: "disconnected" });
  }
});

// Agrupa los endpoints de portada, autenticación, mascota, libro y salones multijugador.
app.use("/api", landingRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/pet", petRoutes);
app.use("/api/pocket", pocketRoutes);
app.use("/api/rooms", roomsRoutes);
app.use("/api/house", houseRoutes);
app.use("/api/minigames", minigamesRoutes);
app.use("/api/chess", chessRoutes);
app.use("/api/hex-chess", hexChessRoutes);
app.use("/api/social", socialRoutes);
app.use("/api/village", villageRoutes);

const httpServer = createServer(app);
initSocketServer(httpServer, CORS_ORIGIN);

// Inicializa tablas/columnas necesarias y abre el servidor HTTP + Socket.IO.
ensureDatabaseSchema()
  .then(async () => {
    // Reprograma bots y temporizadores de partidas hexagonales en curso.
    await resumeHexChessTimers().catch((error) => {
      console.error("No se pudieron reprogramar los temporizadores hexagonales:", error);
    });
    httpServer.listen(PORT, () => {
      console.log(`Servidor RelicPocket (HTTP + Socket.IO) escuchando en http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("No se pudo inicializar el esquema de MySQL:", error);
    process.exit(1);
  });
