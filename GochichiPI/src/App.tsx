import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { LandingPage } from './pages/LandingPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route
          path="/mascota"
          element={
            <div
              className="min-h-screen flex items-center justify-center font-pixel-title text-xl sm:text-2xl p-6 text-center"
              style={{ backgroundColor: "var(--bg-page)", color: "var(--text-main)" }}
            >
              PANTALLA MI MASCOTA (PRÓXIMO PASO)
            </div>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;