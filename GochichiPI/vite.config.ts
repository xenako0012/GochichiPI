import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// Vite usa esta configuración para servir la web en desarrollo y generar la compilación.
export default defineConfig({
  // React aporta el transformado JSX y la recarga rápida; Tailwind integra sus utilidades CSS.
  plugins: [react(), tailwindcss()],
  // Permite el host del preview de Arena además del acceso local con --host 0.0.0.0.
  server: {
    allowedHosts: ['.e2b.app'],
  },
})
