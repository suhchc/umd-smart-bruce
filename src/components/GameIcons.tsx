import type { ComponentType } from "react";

type IconProps = { className?: string };

const BADGE = "shrink-0 rounded-xl bg-zinc-50 p-2.5 dark:bg-zinc-800/60";

export function DiceIcon({ className = "" }: IconProps) {
  return (
    <div className={`${BADGE} ${className}`}>
      <svg width={40} height={40} viewBox="0 0 40 40" role="img" aria-hidden="true">
        <g transform="rotate(-8 14 26)">
          <rect x="4" y="16" width="20" height="20" rx="4" className="fill-white stroke-zinc-300 dark:fill-zinc-900 dark:stroke-zinc-600" strokeWidth={1.5} />
          <circle cx="10" cy="22" r="1.6" className="fill-zinc-400 dark:fill-zinc-500" />
          <circle cx="18" cy="22" r="1.6" className="fill-zinc-400 dark:fill-zinc-500" />
          <circle cx="10" cy="30" r="1.6" className="fill-zinc-400 dark:fill-zinc-500" />
          <circle cx="18" cy="30" r="1.6" className="fill-zinc-400 dark:fill-zinc-500" />
        </g>
        <g transform="rotate(10 26 18)">
          <rect x="16" y="4" width="20" height="20" rx="4" className="fill-blue-50 stroke-blue-400 dark:fill-blue-950 dark:stroke-blue-500" strokeWidth={1.5} />
          <circle cx="26" cy="14" r="1.8" className="fill-blue-600 dark:fill-blue-400" />
          <circle cx="21" cy="19" r="1.8" className="fill-blue-600 dark:fill-blue-400" />
          <circle cx="31" cy="9" r="1.8" className="fill-blue-600 dark:fill-blue-400" />
          <circle cx="21" cy="9" r="1.8" className="fill-blue-600 dark:fill-blue-400" />
          <circle cx="31" cy="19" r="1.8" className="fill-blue-600 dark:fill-blue-400" />
        </g>
      </svg>
    </div>
  );
}

export function BabyFaceIcon({ className = "" }: IconProps) {
  return (
    <div className={`${BADGE} ${className}`}>
      <svg width={40} height={40} viewBox="0 0 40 40" role="img" aria-hidden="true">
        <circle cx="20" cy="22" r="14" className="fill-emerald-50 stroke-emerald-400 dark:fill-emerald-950 dark:stroke-emerald-500" strokeWidth={1.5} />
        <path
          d="M 17 9 Q 22 1 25 8"
          fill="none"
          className="stroke-emerald-500 dark:stroke-emerald-400"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <circle cx="15" cy="21" r="1.8" className="fill-emerald-700 dark:fill-emerald-300" />
        <circle cx="25" cy="21" r="1.8" className="fill-emerald-700 dark:fill-emerald-300" />
        <path
          d="M 14 27 Q 20 33 26 27"
          fill="none"
          className="stroke-emerald-700 dark:stroke-emerald-300"
          strokeWidth={2}
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export function BeerMugIcon({ className = "" }: IconProps) {
  return (
    <div className={`${BADGE} ${className}`}>
      <svg width={40} height={40} viewBox="0 0 40 40" role="img" aria-hidden="true">
        <path
          d="M 10 12 h 16 v 20 a 3 3 0 0 1 -3 3 h -10 a 3 3 0 0 1 -3 -3 Z"
          className="fill-amber-50 stroke-amber-500 dark:fill-amber-950 dark:stroke-amber-400"
          strokeWidth={1.5}
        />
        <path
          d="M 26 16 h 3 a 3 3 0 0 1 3 3 v 4 a 3 3 0 0 1 -3 3 h -3"
          fill="none"
          className="stroke-amber-500 dark:stroke-amber-400"
          strokeWidth={1.5}
        />
        <path
          d="M 10 15 Q 8 10 12 8 Q 12 12 15 9 Q 16 13 19 9 Q 20 13 23 9 Q 24 12 26 9 Q 27 12 26 15 Z"
          className="fill-amber-100 stroke-amber-400 dark:fill-amber-100/90 dark:stroke-amber-300"
          strokeWidth={1.2}
        />
        <line x1="10" y1="20" x2="26" y2="20" className="stroke-amber-300 dark:stroke-amber-600" strokeWidth={1} />
      </svg>
    </div>
  );
}

export function NewspaperIcon({ className = "" }: IconProps) {
  return (
    <div className={`${BADGE} ${className}`}>
      <svg width={40} height={40} viewBox="0 0 40 40" role="img" aria-hidden="true">
        <path
          d="M 7 9 h 22 a 2 2 0 0 1 2 2 v 18 a 2 2 0 0 1 -2 2 H 10 a 3 3 0 0 1 -3 -3 Z"
          className="fill-white stroke-zinc-400 dark:fill-zinc-900 dark:stroke-zinc-500"
          strokeWidth={1.5}
        />
        <path
          d="M 7 9 v 19 a 3 3 0 0 0 3 3"
          fill="none"
          className="stroke-zinc-400 dark:stroke-zinc-500"
          strokeWidth={1.5}
        />
        <line x1="11" y1="14" x2="27" y2="14" className="stroke-red-500 dark:stroke-red-400" strokeWidth={1.8} />
        <line x1="11" y1="19" x2="27" y2="19" className="stroke-zinc-300 dark:stroke-zinc-600" strokeWidth={1.2} />
        <line x1="11" y1="23" x2="27" y2="23" className="stroke-zinc-300 dark:stroke-zinc-600" strokeWidth={1.2} />
        <line x1="11" y1="27" x2="21" y2="27" className="stroke-zinc-300 dark:stroke-zinc-600" strokeWidth={1.2} />
      </svg>
    </div>
  );
}

export function FishBoatIcon({ className = "" }: IconProps) {
  return (
    <div className={`${BADGE} ${className}`}>
      <svg width={40} height={40} viewBox="0 0 40 40" role="img" aria-hidden="true">
        <path
          d="M 6 24 h 28 l -4 8 h -20 Z"
          className="fill-sky-50 stroke-sky-500 dark:fill-sky-950 dark:stroke-sky-400"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <line x1="20" y1="24" x2="20" y2="8" className="stroke-sky-600 dark:stroke-sky-300" strokeWidth={1.5} />
        <path
          d="M 20 9 L 30 21 L 20 21 Z"
          className="fill-sky-100 stroke-sky-500 dark:fill-sky-900 dark:stroke-sky-300"
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
        <path
          d="M 4 30 Q 8 27 12 30 Q 16 33 20 30 Q 24 27 28 30 Q 32 33 36 30"
          fill="none"
          className="stroke-sky-400 dark:stroke-sky-500"
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export function HandshakeIcon({ className = "" }: IconProps) {
  return (
    <div className={`${BADGE} ${className}`}>
      <svg width={40} height={40} viewBox="0 0 40 40" role="img" aria-hidden="true">
        <path
          d="M 4 20 L 15 14 L 20 17 L 15 22 Z"
          className="fill-blue-50 stroke-blue-500 dark:fill-blue-950 dark:stroke-blue-400"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <path
          d="M 36 20 L 25 14 L 20 17 L 25 22 Z"
          className="fill-rose-50 stroke-rose-500 dark:fill-rose-950 dark:stroke-rose-400"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <circle
          cx="20"
          cy="18"
          r="3"
          className="fill-zinc-100 stroke-zinc-400 dark:fill-zinc-800 dark:stroke-zinc-500"
          strokeWidth={1.2}
        />
        <line x1="6" y1="27" x2="34" y2="27" className="stroke-zinc-300 dark:stroke-zinc-600" strokeWidth={1.2} />
      </svg>
    </div>
  );
}

export function TrendChartIcon({ className = "" }: IconProps) {
  return (
    <div className={`${BADGE} ${className}`}>
      <svg width={40} height={40} viewBox="0 0 40 40" role="img" aria-hidden="true">
        <polyline
          points="8,28 15,20 21,24 32,10"
          fill="none"
          className="stroke-blue-500 dark:stroke-blue-400"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polyline points="25,10 32,10 32,17" fill="none" className="stroke-blue-500 dark:stroke-blue-400" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="8" cy="28" r="1.8" className="fill-blue-600 dark:fill-blue-300" />
        <circle cx="15" cy="20" r="1.8" className="fill-blue-600 dark:fill-blue-300" />
        <circle cx="21" cy="24" r="1.8" className="fill-blue-600 dark:fill-blue-300" />
        <line x1="6" y1="32" x2="34" y2="32" className="stroke-zinc-300 dark:stroke-zinc-600" strokeWidth={1.2} />
      </svg>
    </div>
  );
}

export function HourglassIcon({ className = "" }: IconProps) {
  return (
    <div className={`${BADGE} ${className}`}>
      <svg width={40} height={40} viewBox="0 0 40 40" role="img" aria-hidden="true">
        <line x1="11" y1="6" x2="29" y2="6" className="stroke-amber-500 dark:stroke-amber-400" strokeWidth={2} strokeLinecap="round" />
        <line x1="11" y1="34" x2="29" y2="34" className="stroke-amber-500 dark:stroke-amber-400" strokeWidth={2} strokeLinecap="round" />
        <path
          d="M 13 6 Q 13 17 20 20 Q 27 17 27 6 Z M 13 34 Q 13 23 20 20 Q 27 23 27 34 Z"
          className="fill-amber-50 stroke-amber-500 dark:fill-amber-950 dark:stroke-amber-400"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <path
          d="M 16 9 Q 16 15 20 18 Q 24 15 24 9 Z"
          className="fill-amber-400 dark:fill-amber-500"
        />
        <path
          d="M 17 31 Q 17 25.5 20 23 Q 20 27 20 31 Z"
          className="fill-amber-400 dark:fill-amber-500"
        />
      </svg>
    </div>
  );
}

export function ContractIcon({ className = "" }: IconProps) {
  return (
    <div className={`${BADGE} ${className}`}>
      <svg width={40} height={40} viewBox="0 0 40 40" role="img" aria-hidden="true">
        <rect
          x="8"
          y="5"
          width="20"
          height="27"
          rx="2"
          className="fill-white stroke-zinc-300 dark:fill-zinc-900 dark:stroke-zinc-600"
          strokeWidth={1.5}
        />
        <line x1="12" y1="12" x2="24" y2="12" className="stroke-zinc-300 dark:stroke-zinc-600" strokeWidth={1.3} />
        <line x1="12" y1="16" x2="24" y2="16" className="stroke-zinc-300 dark:stroke-zinc-600" strokeWidth={1.3} />
        <line x1="12" y1="20" x2="20" y2="20" className="stroke-zinc-300 dark:stroke-zinc-600" strokeWidth={1.3} />
        <path
          d="M 12 26 Q 15 23 18 26 Q 21 29 24 26"
          fill="none"
          className="stroke-blue-500 dark:stroke-blue-400"
          strokeWidth={1.6}
          strokeLinecap="round"
        />
        <g transform="translate(21 18) rotate(15)">
          <path
            d="M 0 6 L 6 0 L 13 0 L 13 7 L 7 13 Z"
            className="fill-amber-100 stroke-amber-500 dark:fill-amber-950 dark:stroke-amber-400"
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
          <circle cx="9.5" cy="3.5" r="1.4" className="fill-amber-500 dark:fill-amber-400" />
        </g>
      </svg>
    </div>
  );
}

export function BellCurveIcon({ className = "" }: IconProps) {
  return (
    <div className={`${BADGE} ${className}`}>
      <svg width={40} height={40} viewBox="0 0 40 40" role="img" aria-hidden="true">
        <path
          d="M 28 32 L 28 24.5 C 30 28 33 31 36 31.5 L 36 32 Z"
          className="fill-amber-200 dark:fill-amber-500/60"
        />
        <path
          d="M 4 31.5 C 10 31 13 8 20 8 C 27 8 30 31 36 31.5"
          fill="none"
          className="stroke-blue-500 dark:stroke-blue-400"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <line x1="28" y1="14" x2="28" y2="32" className="stroke-zinc-400 dark:stroke-zinc-500" strokeWidth={1.2} />
        <line x1="3" y1="32" x2="37" y2="32" className="stroke-zinc-300 dark:stroke-zinc-600" strokeWidth={1.2} />
      </svg>
    </div>
  );
}

export function BoxPlotIcon({ className = "" }: IconProps) {
  return (
    <div className={`${BADGE} ${className}`}>
      <svg width={40} height={40} viewBox="0 0 40 40" role="img" aria-hidden="true">
        <line x1="5" y1="20" x2="13" y2="20" className="stroke-zinc-400 dark:stroke-zinc-500" strokeWidth={1.5} />
        <line x1="27" y1="20" x2="33" y2="20" className="stroke-zinc-400 dark:stroke-zinc-500" strokeWidth={1.5} />
        <line x1="5" y1="15" x2="5" y2="25" className="stroke-zinc-400 dark:stroke-zinc-500" strokeWidth={1.5} />
        <line x1="33" y1="15" x2="33" y2="25" className="stroke-zinc-400 dark:stroke-zinc-500" strokeWidth={1.5} />
        <rect x="13" y="11" width="14" height="18" rx="2" className="fill-blue-50 stroke-blue-500 dark:fill-blue-950 dark:stroke-blue-400" strokeWidth={1.5} />
        <line x1="19" y1="11" x2="19" y2="29" className="stroke-blue-600 dark:stroke-blue-300" strokeWidth={2.2} />
        <circle cx="37" cy="20" r="1.8" className="fill-rose-500 dark:fill-rose-400" />
      </svg>
    </div>
  );
}

export function SpreadsheetIcon({ className = "" }: IconProps) {
  return (
    <div className={`${BADGE} ${className}`}>
      <svg width={40} height={40} viewBox="0 0 40 40" role="img" aria-hidden="true">
        <rect x="5" y="6" width="30" height="28" rx="2.5" className="fill-white stroke-zinc-300 dark:fill-zinc-900 dark:stroke-zinc-600" strokeWidth={1.2} />
        <path d="M 7.5 6 H 32.5 A 2.5 2.5 0 0 1 35 8.5 V 13 H 5 V 8.5 A 2.5 2.5 0 0 1 7.5 6 Z" className="fill-[#00274C] dark:fill-[#FFCB05]" />
        <line x1="5" y1="20" x2="35" y2="20" className="stroke-zinc-300 dark:stroke-zinc-600" strokeWidth={1} />
        <line x1="5" y1="27" x2="35" y2="27" className="stroke-zinc-300 dark:stroke-zinc-600" strokeWidth={1} />
        <line x1="15" y1="13" x2="15" y2="34" className="stroke-zinc-300 dark:stroke-zinc-600" strokeWidth={1} />
        <line x1="25" y1="13" x2="25" y2="34" className="stroke-zinc-300 dark:stroke-zinc-600" strokeWidth={1} />
        <rect x="15.6" y="20.6" width="9.2" height="6.2" className="fill-[#FFCB05]/50 stroke-[#00274C] dark:fill-[#FFCB05]/20 dark:stroke-[#FFCB05]" strokeWidth={1.4} />
      </svg>
    </div>
  );
}

// Card icon for each DB-backed game/simulation, keyed by slug.
export const GAME_ICONS: Record<string, ComponentType<IconProps>> = {
  "dice-simulator": DiceIcon,
  "random-babies": BabyFaceIcon,
  "prisoners-dilemma": HandshakeIcon,
  "optimal-stopping": HourglassIcon,
  "beer-game": BeerMugIcon,
  newsvendor: NewspaperIcon,
  "newsvendor-solo": NewspaperIcon,
  forecasting: TrendChartIcon,
  "forecast-and-reorder": TrendChartIcon,
  "fish-banks": FishBoatIcon,
  "fish-banks-solo": FishBoatIcon,
  "negotiation-game": ContractIcon,
};
