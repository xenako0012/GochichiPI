import express from "express";
import cors from "cors";
import landingRoutes from "./routes/landing.routes.js";

// Crea la aplicación HTTP de Express que atenderá las peticiones del frontend.
const app = express();
// Permite cambiar el puerto mediante el entorno; 3001 es el valor local predeterminado.
const PORT = Number(process.env.PORT) || 3001;

// Durante el desarrollo, permite que el frontend de Vite (puerto 5173) consulte esta API.
app.use(cors({ origin: "http://localhost:5173" }));
// Convierte cuerpos JSON de las peticiones en objetos disponibles desde req.body.
app.use(express.json());

// Agrupa las rutas de inicio bajo la dirección /api (por ejemplo, /api/landing).
app.use("/api", landingRoutes);

// Abre el servidor para que pueda recibir peticiones.
app.listen(PORT, () => {
  console.log(`Servidor Gochichi escuchando en http://localhost:${PORT}`);
});
