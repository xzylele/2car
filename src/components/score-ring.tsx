/** Circular 0–100 score with the number in the middle (one value, one colour). */
export function ScoreRing({ score, size = 88, label }: { score: number; size?: number; label: string }) {
  const stroke = size * 0.1;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label} ${score} จาก 100`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-sf" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(Math.max(score, 0), 100) / 100)}
          className="stroke-ac2 transition-[stroke-dashoffset] duration-500 dark:stroke-ac"
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="font-display font-bold tabular-nums text-tx" style={{ fontSize: size * 0.3 }}>
          {score}
        </span>
        <span className="mt-0.5 text-mu" style={{ fontSize: Math.max(10, size * 0.11) }}>
          / 100
        </span>
      </span>
    </div>
  );
}
