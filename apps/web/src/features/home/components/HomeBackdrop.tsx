import { useId } from 'react';
import { cn } from '@/lib/utils';

/**
 * Lush, asymmetric herbal & botanical leaf silhouettes (base at origin, tip pointing up).
 * Two distinct shapes give natural fullness and organic flow along each branch.
 */
const lushLeaf = 'M0 0 C22 -18 28 -64 6 -108 C-20 -72 -22 -24 0 0 Z';
const lushVein = 'M0 -4 C4 -34 6 -66 5 -98';
const lushSideVeins = [
  'M2 -28 Q11 -36 16 -48',
  'M3 -50 Q12 -58 15 -70',
  'M-1 -36 Q-10 -44 -15 -56',
  'M0 -58 Q-9 -66 -12 -78',
];

const broadLeaf = 'M0 0 C28 -18 30 -58 2 -96 C-28 -58 -26 -18 0 0 Z';
const broadVein = 'M0 -4 C2 -32 3 -60 2 -88';

type LeafPlacement = {
  x: number;
  y: number;
  rotate: number;
  scale: number;
  tone: 'deep' | 'fresh' | 'light';
  kind?: 'lush' | 'broad';
};

/** Lush arching herbal branch with layered depth (deep leaves behind fresh sunlit leaves). */
const oliveLeaves: readonly LeafPlacement[] = [
  // Back layer (deeper shadow leaves for botanical depth)
  { x: 184, y: 78, rotate: 96, scale: 0.78, tone: 'deep', kind: 'lush' },
  { x: 132, y: 158, rotate: -62, scale: 0.96, tone: 'deep', kind: 'lush' },
  { x: 90, y: 236, rotate: 82, scale: 1.02, tone: 'deep', kind: 'lush' },
  // Mid & foreground vibrant leaves
  { x: 214, y: 36, rotate: 32, scale: 0.84, tone: 'light', kind: 'lush' },
  { x: 186, y: 66, rotate: -24, scale: 0.94, tone: 'fresh', kind: 'lush' },
  { x: 162, y: 108, rotate: 76, scale: 1.02, tone: 'fresh', kind: 'lush' },
  { x: 146, y: 130, rotate: -34, scale: 1.12, tone: 'light', kind: 'lush' },
  { x: 118, y: 178, rotate: 68, scale: 1.14, tone: 'fresh', kind: 'lush' },
  { x: 100, y: 204, rotate: -38, scale: 1.18, tone: 'fresh', kind: 'lush' },
  { x: 74, y: 260, rotate: -28, scale: 1.04, tone: 'light', kind: 'lush' },
  { x: 64, y: 282, rotate: 58, scale: 0.96, tone: 'fresh', kind: 'lush' },
];

/** Fuller eucalyptus/tea-leaf cluster for warm botanical balance. */
const eucalyptusLeaves: readonly LeafPlacement[] = [
  { x: 164, y: 98, rotate: 84, scale: 0.82, tone: 'deep', kind: 'broad' },
  { x: 118, y: 176, rotate: -58, scale: 0.98, tone: 'deep', kind: 'broad' },
  { x: 202, y: 42, rotate: 24, scale: 0.78, tone: 'light', kind: 'broad' },
  { x: 174, y: 80, rotate: -34, scale: 0.96, tone: 'fresh', kind: 'broad' },
  { x: 156, y: 118, rotate: 64, scale: 1.04, tone: 'fresh', kind: 'broad' },
  { x: 134, y: 148, rotate: -42, scale: 1.12, tone: 'light', kind: 'broad' },
  { x: 108, y: 200, rotate: 58, scale: 1.1, tone: 'fresh', kind: 'broad' },
  { x: 88, y: 232, rotate: -38, scale: 1.14, tone: 'fresh', kind: 'broad' },
  { x: 66, y: 286, rotate: 52, scale: 0.92, tone: 'light', kind: 'broad' },
];

const buds = [
  { cx: 206, cy: 106, r: 5.2, twig: 'M174 90 Q192 94 203 104' },
  { cx: 120, cy: 102, r: 4.4, twig: 'M152 122 Q136 108 122 103' },
  { cx: 146, cy: 224, r: 5.4, twig: 'M108 198 Q128 208 143 221' },
] as const;

/**
 * Rich, layered botanical sprig painted with theme tokens (`primary`, `chart-2`, `secondary`)
 * so the foliage feels lush, dewy and alive without breaking the spa palette.
 */
export function LeafSprig({
  className,
  variant = 'olive',
}: {
  className: string;
  variant?: 'olive' | 'eucalyptus';
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const deepId = `leaf-deep-${uid}`;
  const freshId = `leaf-fresh-${uid}`;
  const lightId = `leaf-light-${uid}`;
  const leaves = variant === 'eucalyptus' ? eucalyptusLeaves : oliveLeaves;
  const stemPath =
    variant === 'eucalyptus'
      ? 'M34 352 C58 274 92 200 138 138 C164 102 184 72 202 42'
      : 'M32 354 C54 274 88 194 146 122 C174 88 194 60 214 36';

  const fillFor = (tone: LeafPlacement['tone']) =>
    tone === 'deep' ? `url(#${deepId})` : tone === 'light' ? `url(#${lightId})` : `url(#${freshId})`;

  return (
    <svg viewBox="0 0 280 360" aria-hidden="true" className={cn('absolute', className)}>
      <defs>
        <linearGradient id={deepId} x1="0" y1="1" x2="0.6" y2="0">
          <stop offset="0" stopColor="var(--color-primary)" stopOpacity="0.92" />
          <stop offset="0.65" stopColor="var(--color-chart-2)" stopOpacity="0.72" />
          <stop offset="1" stopColor="var(--color-secondary)" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id={freshId} x1="0" y1="1" x2="0.5" y2="0">
          <stop offset="0" stopColor="var(--color-chart-2)" stopOpacity="0.88" />
          <stop offset="0.55" stopColor="var(--color-chart-2)" stopOpacity="0.62" />
          <stop offset="1" stopColor="var(--color-secondary)" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id={lightId} x1="0" y1="1" x2="0.4" y2="0">
          <stop offset="0" stopColor="var(--color-chart-2)" stopOpacity="0.68" />
          <stop offset="0.55" stopColor="var(--color-secondary)" stopOpacity="0.92" />
          <stop offset="1" stopColor="var(--color-accent)" stopOpacity="0.82" />
        </linearGradient>
      </defs>

      {/* Main sweeping stem */}
      <path
        d={stemPath}
        fill="none"
        stroke="var(--color-primary)"
        strokeOpacity="0.62"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Fresh botanical buds */}
      {variant === 'olive' &&
        buds.map((bud) => (
          <g key={`${bud.cx}-${bud.cy}`}>
            <path
              d={bud.twig}
              fill="none"
              stroke="var(--color-primary)"
              strokeOpacity="0.48"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx={bud.cx} cy={bud.cy} r={bud.r} fill="var(--color-chart-2)" fillOpacity="0.72" />
            <circle
              cx={bud.cx - 1.2}
              cy={bud.cy - 1.2}
              r={bud.r * 0.38}
              fill="var(--color-secondary)"
              fillOpacity="0.9"
            />
          </g>
        ))}

      {/* Layered leaves with soft watercolor shading and delicate sunlit veins */}
      {leaves.map(({ x, y, rotate, scale, tone, kind = 'lush' }) => {
        const path = kind === 'broad' ? broadLeaf : lushLeaf;
        const vein = kind === 'broad' ? broadVein : lushVein;
        return (
          <g
            key={`${x}-${y}-${tone}`}
            transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}
          >
            <path
              d={path}
              fill={fillFor(tone)}
              stroke="var(--color-primary)"
              strokeOpacity={tone === 'deep' ? '0.28' : '0.22'}
              strokeWidth="0.9"
            />
            <path
              d={vein}
              fill="none"
              stroke="var(--color-background)"
              strokeOpacity="0.48"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
            {kind === 'lush' &&
              lushSideVeins.map((side) => (
                <path
                  key={side}
                  d={side}
                  fill="none"
                  stroke="var(--color-background)"
                  strokeOpacity="0.28"
                  strokeWidth="0.8"
                  strokeLinecap="round"
                />
              ))}
          </g>
        );
      })}
    </svg>
  );
}

/** A soft round watercolour wash in the `secondary` token, fading to nothing at its edge. */
export function Wash({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'absolute rounded-full bg-[radial-gradient(closest-side,var(--color-secondary),transparent)]',
        className,
      )}
    />
  );
}

/**
 * Lush botanical sprigs and washes behind the home page (decoration only, never interactive). Full-width bands with
 * their own background cover them, so they show through the plain sections between bands.
 */
export function HomeBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <Wash className="top-[16%] -left-40 size-[34rem] opacity-50" />
      <LeafSprig
        variant="olive"
        className="top-[19%] -left-12 w-52 rotate-[165deg] opacity-35 md:w-64"
      />
      <LeafSprig
        variant="eucalyptus"
        className="top-[37%] -right-10 w-52 -scale-x-100 rotate-[152deg] opacity-30 md:w-64"
      />
      <Wash className="top-[54%] -right-48 size-[34rem] opacity-40" />
      <LeafSprig
        variant="olive"
        className="top-[59%] -left-12 w-52 rotate-[16deg] opacity-30 md:w-64"
      />
    </div>
  );
}
