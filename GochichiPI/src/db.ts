import mysql from "mysql2/promise";
import dotenv from "dotenv";

// Carga las variables locales de .env para no escribir credenciales dentro del código.
dotenv.config();

// Pool compartido de conexiones MySQL; permite reutilizar conexiones entre peticiones.
export const pool = mysql.createPool({
  // La configuración usa las variables de entorno y recurre a valores locales de desarrollo.
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3307,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "gochichi",
  // Mantiene conexiones disponibles y limita cuántas pueden abrirse a la vez.
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});
