import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { BookPage } from './pages/BookPage';
import { EggSelectionPage } from './pages/EggSelectionPage';
import { IntroTutorialPage } from './pages/IntroTutorialPage';
import { LandingPage } from './pages/LandingPage';
import { ChessPage } from './pages/ChessPage';
import { HexChessPage } from './pages/HexChessPage';
import { MinigameConsolePage } from './pages/MinigameConsolePage';
import { MultiplayerLobbyPage } from './pages/MultiplayerLobbyPage';
import { PetPage } from './pages/PetPage';
import { TamagotchiLoadingPage } from './pages/TamagotchiLoadingPage';
import { VillageMapPage } from './pages/VillageMapPage';

/** Define las rutas disponibles y el contenedor de navegación de la web. */
export function App() {
  return (
    // BrowserRouter permite cambiar de página sin recargar todo el documento.
    <BrowserRouter>
      <Routes>
        {/* Página pública de inicio, acceso y presentación del juego. */}
        <Route path="/" element={<LandingPage />} />
        {/* Selección de huevo inicial que se muestra tras enviar el formulario de registro. */}
        <Route path="/seleccion-huevo" element={<EggSelectionPage />} />
        {/* Mini tutorial animado que se muestra una sola vez al confirmar el primer huevo. */}
        <Route path="/intro" element={<IntroTutorialPage />} />
        {/* Zoom del Tamagotchi y apagado de la LCD antes de entrar a la futura pantalla de mascota. */}
        <Route path="/entrada-tamagotchi" element={<TamagotchiLoadingPage />} />
        {/* Maquetación base de la habitación, variantes y estadísticas de la mascota. */}
        <Route path="/mascota" element={<PetPage />} />
        {/* Libro de Bolsillo abierto: tienda, inventario y grupo de amigos. */}
        <Route path="/libro" element={<BookPage />} />
        {/* Salones multijugador: crear código, unirse a grupos y ver jugadores. */}
        <Route path="/salones" element={<MultiplayerLobbyPage />} />
        {/* Mapa interactivo del poblado: casas de tus amigos de grupo e interior decorable. */}
        <Route path="/mapa" element={<VillageMapPage />} />
        {/* Consola retro dedicada a pantalla completa para cada minijuego con validación MySQL. */}
        <Route path="/minijuegos" element={<Navigate to="/mascota" replace />} />
        <Route path="/minijuegos/ajedrez" element={<ChessPage />} />
        {/* Ajedrez hexagonal multijugador para 6 jugadores, salón propio con código. */}
        <Route path="/minijuegos/ajedrez-hexagonal" element={<HexChessPage />} />
        <Route path="/minijuegos/:gameId" element={<MinigameConsolePage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
