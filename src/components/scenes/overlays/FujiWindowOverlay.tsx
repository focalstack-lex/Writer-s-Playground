// =============================================
// FujiWindowOverlay.tsx - Living Scene overlay for Fuji Window
// =============================================
// Ambient (6s-20s): slow cloud drift, distant bird glide, soft curtain breath.
// Momentum: small lower-right desk lamp warms.
// Sprint: twilight sky deepens subtly and first stars appear.

export function FujiWindowOverlay() {
  return (
    <div className="lantern-overlay lantern-overlay-fuji-window" aria-hidden="true">
      {/* Sprint-driven twilight sky deepening veil */}
      <div className="fw-twilight-veil" />
      {/* Momentum-driven warm glow around lower-right desk lamp */}
      <div className="fw-desk-lamp-glow" />

      <svg
        className="lantern-scene-overlay-svg"
        viewBox="0 0 320 180"
        preserveAspectRatio="xMidYMid slice"
        shapeRendering="crispEdges"
      >
        {/* Slow drifting sunset clouds inside window sky */}
        <g className="fw-cloud-drift-a">
          <rect x="64" y="88" width="32" height="2" fill="var(--c-9)" opacity="0.28" />
          <rect x="70" y="86" width="20" height="2" fill="var(--c-10)" opacity="0.24" />
        </g>
        <g className="fw-cloud-drift-b">
          <rect x="198" y="76" width="38" height="2" fill="var(--c-8)" opacity="0.24" />
          <rect x="206" y="74" width="22" height="2" fill="var(--c-10)" opacity="0.22" />
        </g>

        {/* Occasional distant tiny bird silhouette gliding slowly across upper sky */}
        <g className="fw-bird-glide">
          <rect x="96" y="54" width="2" height="1" fill="var(--c-1)" />
          <rect x="98" y="55" width="1" height="1" fill="var(--c-1)" />
          <rect x="99" y="54" width="2" height="1" fill="var(--c-1)" />
        </g>

        {/* Soft curtain breath along inner left and right edges */}
        <g className="fw-curtain-left">
          <rect x="34" y="24" width="4" height="134" fill="var(--c-0)" opacity="0.3" />
        </g>
        <g className="fw-curtain-right">
          <rect x="282" y="24" width="4" height="134" fill="var(--c-0)" opacity="0.3" />
        </g>

        {/* Sprint-thresholded first evening stars (0.25, 0.50, 0.75, 1.0) */}
        <g className="fw-star-sprint fw-star-q1">
          <rect x="86" y="38" width="1" height="1" fill="var(--c-15)" />
          <rect x="234" y="42" width="1" height="1" fill="var(--c-15)" />
        </g>
        <g className="fw-star-sprint fw-star-q2">
          <rect x="144" y="32" width="2" height="1" fill="var(--c-15)" />
          <rect x="206" y="48" width="1" height="1" fill="var(--c-14)" />
        </g>
        <g className="fw-star-sprint fw-star-q3">
          <rect x="112" y="52" width="1" height="1" fill="var(--c-15)" />
          <rect x="256" y="36" width="1" height="1" fill="var(--c-15)" />
        </g>
        <g className="fw-star-sprint fw-star-q4">
          <rect x="176" y="40" width="2" height="2" fill="var(--c-15)" />
          <rect x="66" y="46" width="1" height="1" fill="var(--c-14)" />
        </g>
      </svg>
    </div>
  );
}
