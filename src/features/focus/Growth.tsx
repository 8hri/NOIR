import type { CSSProperties } from 'react';
import {
  plantReveals,
  stageLabel,
  gardenCounts,
  unlockedRewards,
  nextMilestone,
  REWARD_MILESTONES,
  type RewardId,
} from '@/lib/growth';
import classes from './Growth.module.css';

export interface GrowthProps {
  /** 0–1 progress through the current focus interval. */
  progress: number;
  /** Number of completed focus sessions (drives the garden row). */
  completedSessions: number;
}

/**
 * A plant that grows with the focus session (progress-driven, so it is exact
 * after the app is backgrounded and reopened) plus a garden of one flower per
 * completed session. Pure inline SVG — no assets, no dependencies.
 */
export function Growth({ progress, completedSessions }: GrowthProps) {
  const r = plantReveals(progress);
  const label = stageLabel(progress);
  const garden = gardenCounts(completedSessions);
  const unlocked = unlockedRewards(completedSessions);
  const next = nextMilestone(completedSessions);

  return (
    <div className={classes.wrap}>
      <svg
        className={classes.plant}
        viewBox="0 0 200 200"
        role="img"
        aria-label={`درختچهٔ تمرکز: ${label}`}
      >
        <defs>
          <linearGradient id="noir-stem" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#4a6050" />
            <stop offset="1" stopColor="#6f9e7d" />
          </linearGradient>
          <linearGradient id="noir-leaf" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#4a6050" />
            <stop offset="1" stopColor="#6f9e7d" />
          </linearGradient>
          <linearGradient id="noir-petal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9a88c4" />
            <stop offset="1" stopColor="#6b5a8e" />
          </linearGradient>
          <radialGradient id="noir-bud" cx="50%" cy="40%" r="70%">
            <stop offset="0" stopColor="#9a88c4" />
            <stop offset="1" stopColor="#6b5a8e" />
          </radialGradient>
        </defs>

        {/* Soil mound */}
        <ellipse cx="100" cy="158" rx="50" ry="11" fill="#46382a" />
        <ellipse cx="100" cy="156" rx="46" ry="9" fill="#574634" />

        {/* Seed — fades out as the plant rises */}
        <circle
          cx="100"
          cy="152"
          r="3.4"
          fill="#2f2620"
          style={{ opacity: Math.max(0, 1 - r.stem * 1.6) }}
        />

        {/* Whole above-soil plant: group scales up from the soil as the stem grows */}
        <g
          style={{
            ...grow('bottom', r.stem),
            transition: 'transform var(--noir-duration-slow) linear',
          }}
        >
          {/* Stem */}
          <path
            d="M97,150 C97,120 98,94 100,74 C102,94 103,120 103,150 Z"
            fill="url(#noir-stem)"
          />

          {/* Left leaf */}
          <g
            style={{
              ...grow('bottom', r.leafLeft),
              transformOrigin: '50% 100%',
            }}
          >
            <path
              d="M98,120 Q72,114 66,90 Q92,92 98,120 Z"
              fill="url(#noir-leaf)"
            />
            <path
              d="M96,118 Q80,106 68,93"
              fill="none"
              stroke="#4a6050"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>

          {/* Right leaf */}
          <g
            style={{
              ...grow('bottom', r.leafRight),
              transformOrigin: '50% 100%',
            }}
          >
            <path
              d="M102,104 Q128,100 134,76 Q110,80 102,104 Z"
              fill="url(#noir-leaf)"
            />
            <path
              d="M104,102 Q122,90 132,79"
              fill="none"
              stroke="#4a6050"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>

          {/* Closed bud */}
          <g style={{ ...grow('center', r.bud) }}>
            <path
              d="M100,54 C92,64 90,80 100,88 C110,80 108,64 100,54 Z"
              fill="url(#noir-bud)"
            />
          </g>

          {/* Petal bloom */}
          <g style={{ ...grow('center', r.bloom) }}>
            <g className={classes.petals}>
              {[0, 60, 120, 180, 240, 300].map((deg) => (
                <ellipse
                  key={deg}
                  cx="100"
                  cy="58"
                  rx="8"
                  ry="16"
                  fill="url(#noir-petal)"
                  transform={`rotate(${deg} 100 72)`}
                />
              ))}
            </g>
            <circle cx="100" cy="72" r="7.2" fill="#d9a85c" />
            <circle
              cx="100"
              cy="72"
              r="3.2"
              fill="#f4efe3"
              opacity="0.55"
            />
          </g>
        </g>
      </svg>

      <p className={classes.stageLabel}>{label}</p>

      <div className={classes.gardenRow} role="img" aria-label={`${completedSessions} جلسهٔ تمرکز تکمیل شده`}>
        {garden.full > 0 ? (
          <div className={classes.garden}>
            {Array.from({ length: garden.full }).map((_, i) => (
              <MiniFlower key={i} />
            ))}
          </div>
        ) : null}
        {garden.plus > 0 ? (
          <span className={`${classes.plus} numeric`}>+{garden.plus}</span>
        ) : null}
      </div>

      <div className={classes.collection}>
        {unlocked.length > 0 ? (
          <div className={classes.collectionRow}>
            {unlocked.map((id) => {
              const meta = REWARD_MILESTONES.find((m) => m.id === id);
              return (
                <div key={id} className={classes.reward}>
                  <RewardIcon id={id} />
                  <span className={classes.rewardName}>{meta?.label}</span>
                </div>
              );
            })}
          </div>
        ) : null}
        <p className={classes.collectionHint}>
          {next
            ? `${faDigits(next.remaining)} جلسه تا ${next.label}`
            : 'همهٔ گنجینه‌ها باز شد — آفرین!'}
        </p>
      </div>
    </div>
  );
}

function MiniFlower() {
  return (
    <svg className={classes.mini} viewBox="0 0 20 20" aria-hidden="true">
      {[0, 60, 120, 180, 240, 300].map((deg) => (
        <ellipse
          key={deg}
          cx="10"
          cy="6.4"
          rx="3.1"
          ry="4.4"
          fill="#9a88c4"
          transform={`rotate(${deg} 10 10)`}
        />
      ))}
      <circle cx="10" cy="10" r="2.7" fill="#d9a85c" />
    </svg>
  );
}

const rewardLabel: Record<RewardId, string> = {
  'golden-bloom': 'گل طلایی',
  'violet-bloom': 'شکوفهٔ بنفش',
  'focus-tree': 'درختچهٔ تمرکز',
  'golden-garden': 'باغ زرین',
};

/** A distinct, restrained icon per unlocked reward (single accent color each). */
function RewardIcon({ id }: { id: RewardId }) {
  const aria = rewardLabel[id];
  const common = {
    className: classes.rewardIcon,
    viewBox: '0 0 32 32',
    role: 'img',
    'aria-label': aria,
  } as const;

  if (id === 'golden-bloom') {
    return (
      <svg {...common}>
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <ellipse
            key={deg}
            cx="16"
            cy="9"
            rx="3.4"
            ry="5.2"
            fill="#d9a85c"
            transform={`rotate(${deg} 16 16)`}
          />
        ))}
        <circle cx="16" cy="16" r="3" fill="#a9762a" />
      </svg>
    );
  }

  if (id === 'violet-bloom') {
    return (
      <svg {...common}>
        <path d="M16,29 L16,12" stroke="#6f9e7d" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M16,24 Q10,22 8,17 Q14,18 16,23 Z" fill="#6f9e7d" />
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <ellipse
            key={deg}
            cx="16"
            cy="7"
            rx="2.6"
            ry="4"
            fill="#6b5a8e"
            transform={`rotate(${deg} 16 7)`}
          />
        ))}
        <circle cx="16" cy="7" r="2.4" fill="#9a88c4" />
      </svg>
    );
  }

  if (id === 'focus-tree') {
    return (
      <svg {...common}>
        <path d="M16,18 L16,27" stroke="#574634" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="16" cy="11" r="7.2" fill="#6f9e7d" />
        <circle cx="11.5" cy="13" r="4.4" fill="#5d7a63" />
        <circle cx="20.5" cy="13" r="4.4" fill="#5d7a63" />
        <circle cx="16" cy="8" r="3.6" fill="#82907f" opacity="0.6" />
      </svg>
    );
  }

  // golden-garden: a small triptych of gold flowers on a green ground.
  return (
    <svg {...common}>
      <path d="M5,27 L27,27" stroke="#6f9e7d" strokeWidth="1.8" strokeLinecap="round" />
      {[
        [9, 20],
        [16, 15],
        [23, 20],
      ].map(([cx, cy], i) => (
        <g key={i}>
          {[0, 90, 180, 270].map((deg) => (
            <ellipse
              key={deg}
              cx={cx}
              cy={cy - 3}
              rx="1.9"
              ry="3"
              fill="#d9a85c"
              transform={`rotate(${deg} ${cx} ${cy})`}
            />
          ))}
          <circle cx={cx} cy={cy} r="1.6" fill="#a9762a" />
        </g>
      ))}
    </svg>
  );
}

/** Eastern-Arabic digits for Persian display text. */
function faDigits(value: number): string {
  return String(value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);
}

/** Scale a part in from a transform origin as it appears (0→1). */
function grow(origin: 'bottom' | 'center', k: number): CSSProperties {
  const scale = String(Math.max(0, Math.min(1, k)));
  return {
    transform: `scale(${scale})`,
    transformBox: 'fill-box',
    transformOrigin: origin === 'bottom' ? '50% 100%' : '50% 50%',
    opacity: k <= 0 ? 0 : 1,
  };
}
