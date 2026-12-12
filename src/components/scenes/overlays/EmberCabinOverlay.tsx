// =============================================
// EmberCabinOverlay.tsx - Living Scene overlay for Ember Cabin
// =============================================
// Ambient (6s-20s): soft candle pulse, rising pixel embers, faint pine sway.
// Momentum: cabin window and hearth glow warm and brighten.
// Sprint: four cabin windows light progressively at 0.25, 0.50, 0.75, 1.0.

export function EmberCabinOverlay() {
  return (
    <div className="lantern-overlay lantern-overlay-ember-cabin" aria-hidden="true">
      {/* Ambient candle pulse and momentum-driven hearth warmth */}
      <div className="ec-hearth-pulse" />
      <div className="ec-momentum-glow" />

      <svg
        className="lantern-scene-overlay-svg"
        viewBox="0 0 320 180"
        preserveAspectRatio="xMidYMid slice"
        shapeRendering="crispEdges"
      >
        {/* Faint pine branch silhouettes swaying gently along outer margins */}
        <g className="ec-pine-sway-left">
          <rect x="6" y="34" width="14" height="3" fill="var(--c-3)" opacity="0.35" />
          <rect x="10" y="54" width="18" height="3" fill="var(--c-4)" opacity="0.3" />
          <rect x="4" y="78" width="16" height="3" fill="var(--c-3)" opacity="0.32" />
        </g>
        <g className="ec-pine-sway-right">
          <rect x="296" y="38" width="16" height="3" fill="var(--c-3)" opacity="0.35" />
          <rect x="288" y="62" width="20" height="3" fill="var(--c-4)" opacity="0.3" />
          <rect x="294" y="86" width="18" height="3" fill="var(--c-3)" opacity="0.32" />
        </g>

        {/* Four pre-placed cabin windows lighting one by one per sprint quarter */}
        <g className="ec-window ec-window-q1">
          <rect x="44" y="117" width="9" height="13" fill="var(--c-14)" opacity="0.65" />
          <rect x="46" y="119" width="5" height="9" fill="var(--c-15)" opacity="0.9" />
        </g>
        <g className="ec-window ec-window-q2">
          <rect x="60" y="117" width="9" height="13" fill="var(--c-14)" opacity="0.65" />
          <rect x="62" y="119" width="5" height="9" fill="var(--c-15)" opacity="0.9" />
        </g>
        <g className="ec-window ec-window-q3">
          <rect x="79" y="117" width="9" height="13" fill="var(--c-14)" opacity="0.65" />
          <rect x="81" y="119" width="5" height="9" fill="var(--c-15)" opacity="0.9" />
        </g>
        <g className="ec-window ec-window-q4">
          <rect x="104" y="117" width="9" height="13" fill="var(--c-14)" opacity="0.65" />
          <rect x="106" y="119" width="5" height="9" fill="var(--c-15)" opacity="0.9" />
        </g>

        {/* Slow rising chimney embers (transform and opacity only) */}
        <g className="ec-embers">
          <rect className="ec-ember ec-ember-1" x="63" y="82" width="2" height="2" fill="var(--c-14)" />
          <rect className="ec-ember ec-ember-2" x="66" y="80" width="1" height="2" fill="var(--c-15)" />
          <rect className="ec-ember ec-ember-3" x="61" y="84" width="2" height="1" fill="var(--c-13)" />
          <rect className="ec-ember ec-ember-4" x="68" y="83" width="1" height="1" fill="var(--c-14)" />
          <rect className="ec-ember ec-ember-5" x="64" y="85" width="2" height="2" fill="var(--c-15)" />
          <rect className="ec-ember ec-ember-6" x="59" y="86" width="1" height="2" fill="var(--c-13)" />
        </g>
      </svg>
    </div>
  );
}
