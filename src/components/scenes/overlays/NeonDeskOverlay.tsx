// =============================================
// NeonDeskOverlay.tsx - Living Scene overlay for Neon Desk
// =============================================
// Ambient (6s-20s): monitor scanlines, blinking cursor block, slow city haze drift, LED pulse.
// Momentum: monitor phosphor glow intensifies, faint code-line scroll layer fades in.
// Sprint: secondary edge monitors switch on progressively by quarter.

export function NeonDeskOverlay() {
  return (
    <div className="lantern-overlay lantern-overlay-neon-desk" aria-hidden="true">
      {/* Slow city haze drift across the wide center window */}
      <div className="nd-city-haze" />
      {/* Momentum-driven green phosphor bounce */}
      <div className="nd-phosphor-glow" />

      <svg
        className="lantern-scene-overlay-svg"
        viewBox="0 0 320 180"
        preserveAspectRatio="xMidYMid slice"
        shapeRendering="crispEdges"
      >
        {/* Subtle ambient monitor scanline sweep on left and right screens */}
        <g className="nd-scanlines">
          <rect x="16" y="109" width="18" height="2" fill="var(--c-13)" opacity="0.22" />
          <rect x="42" y="105" width="26" height="2" fill="var(--c-13)" opacity="0.2" />
          <rect x="254" y="105" width="26" height="2" fill="var(--c-13)" opacity="0.2" />
          <rect x="287" y="109" width="17" height="2" fill="var(--c-13)" opacity="0.22" />
        </g>

        {/* Ambient blinking cursor block on left main terminal */}
        <rect className="nd-cursor-block" x="45" y="114" width="3" height="4" fill="var(--c-14)" />

        {/* Ambient hardware status LEDs */}
        <g className="nd-status-leds">
          <rect x="33" y="131" width="2" height="2" fill="var(--c-13)" />
          <rect x="66" y="123" width="2" height="2" fill="var(--c-13)" />
          <rect x="254" y="123" width="2" height="2" fill="var(--c-13)" />
          <rect x="301" y="131" width="2" height="2" fill="var(--c-13)" />
        </g>

        {/* Momentum-driven scrolling code lines across primary edge monitors */}
        <g className="nd-code-scroll-wrap">
          <g className="nd-code-scroll">
            <rect x="45" y="106" width="14" height="1" fill="var(--c-13)" />
            <rect x="45" y="109" width="19" height="1" fill="var(--c-12)" />
            <rect x="45" y="112" width="11" height="1" fill="var(--c-13)" />
            <rect x="45" y="118" width="16" height="1" fill="var(--c-12)" />
            <rect x="257" y="106" width="18" height="1" fill="var(--c-12)" />
            <rect x="257" y="109" width="13" height="1" fill="var(--c-13)" />
            <rect x="257" y="112" width="20" height="1" fill="var(--c-12)" />
            <rect x="257" y="115" width="12" height="1" fill="var(--c-13)" />
          </g>
        </g>

        {/* Sprint-thresholded secondary monitors switching on (0.25, 0.50, 0.75, 1.0) */}
        <g className="nd-monitor-sprint nd-monitor-q1">
          <rect x="20" y="79" width="15" height="18" fill="var(--c-13)" opacity="0.45" />
          <rect x="22" y="83" width="9" height="1" fill="var(--c-14)" opacity="0.85" />
          <rect x="22" y="87" width="11" height="1" fill="var(--c-14)" opacity="0.7" />
        </g>
        <g className="nd-monitor-sprint nd-monitor-q2">
          <rect x="287" y="81" width="15" height="18" fill="var(--c-13)" opacity="0.45" />
          <rect x="289" y="85" width="10" height="1" fill="var(--c-14)" opacity="0.85" />
          <rect x="289" y="89" width="8" height="1" fill="var(--c-14)" opacity="0.7" />
        </g>
        <g className="nd-monitor-sprint nd-monitor-q3">
          <rect x="17" y="108" width="16" height="22" fill="var(--c-12)" opacity="0.42" />
          <rect x="19" y="113" width="11" height="1" fill="var(--c-14)" opacity="0.8" />
          <rect x="19" y="117" width="8" height="1" fill="var(--c-14)" opacity="0.7" />
        </g>
        <g className="nd-monitor-sprint nd-monitor-q4">
          <rect x="288" y="109" width="15" height="21" fill="var(--c-12)" opacity="0.42" />
          <rect x="290" y="114" width="10" height="1" fill="var(--c-14)" opacity="0.8" />
          <rect x="290" y="118" width="12" height="1" fill="var(--c-14)" opacity="0.7" />
        </g>
      </svg>
    </div>
  );
}
