// =============================================
// NightForestOverlay.tsx - Living Scene overlay for Night Forest
// =============================================
// Ambient (6s-20s): slow drifting fireflies, faint canopy teal glow breathing.
// Momentum: four pre-placed fireflies fade in at thresholds 0.2, 0.4, 0.6, 0.8.
// Sprint: bioluminescent moss and foliage glow spreads softly outward.

export function NightForestOverlay() {
  return (
    <div className="lantern-overlay lantern-overlay-night-forest" aria-hidden="true">
      {/* Faint ambient canopy breathing and sprint-driven outward foliage glow */}
      <div className="nf-canopy-breath" />
      <div className="nf-sprint-foliage-glow" />

      <svg
        className="lantern-scene-overlay-svg"
        viewBox="0 0 320 180"
        preserveAspectRatio="xMidYMid slice"
        shapeRendering="crispEdges"
      >
        {/* Resting ambient fireflies along outer tree trunks */}
        <g className="nf-firefly nf-firefly-base-1">
          <rect x="24" y="114" width="2" height="2" fill="var(--c-10)" />
          <rect x="25" y="115" width="1" height="1" fill="var(--c-15)" />
        </g>
        <g className="nf-firefly nf-firefly-base-2">
          <rect x="292" y="102" width="2" height="2" fill="var(--c-10)" />
          <rect x="293" y="103" width="1" height="1" fill="var(--c-15)" />
        </g>
        <g className="nf-firefly nf-firefly-base-3">
          <rect x="52" y="148" width="2" height="2" fill="var(--c-11)" />
        </g>
        <g className="nf-firefly nf-firefly-base-4">
          <rect x="268" y="144" width="2" height="2" fill="var(--c-11)" />
        </g>

        {/* Momentum-thresholded fireflies (0.2, 0.4, 0.6, 0.8) */}
        <g className="nf-firefly-threshold nf-firefly-m2">
          <g className="nf-firefly nf-firefly-drift-a">
            <rect x="38" y="88" width="2" height="2" fill="var(--c-10)" />
            <rect x="39" y="89" width="1" height="1" fill="var(--c-15)" />
          </g>
        </g>
        <g className="nf-firefly-threshold nf-firefly-m4">
          <g className="nf-firefly nf-firefly-drift-b">
            <rect x="278" y="82" width="2" height="2" fill="var(--c-10)" />
            <rect x="279" y="83" width="1" height="1" fill="var(--c-15)" />
          </g>
        </g>
        <g className="nf-firefly-threshold nf-firefly-m6">
          <g className="nf-firefly nf-firefly-drift-c">
            <rect x="66" y="128" width="2" height="2" fill="var(--c-11)" />
            <rect x="67" y="129" width="1" height="1" fill="var(--c-15)" />
          </g>
        </g>
        <g className="nf-firefly-threshold nf-firefly-m8">
          <g className="nf-firefly nf-firefly-drift-d">
            <rect x="248" y="132" width="2" height="2" fill="var(--c-11)" />
            <rect x="249" y="133" width="1" height="1" fill="var(--c-15)" />
          </g>
        </g>

        {/* Bioluminescent fern highlights brightening along lower edge during sprint */}
        <g className="nf-fern-spores">
          <rect x="16" y="156" width="2" height="2" fill="var(--c-10)" />
          <rect x="32" y="164" width="2" height="2" fill="var(--c-9)" />
          <rect x="86" y="160" width="2" height="2" fill="var(--c-10)" />
          <rect x="230" y="158" width="2" height="2" fill="var(--c-10)" />
          <rect x="284" y="162" width="2" height="2" fill="var(--c-9)" />
          <rect x="302" y="154" width="2" height="2" fill="var(--c-10)" />
        </g>
      </svg>
    </div>
  );
}
