import express from "express";
import cors from "cors";
import landingRoutes from "./routes/landing.routes.js";

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());

app.use("/api", landingRoutes);

app.listen(PORT, () => {
  console.log(`Servidor Gochichi escuchando en http://localhost:${PORT}`);
});