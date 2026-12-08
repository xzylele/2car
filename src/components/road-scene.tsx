/**
 * Small animated illustration for the 404 and error pages: a car on a road.
 * "dead-end": the road stops at a barrier and the car waits. "breakdown": the car stands
 * still with smoke coming out of the bonnet. Pure SVG + CSS (globals.css: .scene-*),
 * colours from the theme tokens, and still when the user prefers reduced motion.
 */
export function RoadScene({ variant }: { variant: "dead-end" | "breakdown" }) {
  const moving = variant === "dead-end";
  return (
    <svg viewBox="0 0 320 150" className="mx-auto w-full max-w-sm" aria-hidden>
      {/* ground + road */}
      <rect x="0" y="112" width="320" height="22" rx="11" className="fill-sf" />
      <line
        x1="16"
        x2={moving ? 228 : 304}
        y1="123"
        y2="123"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="14 10"
        className={`stroke-ln ${moving ? "scene-road" : ""}`}
      />

      {moving ? (
        // Barrier with a "?" sign at the end of the road.
        <g>
          <line x1="262" y1="72" x2="262" y2="114" strokeWidth="4" strokeLinecap="round" className="stroke-mu" />
          <line x1="298" y1="72" x2="298" y2="114" strokeWidth="4" strokeLinecap="round" className="stroke-mu" />
          <rect x="250" y="82" width="60" height="14" rx="4" className="fill-card stroke-tx" strokeWidth="2" />
          {[0, 1, 2, 3].map((i) => (
            <path key={i} d={`M${256 + i * 14} 83 l8 0 l-8 12 l-8 0 z`} className="fill-ac" />
          ))}
          <circle cx="280" cy="50" r="17" className="fill-ac" />
          <text x="280" y="57" textAnchor="middle" className="fill-on font-display text-[20px] font-bold">
            ?
          </text>
          <line x1="280" y1="67" x2="280" y2="82" strokeWidth="3" className="stroke-mu" />
        </g>
      ) : (
        // A spanner lying by the road.
        <g transform="translate(250 104) rotate(-20)" className="fill-mu">
          <rect x="0" y="-2.5" width="30" height="5" rx="2.5" />
          <path d="M30 -8 a8 8 0 1 1 0 16 l0 -5 l5 0 l0 -6 l-5 0 z" />
        </g>
      )}

      {/* the car */}
      <g className={moving ? "scene-car" : ""} transform="translate(40 0)">
        {/* smoke from the bonnet */}
        {!moving &&
          [0, 1, 2].map((i) => (
            <circle
              key={i}
              cx={140 + i * 6}
              cy="62"
              r="9"
              className="scene-smoke fill-mu/40"
              style={{ animationDelay: `${i * 0.6}s` }}
            />
          ))}
        <path
          d="M20 100 L20 86 Q22 76 34 74 L62 70 L84 52 Q90 48 100 48 L138 48 Q148 48 154 56 L166 72 L184 76 Q196 79 196 90 L196 100 Z"
          className="fill-ac"
        />
        {/* windows */}
        <path d="M70 70 L88 55 Q92 52 99 52 L114 52 L114 70 Z" className="fill-card" />
        <path d="M120 52 L136 52 Q143 52 147 58 L156 70 L120 70 Z" className="fill-card" />
        {/* lights */}
        <rect x="186" y="82" width="10" height="6" rx="3" className="fill-amber-300" />
        <rect x="20" y="84" width="7" height="6" rx="3" className="fill-red-500" />
        {/* wheels */}
        {[58, 160].map((cx) => (
          <g key={cx} className={moving ? "scene-wheel" : ""}>
            <circle cx={cx} cy="102" r="15" className="fill-[#2b2420] dark:fill-[#3d332e]" />
            <circle cx={cx} cy="102" r="6" className="fill-[#d9cfc7] dark:fill-[#8a7d74]" />
            <line x1={cx - 10} y1="102" x2={cx + 10} y2="102" strokeWidth="2" className="stroke-[#8a7d74]" />
          </g>
        ))}
      </g>
    </svg>
  );
}
