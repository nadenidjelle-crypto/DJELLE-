import React, { useState } from 'react';
import { BarChart3, ShieldCheck } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface MatchSpotlightProps {
  dateLabel: string;
  totalCount: number;
  highConfidenceCount: number;
  avgOver25: number;
  onOpenCustomAnalysis: () => void;
}

export const MatchSpotlight: React.FC<MatchSpotlightProps> = ({
  dateLabel,
  totalCount,
  highConfidenceCount,
  avgOver25,
  onOpenCustomAnalysis,
}) => {
  const [imageError, setImageError] = useState(false);

  return (
    <section className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-950">
      {!imageError ? (
        <img
          src="/src/assets/images/match_stadium_spotlight_1796954256610.jpg"
          alt="Pelouse de football sous les projecteurs"
          referrerPolicy="no-referrer"
          onError={() => setImageError(true)}
          className="h-52 w-full object-cover object-center opacity-70 sm:h-60"
        />
      ) : (
        <div className="flex h-52 w-full items-center justify-center bg-gradient-to-br from-zinc-950 via-emerald-950 to-zinc-900 sm:h-60">
          <ShieldCheck className="h-12 w-12 text-emerald-500/40" />
        </div>
      )}

      {/* Measured Contrast Scrim */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/75 to-zinc-950/30"
      />

      {/* Foreground Content */}
      <div className="absolute inset-0 flex flex-col justify-end p-5 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-emerald-400">
              <span>{dateLabel}</span>
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">{totalCount} matchs analysés</span>
              {totalCount > 0 && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="tabular-nums">{highConfidenceCount} confiance élevée</span>
                  <span aria-hidden="true"> · </span>
                  <span className="tabular-nums">+2.5 buts moy. {avgOver25}%</span>
                </>
              )}
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-white [text-wrap:balance] sm:text-3xl">
              Pronostics 1X2 et probabilités football
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-zinc-300 sm:text-sm">
              Analyse automatique de la forme, des statistiques offensives et du niveau de confiance pour chaque affiche.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onOpenCustomAnalysis}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <BarChart3 className="h-4 w-4" />
              <span>Analyser un match</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
