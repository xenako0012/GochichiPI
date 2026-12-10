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
            <div className="min-h-screen bg-lcd-pale text-lcd-dark flex items-center justify-center font-pixel text-3xl">
              PANTALLA MI MASCOTA (PRÓXIMO PASO)
            </div>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;