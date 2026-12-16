import "dotenv/config";
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

// La clave de firma debe venir siempre del entorno; sin ella, el servidor no arranca.
const rawJwtSecret = process.env.JWT_SECRET;
if (!rawJwtSecret) {
  throw new Error("Falta JWT_SECRET en las variables de entorno.");
}
const JWT_SECRET: string = rawJwtSecret;

/** Carga útil almacenada dentro de cada token JWT de sesión. */
export interface AuthTokenPayload {
  userId: string;
  username: string;
}

/** Extiende Request para exponer el usuario autenticado tras pasar el middleware. */
export interface AuthenticatedRequest extends Request {
  auth?: AuthTokenPayload;
}

/** Firma un token JWT válido durante 7 días para un usuario autenticado. */
export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
}

/**
 * Verifica un token JWT y devuelve su carga útil, o null si es inválido o ha caducado.
 * Se reutiliza tanto en las rutas HTTP como en el handshake de Socket.IO.
 */
export function verifyAuthToken(token: string): AuthTokenPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthTokenPayload;
    if (!decoded.userId || !decoded.username) return null;
    return { userId: decoded.userId, username: decoded.username };
  } catch {
    return null;
  }
}

/** Middleware que exige cabecera Authorization: Bearer <token> válida. */
export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ message: "Sesión no iniciada o token ausente." });
    return;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    res.status(401).json({ message: "Token de sesión inválido." });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthTokenPayload;
    if (!decoded.userId || !decoded.username) {
      res.status(401).json({ message: "Token de sesión incompleto." });
      return;
    }

    req.auth = { userId: decoded.userId, username: decoded.username };
    next();
  } catch {
    res.status(401).json({ message: "Tu sesión ha caducado o no es válida." });
  }
}
