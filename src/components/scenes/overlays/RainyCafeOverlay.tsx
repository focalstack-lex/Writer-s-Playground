// =============================================
// RainyCafeOverlay.tsx - Living Scene overlay for Rainy Cafe
// =============================================
// Ambient (6s-20s): diagonal rain streaks on side glass, lamp flicker, slow cup steam.
// Momentum: interior pendant lamps warm, rain layer softens slightly.
// Sprint: additional pre-placed steam curls appear on tables by quarter.

export function RainyCafeOverlay() {
  return (
    <div className="lantern-overlay lantern-overlay-rainy-cafe" aria-hidden="true">
      {/* Gentle ambient pendant lamp flicker and momentum warmth */}
      <div className="rc-lamp-ambient" />
      <div className="rc-lamp-momentum" />

      <svg
        className="lantern-scene-overlay-svg"
        viewBox="0 0 320 180"
        preserveAspectRatio="xMidYMid slice"
        shapeRendering="crispEdges"
      >
        {/* Diagonal pixel rain streaks confined to left and right glass windows */}
        <g className="rc-rain-group">
          <g className="rc-rain-layer-a">
            <rect x="8" y="18" width="1" height="10" fill="var(--c-9)" />
            <rect x="18" y="42" width="1" height="12" fill="var(--c-9)" />
            <rect x="30" y="28" width="1" height="9" fill="var(--c-8)" />
            <rect x="38" y="72" width="1" height="11" fill="var(--c-9)" />
            <rect x="14" y="96" width="1" height="10" fill="var(--c-8)" />
            <rect x="282" y="24" width="1" height="10" fill="var(--c-9)" />
            <rect x="294" y="54" width="1" height="12" fill="var(--c-8)" />
            <rect x="308" y="34" width="1" height="10" fill="var(--c-9)" />
            <rect x="288" y="88" width="1" height="11" fill="var(--c-9)" />
            <rect x="304" y="102" width="1" height="9" fill="var(--c-8)" />
          </g>
          <g className="rc-rain-layer-b">
            <rect x="12" y="56" width="1" height="8" fill="var(--c-9)" />
            <rect x="25" y="16" width="1" height="10" fill="var(--c-8)" />
            <rect x="35" y="98" width="1" height="9" fill="var(--c-9)" />
            <rect x="6" y="78" width="1" height="8" fill="var(--c-8)" />
            <rect x="279" y="64" width="1" height="9" fill="var(--c-8)" />
            <rect x="299" y="20" width="1" height="11" fill="var(--c-9)" />
            <rect x="313" y="76" width="1" height="9" fill="var(--c-9)" />
            <rect x="285" y="110" width="1" height="8" fill="var(--c-8)" />
          </g>
        </g>

        {/* Resting ambient steam curl over the left table cup */}
        <g className="rc-steam-ambient">
          <rect x="34" y="138" width="1" height="4" fill="var(--c-15)" />
          <rect x="35" y="134" width="1" height="4" fill="var(--c-15)" />
          <rect x="34" y="130" width="1" height="3" fill="var(--c-15)" />
        </g>

        {/* Sprint-thresholded table steam curls (0.25, 0.50, 0.75, 1.0) */}
        <g className="rc-steam-sprint rc-steam-q1">
          <rect x="291" y="138" width="1" height="4" fill="var(--c-15)" />
          <rect x="290" y="134" width="1" height="4" fill="var(--c-15)" />
          <rect x="291" y="130" width="1" height="3" fill="var(--c-15)" />
        </g>
        <g className="rc-steam-sprint rc-steam-q2">
          <rect x="37" y="136" width="1" height="4" fill="var(--c-14)" />
          <rect x="36" y="132" width="1" height="4" fill="var(--c-15)" />
          <rect x="37" y="128" width="1" height="3" fill="var(--c-15)" />
        </g>
        <g className="rc-steam-sprint rc-steam-q3">
          <rect x="288" y="136" width="1" height="4" fill="var(--c-14)" />
          <rect x="289" y="132" width="1" height="4" fill="var(--c-15)" />
          <rect x="288" y="128" width="1" height="3" fill="var(--c-15)" />
        </g>
        <g className="rc-steam-sprint rc-steam-q4">
          <rect x="54" y="140" width="1" height="4" fill="var(--c-15)" />
          <rect x="55" y="136" width="1" height="4" fill="var(--c-15)" />
          <rect x="264" y="140" width="1" height="4" fill="var(--c-15)" />
          <rect x="263" y="136" width="1" height="4" fill="var(--c-15)" />
        </g>
      </svg>
    </div>
  );
}
