/**
 * Fondo pixel-art a pantalla completa del claro del bosque (estética retro 16-bit).
 * Se adapta al estado de descanso (noche estrellada con farol cálido) y al claro diurno.
 */
export function ForestHabitat({ isSleeping }: { isSleeping: boolean }) {
  return (
    <div
      className={`forest-habitat${isSleeping ? " is-sleeping" : ""}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 320 180"
        preserveAspectRatio="xMidYMid slice"
        className="forest-habitat__svg"
        shapeRendering="crispEdges"
      >
        {/* Fondo profundo del bosque */}
        <rect x="0" y="0" width="320" height="72" fill={isSleeping ? "#181B2E" : "#2D2F4A"} />

        {/* Troncos lejanos en silueta */}
        {[8, 24, 42, 66, 88, 114, 138, 166, 194, 218, 244, 270, 294, 310].map((x, idx) => (
          <rect
            key={`bg-trunk-${x}`}
            x={x}
            y="0"
            width={idx % 3 === 0 ? 5 : 3}
            height="68"
            fill={isSleeping ? "#21263F" : "#393C5C"}
          />
        ))}

        {/* Copas superiores y arbustos del horizonte */}
        <rect x="0" y="0" width="320" height="14" fill={isSleeping ? "#233C34" : "#3E6B47"} />
        <rect x="0" y="14" width="320" height="8" fill={isSleeping ? "#1C312B" : "#34593C"} />
        {[0, 22, 46, 70, 96, 122, 148, 174, 200, 226, 252, 278, 302].map((x, idx) => (
          <g key={`bush-${x}`}>
            <rect
              x={x}
              y={idx % 2 === 0 ? 50 : 53}
              width="26"
              height="18"
              fill={isSleeping ? "#254738" : "#447849"}
            />
            <rect
              x={x + 3}
              y={idx % 2 === 0 ? 47 : 50}
              width="18"
              height="5"
              fill={isSleeping ? "#2E5743" : "#569156"}
            />
          </g>
        ))}

        {/* Pradera base y claro iluminado por el sol en anillos concéntricos */}
        <rect x="0" y="64" width="320" height="116" fill={isSleeping ? "#244734" : "#428E4C"} />
        <ellipse cx="160" cy="116" rx="124" ry="50" fill={isSleeping ? "#2D593E" : "#55A657"} />
        <ellipse cx="160" cy="116" rx="92" ry="37" fill={isSleeping ? "#366B49" : "#6BBE63"} />
        <ellipse cx="160" cy="116" rx="58" ry="23" fill={isSleeping ? "#3F7A53" : "#7FD16C"} />

        {/* Troncos principales izquierdo y derecho */}
        <rect x="64" y="0" width="12" height="78" fill="#6D452B" />
        <rect x="64" y="0" width="3" height="78" fill="#8A5A3B" />
        <rect x="73" y="0" width="3" height="78" fill="#4D2E1B" />
        <rect x="69" y="28" width="2" height="5" fill="#3B2112" />

        <rect x="256" y="0" width="10" height="74" fill="#6D452B" />
        <rect x="256" y="0" width="3" height="74" fill="#8A5A3B" />
        <rect x="264" y="0" width="2" height="74" fill="#4D2E1B" />

        {/* Tronco caído con musgo abajo a la izquierda */}
        <rect x="10" y="128" width="34" height="8" fill="#6D452B" />
        <rect x="12" y="126" width="28" height="3" fill="#4F8A4E" />
        <rect x="10" y="135" width="34" height="2" fill="#472A18" />

        {/* Tocón / piedra derecha */}
        <rect x="254" y="88" width="12" height="6" fill="#6D452B" />
        <rect x="255" y="87" width="10" height="2" fill="#8E5F40" />

        {/* Arbustos en primer plano */}
        <rect x="0" y="96" width="28" height="22" fill={isSleeping ? "#214031" : "#3B7042"} />
        <rect x="4" y="90" width="18" height="8" fill={isSleeping ? "#2B523F" : "#4E8F52"} />
        <rect x="268" y="144" width="52" height="36" fill={isSleeping ? "#1D382B" : "#34633B"} />
        <rect x="276" y="138" width="36" height="10" fill={isSleeping ? "#274A39" : "#48854C"} />
        <rect x="0" y="152" width="44" height="28" fill={isSleeping ? "#1D382B" : "#34633B"} />

        {/* Setas pixeladas */}
        {[
          { x: 54, y: 92 },
          { x: 61, y: 94 },
          { x: 228, y: 80 },
          { x: 235, y: 82 },
        ].map((m) => (
          <g key={`mush-${m.x}-${m.y}`}>
            <rect x={m.x + 1} y={m.y + 2} width="2" height="3" fill="#F5ECD8" />
            <rect x={m.x} y={m.y} width="4" height="2" fill="#C8401E" />
            <rect x={m.x + 1} y={m.y} width="1" height="1" fill="#FFFBF2" />
          </g>
        ))}

        {/* Briznas de hierba y florecillas por el claro */}
        {[
          [94, 102],
          [118, 92],
          [134, 126],
          [184, 94],
          [208, 108],
          [224, 126],
          [106, 134],
          [148, 138],
        ].map(([gx, gy]) => (
          <g key={`grass-${gx}-${gy}`}>
            <rect x={gx} y={gy} width="1" height="3" fill={isSleeping ? "#4C8C62" : "#9BE37D"} />
            <rect x={gx + 2} y={gy + 1} width="1" height="2" fill={isSleeping ? "#4C8C62" : "#9BE37D"} />
          </g>
        ))}

        {/* Florecillas rosadas y amarillas */}
        <rect x="192" y="142" width="6" height="4" fill="#E86694" />
        <rect x="194" y="143" width="2" height="2" fill="#F2C14E" />
        <rect x="128" y="106" width="2" height="2" fill="#F2C14E" />
        <rect x="136" y="108" width="2" height="2" fill="#E86694" />

        {/* Farolillo retro en el claro izquierdo */}
        <rect x="97" y="104" width="2" height="16" fill="#5E3A22" />
        <rect x="97" y="103" width="8" height="2" fill="#5E3A22" />
        <rect x="103" y="105" width="4" height="5" fill="#2A1C15" />
        <rect x="104" y="106" width="2" height="3" fill="#FFE07D" />
        {isSleeping && (
          <circle cx="105" cy="108" r="10" fill="#FFE07D" opacity="0.18" />
        )}

        {/* Luciernagas / chispas */}
        <rect x="114" y="104" width="2" height="2" fill="#FF85B3" opacity="0.85" />
        <rect x="122" y="102" width="2" height="2" fill="#FFE07D" opacity="0.85" />
        <rect x="130" y="105" width="2" height="2" fill="#FF85B3" opacity="0.75" />
        <rect x="116" y="138" width="2" height="2" fill="#FFE07D" opacity="0.85" />
      </svg>
    </div>
  );
}

export default ForestHabitat;
