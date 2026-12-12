// =============================================
// LamplightFieldOverlay.tsx - Living Scene overlay for Lamplight Field
// =============================================
// Ambient (6s-20s): staggered grass silhouette sway, lamp halo breathing, rare star twinkle.
// Momentum: vintage street lamp halo expands subtly.
// Sprint: additional pre-placed stars brighten across the upper sky.

export function LamplightFieldOverlay() {
  return (
    <div className="lantern-overlay lantern-overlay-lamplight-field" aria-hidden="true">
      {/* Ambient breathing lamp halo and momentum-expanded golden glow */}
      <div className="lf-lamp-breath" />
      <div className="lf-lamp-momentum" />

      <svg
        className="lantern-scene-overlay-svg"
        viewBox="0 0 320 180"
        preserveAspectRatio="xMidYMid slice"
        shapeRendering="crispEdges"
      >
        {/* Rare ambient twinkling stars */}
        <g className="lf-stars-ambient">
          <rect className="lf-star-twinkle-1" x="184" y="16" width="1" height="1" fill="var(--c-15)" />
          <rect className="lf-star-twinkle-2" x="282" y="20" width="2" height="2" fill="var(--c-15)" />
          <rect className="lf-star-twinkle-3" x="252" y="54" width="1" height="1" fill="var(--c-14)" />
        </g>

        {/* Pre-placed sprint stars brightening across the upper night sky */}
        <g className="lf-star-sprint lf-star-s1">
          <rect x="132" y="22" width="1" height="1" fill="var(--c-15)" />
          <rect x="218" y="34" width="1" height="1" fill="var(--c-15)" />
        </g>
        <g className="lf-star-sprint lf-star-s2">
          <rect x="164" y="42" width="1" height="1" fill="var(--c-15)" />
          <rect x="266" y="28" width="2" height="1" fill="var(--c-15)" />
        </g>
        <g className="lf-star-sprint lf-star-s3">
          <rect x="116" y="48" width="1" height="1" fill="var(--c-14)" />
          <rect x="298" y="44" width="1" height="1" fill="var(--c-15)" />
        </g>
        <g className="lf-star-sprint lf-star-s4">
          <rect x="196" y="26" width="2" height="2" fill="var(--c-15)" />
          <rect x="242" y="18" width="1" height="1" fill="var(--c-15)" />
          <rect x="148" y="14" width="1" height="1" fill="var(--c-14)" />
        </g>

        {/* Staggered foreground tall grass blade clusters swaying gently */}
        <g className="lf-grass-sway-a">
          <rect x="18" y="152" width="2" height="28" fill="var(--c-5)" opacity="0.6" />
          <rect x="44" y="148" width="2" height="32" fill="var(--c-8)" opacity="0.5" />
          <rect x="92" y="156" width="2" height="24" fill="var(--c-7)" opacity="0.55" />
        </g>
        <g className="lf-grass-sway-b">
          <rect x="228" y="154" width="2" height="26" fill="var(--c-5)" opacity="0.6" />
          <rect x="268" y="146" width="2" height="34" fill="var(--c-6)" opacity="0.65" />
          <rect x="296" y="142" width="2" height="38" fill="var(--c-5)" opacity="0.7" />
        </g>
      </svg>
    </div>
  );
}
