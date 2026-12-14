import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Busca el elemento raíz declarado en index.html y monta ahí toda la aplicación React.
createRoot(document.getElementById('root')!).render(
  // StrictMode ayuda a detectar patrones problemáticos durante el desarrollo.
  <StrictMode>
    {/* App contiene el enrutador y las páginas principales del sitio. */}
    <App />
  </StrictMode>,
)
