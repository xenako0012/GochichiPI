import { PetSprite } from "./PetSprite";
import type { EggId } from "../types/game";
import {
  EVOLUTION_LINES,
  getEvolutionForm,
  PET_UPGRADES,
  xpRequiredForLevel,
  type PetStage,
} from "../utils/evolution";

interface EvolutionDrawerModalProps {
  open: boolean;
  eggId: EggId;
  petName: string;
  stage: PetStage;
  level: number;
  xp: number;
  coins: number;
  unlockedUpgrades: readonly string[];
  busyUpgradeId: string | null;
  onUnlockUpgrade: (upgradeId: string) => void;
  onClose: () => void;
}

export function EvolutionDrawerModal({
  open,
  eggId,
  petName,
  stage,
  level,
  xp,
  coins,
  unlockedUpgrades,
  busyUpgradeId,
  onUnlockUpgrade,
  onClose,
}: EvolutionDrawerModalProps) {
  if (!open) return null;

  const line = EVOLUTION_LINES[eggId] ?? EVOLUTION_LINES.huevo1;
  const currentForm = getEvolutionForm(eggId, stage);
  const hasDew = unlockedUpgrades.includes("amuleto_rocio");
  const hasCrown = unlockedUpgrades.includes("corona_reliquia");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="evolution-modal-title"
    >
      <div className="forest-panel w-full max-w-3xl max-h-[90vh] overflow-y-auto p-4 sm:p-5 flex flex-col gap-4 pointer-events-auto">
        <div className="flex items-start justify-between gap-3 border-b-2 border-[var(--hud-border)] pb-3">
          <div>
            <div className="text-[10px] font-pixel-ui font-bold uppercase tracking-widest text-[var(--hud-accent)]">
              LÍNEA EVOLUTIVA &amp; RELIQUIAS · GUARDADO EN MYSQL
            </div>
            <h2 id="evolution-modal-title" className="font-pixel-title text-sm sm:text-base mt-1">
              EVOLUCIÓN DE {petName.toUpperCase()} ({currentForm.formName.toUpperCase()})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="forest-btn px-3 py-1.5 font-pixel-ui text-xs font-bold"
            aria-label="Cerrar ventana de evolución"
          >
            ✕ CERRAR
          </button>
        </div>

        {/* Resumen actual de nivel y barra de experiencia */}
        <div className="forest-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-xl border-2 border-[var(--hud-border)] bg-[var(--lcd-screen)] flex items-center justify-center p-1.5 shrink-0">
              <PetSprite
                eggId={eggId}
                stage={stage}
                mood="happy"
                className="w-11 h-11"
                label={`${petName} en forma ${currentForm.formName}`}
              />
            </div>
            <div>
              <div className="font-pixel-ui text-xs font-bold">
                NV. {String(level).padStart(2, "0")} · {currentForm.title.toUpperCase()}
              </div>
              <p className="text-xs opacity-85 mt-0.5">{currentForm.summary}</p>
            </div>
          </div>

          <div className="sm:w-56 shrink-0">
            <div className="flex items-center justify-between text-[11px] font-pixel-ui font-bold mb-1">
              <span>EXPERIENCIA</span>
              <span>{xp} / {xpRequiredForLevel(level)} XP</span>
            </div>
            <div className="w-full h-3 rounded-full border-2 border-[var(--hud-border)] bg-black/10 overflow-hidden">
              <div
                className="h-full bg-[var(--hud-accent)] transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(4, (xp / xpRequiredForLevel(level)) * 100))}%` }}
              />
            </div>
            <div className="text-[10px] opacity-75 mt-1 text-right">
              Monedero actual: <strong>🪙 {coins}</strong>
            </div>
          </div>
        </div>

        {/* Árbol visual de las 4 etapas con vista previa */}
        <div>
          <div className="font-pixel-ui text-xs font-bold uppercase tracking-wider mb-2">
            ÁRBOL DE FORMAS (VISTA PREVIA)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {line.map((form) => {
              const effectiveMinLevel =
                form.stage === 2 && hasDew
                  ? 2
                  : form.stage === 3 && hasCrown
                    ? 5
                    : form.stage === 4 && hasCrown
                      ? 9
                      : form.minLevel;
              const isCurrent = form.stage === stage;
              const isUnlocked = form.stage <= stage;
              const isNextPreview = form.stage === stage + 1;

              return (
                <div
                  key={form.stage}
                  className={`rounded-xl border-2 p-3 flex flex-col gap-2 transition-all ${
                    isCurrent
                      ? "border-[var(--hud-accent)] bg-[var(--hud-accent-soft)] shadow-[3px_3px_0_var(--hud-border)]"
                      : "border-[var(--hud-border)] bg-[var(--hud-surface)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-pixel-ui text-[10px] font-bold px-2 py-0.5 rounded border border-[var(--hud-border)] bg-black/5">
                      ETAPA {form.stage}/4 · NV.{effectiveMinLevel}+
                    </span>
                    <span className="font-pixel-ui text-[10px] font-bold text-[var(--hud-accent)]">
                      {isCurrent
                        ? "★ FORMA ACTUAL"
                        : isUnlocked
                          ? "✓ SUPERADA"
                          : isNextPreview
                            ? form.stage === 4 ? "★ FORMA SUPREMA" : "👁 PRÓXIMA FORMA"
                            : "🔒 RELIQUIA"}
                    </span>
                  </div>

                  <div className="h-20 rounded-lg border-2 border-[var(--hud-border)] bg-[var(--lcd-screen)] flex items-center justify-center">
                    <PetSprite
                      eggId={eggId}
                      stage={form.stage}
                      mood={isCurrent ? "happy" : "idle"}
                      className={`w-14 h-14 transition-opacity ${isUnlocked || isNextPreview ? "opacity-100" : "opacity-65"}`}
                      label={`Vista previa de ${form.formName}`}
                    />
                  </div>

                  <div>
                    <div className="font-pixel-ui text-xs font-bold">{form.formName}</div>
                    <p className="text-[11px] opacity-85 leading-snug mt-0.5">{form.visualChange}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Mejoras permanentes de crianza y evolución */}
        <div>
          <div className="font-pixel-ui text-xs font-bold uppercase tracking-wider mb-2">
            MEJORAS Y RELIQUIAS DE CRIANZA
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {PET_UPGRADES.map((upg) => {
              const owned = unlockedUpgrades.includes(upg.id);
              const canAfford = coins >= upg.price;
              const isBusy = busyUpgradeId === upg.id;

              return (
                <div
                  key={upg.id}
                  className="forest-card p-3 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-pixel-ui text-[9px] font-bold px-1.5 py-0.5 rounded bg-[var(--hud-accent)] text-white">
                        {upg.badge}
                      </span>
                      <span className="font-pixel-ui text-xs font-bold">🪙 {upg.price}</span>
                    </div>
                    <div className="font-bold text-xs mt-1.5">{upg.name}</div>
                    <p className="text-[11px] opacity-80 leading-snug mt-1">{upg.description}</p>
                  </div>

                  <button
                    type="button"
                    disabled={owned || !canAfford || isBusy}
                    onClick={() => onUnlockUpgrade(upg.id)}
                    className={`forest-btn w-full py-2 px-2.5 font-pixel-ui text-[10px] font-bold ${
                      owned ? "opacity-75 cursor-default" : canAfford ? "forest-btn-primary" : "opacity-55"
                    }`}
                  >
                    {owned
                      ? "✓ MEJORA ACTIVA"
                      : isBusy
                        ? "DESBLOQUEANDO..."
                        : canAfford
                          ? `DESBLOQUEAR (${upg.price} 🪙)`
                          : `FALTAN ${upg.price - coins} 🪙`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

interface EvolutionCelebrationModalProps {
  celebration: { fromStage: PetStage; toStage: PetStage } | null;
  eggId: EggId;
  petName: string;
  level: number;
  onClose: () => void;
}

export function EvolutionCelebrationModal({
  celebration,
  eggId,
  petName,
  level,
  onClose,
}: EvolutionCelebrationModalProps) {
  if (!celebration) return null;

  const prevForm = getEvolutionForm(eggId, celebration.fromStage);
  const nextForm = getEvolutionForm(eggId, celebration.toStage);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="evo-celebration-title"
    >
      <div className="forest-panel w-full max-w-lg p-5 text-center flex flex-col items-center gap-4 pointer-events-auto border-4 border-[#f4b942]">
        <div className="px-3 py-1 rounded-full bg-[#f4b942] text-[#18181b] font-pixel-ui text-[11px] font-bold tracking-wider">
          ✨ ¡TRANSFORMACIÓN RELIQUIA · NIVEL {level}! ✨
        </div>

        <h2 id="evo-celebration-title" className="font-pixel-title text-base sm:text-lg leading-snug">
          ¡{petName.toUpperCase()} HA EVOLUCIONADO A {nextForm.formName.toUpperCase()}!
        </h2>

        <div className="w-full rounded-2xl border-2 border-[var(--hud-border)] bg-[var(--lcd-screen)] p-4 flex items-center justify-center gap-4 sm:gap-6">
          <div className="flex flex-col items-center gap-1 opacity-70">
            <PetSprite
              eggId={eggId}
              stage={celebration.fromStage}
              mood="idle"
              className="w-14 h-14"
              label={`Forma anterior ${prevForm.formName}`}
            />
            <span className="font-pixel-ui text-[10px] font-bold">{prevForm.formName}</span>
          </div>

          <div className="font-pixel-title text-lg text-[#d97706]" aria-hidden="true">
            ➜
          </div>

          <div className="flex flex-col items-center gap-1 animate-bob">
            <div className="p-2 rounded-xl border-2 border-[#f4b942] bg-white/45 shadow-md">
              <PetSprite
                eggId={eggId}
                stage={celebration.toStage}
                mood="happy"
                className="w-20 h-20"
                label={`Nueva forma evolucionada ${nextForm.formName}`}
              />
            </div>
            <span className="font-pixel-ui text-xs font-bold text-[#0f5132]">
              ★ {nextForm.formName}
            </span>
          </div>
        </div>

        <div className="forest-card w-full p-3 text-left">
          <div className="font-pixel-ui text-[11px] font-bold text-[var(--hud-accent)]">
            {nextForm.title.toUpperCase()}
          </div>
          <p className="text-xs mt-1 leading-relaxed">{nextForm.summary}</p>
          <p className="text-[11px] opacity-80 mt-1">
            <strong>Cambio visual:</strong> {nextForm.visualChange}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="forest-btn forest-btn-primary w-full py-2.5 font-pixel-ui text-xs font-bold"
        >
          ¡CONTINUAR AVENTURA CON {nextForm.formName.toUpperCase()}!
        </button>
      </div>
    </div>
  );
}
