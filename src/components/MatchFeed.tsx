import React, { useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Tv,
} from 'lucide-react';
import type {
  ConfidenceLevel,
  GroundingSource,
  LeagueFilter,
  MatchFilterStatus,
  MatchItem,
} from '../types.ts';

interface MatchFeedProps {
  matches: MatchItem[];
  dateLabel: string;
  summary: string;
  sources: GroundingSource[];
  loading: boolean;
  error: string | null;
  league: LeagueFilter;
  statusFilter: MatchFilterStatus;
  selectedMatchId: string | null;
  trackedTeams: string[];
  onLeagueChange: (league: LeagueFilter) => void;
  onStatusChange: (status: MatchFilterStatus) => void;
  onSearchMatches: (query: string) => void;
  onRefresh: () => void;
  onSelectForChat: (match: MatchItem) => void;
  onAnalyzeMatch: (match: MatchItem) => void;
  onToggleTrackTeam: (team: string) => void;
}

const LEAGUE_OPTIONS: Array<{ id: LeagueFilter; label: string }> = [
  { id: 'all', label: 'Toutes' },
  { id: 'Ligue 1', label: 'Ligue 1' },
  { id: 'Ligue des Champions', label: 'LDC' },
  { id: 'Premier League', label: 'Premier League' },
  { id: 'Liga', label: 'Liga' },
  { id: 'Serie A', label: 'Serie A' },
];

const STATUS_OPTIONS: Array<{ id: MatchFilterStatus; label: string }> = [
  { id: 'all', label: 'Tout' },
  { id: 'upcoming', label: 'À venir' },
  { id: 'live', label: 'En direct' },
  { id: 'finished', label: 'Terminés' },
];

function ConfidenceIndicator({
  level,
  score,
}: {
  level: ConfidenceLevel;
  score: number;
}) {
  if (level === 'Élevée') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 tabular-nums">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
        <span>Confiance {level} · {score}%</span>
      </span>
    );
  }
  if (level === 'Modérée') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-800 tabular-nums">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-amber-600" />
        <span>Confiance {level} · {score}%</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 tabular-nums">
      <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
      <span>Confiance {level} · {score}%</span>
    </span>
  );
}

const FORM_CLASS: Record<'V' | 'N' | 'D', string> = {
  V: 'bg-emerald-600 text-white',
  N: 'bg-zinc-300 text-zinc-900',
  D: 'bg-zinc-950 text-white',
};

export const MatchFeed: React.FC<MatchFeedProps> = ({
  matches,
  dateLabel,
  summary,
  sources,
  loading,
  error,
  league,
  statusFilter,
  selectedMatchId,
  trackedTeams,
  onLeagueChange,
  onStatusChange,
  onSearchMatches,
  onRefresh,
  onSelectForChat,
  onAnalyzeMatch,
  onToggleTrackTeam,
}) => {
  const [searchInput, setSearchInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchMatches(searchInput);
  };

  const normalizedTracked = new Set(trackedTeams.map((t) => t.toLowerCase()));

  const visibleMatches = matches.filter((m) => {
    if (statusFilter !== 'all' && m.status !== statusFilter) return false;
    return true;
  });

  const isTeamTracked = (team: string) => normalizedTracked.has(team.toLowerCase());

  return (
    <section className="flex flex-col rounded-2xl border border-zinc-200 bg-white">
      {/* Header & Controls */}
      <div className="border-b border-zinc-200 px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-zinc-950">
              Matchs &amp; Pronostics 1X2
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              <span>{dateLabel}</span>
              <span aria-hidden="true"> · </span>
              <span>{summary}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-900 transition-colors hover:bg-zinc-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Mettre à jour</span>
          </button>
        </div>

        {/* League Horizontal Scroller (Android Friendly) */}
        <div className="mt-4 flex flex-col gap-3">
          <div
            role="tablist"
            aria-label="Compétition"
            className="flex items-center gap-1.5 overflow-x-auto pb-1"
          >
            {LEAGUE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={league === opt.id}
                onClick={() => onLeagueChange(opt.id)}
                className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  league === opt.id
                    ? 'bg-zinc-950 text-white'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 hover:text-zinc-950'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="tablist"
              aria-label="Statut"
              className="grid grid-cols-4 gap-1 rounded-xl bg-zinc-100 p-1 sm:inline-flex"
            >
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === opt.id}
                  onClick={() => onStatusChange(opt.id)}
                  className={`min-h-[40px] rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === opt.id
                      ? 'bg-white text-zinc-950 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="relative flex w-full items-center sm:w-64">
              <Search className="pointer-events-none absolute left-3 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Équipe, affiche..."
                aria-label="Rechercher un match de football"
                className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2 pr-20 pl-9 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-emerald-600 focus:bg-white focus:outline-none sm:text-xs"
              />
              <button
                type="submit"
                disabled={loading}
                className="absolute right-1.5 min-h-[34px] rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                Chercher
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex flex-col items-start justify-between gap-3 border-b border-red-200 bg-red-50 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-start gap-2.5 text-sm text-red-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[40px] rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            Réessayer
          </button>
        </div>
      )}

      {/* Match Cards List */}
      <div className="divide-y divide-zinc-200">
        {loading ? (
          Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="space-y-3 px-4 py-5 sm:px-6">
              <div className="flex items-center justify-between">
                <div className="h-3.5 w-36 animate-pulse rounded bg-zinc-100" />
                <div className="h-3.5 w-28 animate-pulse rounded bg-zinc-100" />
              </div>
              <div className="h-5 w-3/4 animate-pulse rounded bg-zinc-200" />
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="h-11 animate-pulse rounded-xl bg-zinc-100" />
                <div className="h-11 animate-pulse rounded-xl bg-zinc-100" />
                <div className="h-11 animate-pulse rounded-xl bg-zinc-100" />
              </div>
            </div>
          ))
        ) : visibleMatches.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-zinc-950">
              Aucun match trouvé pour ce filtre.
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Modifiez la compétition ou relancez l&apos;analyse automatique sur toutes les ligues.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                onLeagueChange('all');
                onStatusChange('all');
                onSearchMatches('');
              }}
              className="mt-4 min-h-[44px] rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              Afficher toutes les compétitions
            </button>
          </div>
        ) : (
          visibleMatches.map((match) => {
            const isSelected = selectedMatchId === match.id;
            const hasScore = match.homeScore !== null && match.awayScore !== null;
            const homeFollowed = isTeamTracked(match.homeTeam);
            const awayFollowed = isTeamTracked(match.awayTeam);

            return (
              <article
                key={match.id}
                className={`px-4 py-5 transition-colors sm:px-6 ${
                  isSelected ? 'bg-emerald-50/40' : 'bg-white hover:bg-zinc-50/70'
                }`}
              >
                {/* Top Metadata Line (Zero-Pill Discipline) */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500">
                    <span className="font-semibold text-zinc-900">{match.league}</span>
                    <span aria-hidden="true">·</span>
                    {match.status === 'live' ? (
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-700 tabular-nums">
                        <Activity className="h-3.5 w-3.5" />
                        <span>En direct ({match.timeLabel})</span>
                      </span>
                    ) : match.status === 'finished' ? (
                      <span className="font-mono text-zinc-500 tabular-nums">
                        Terminé · {match.timeLabel}
                      </span>
                    ) : (
                      <span className="font-mono font-medium text-zinc-700 tabular-nums">
                        {match.timeLabel}
                      </span>
                    )}
                    {match.broadcaster && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-zinc-500">
                          <Tv className="h-3 w-3" />
                          <span>{match.broadcaster}</span>
                        </span>
                      </>
                    )}
                  </div>

                  <ConfidenceIndicator
                    level={match.confidenceLevel}
                    score={match.confidenceScore}
                  />
                </div>

                {/* Teams & Live/Estimated Score */}
                <div className="mt-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleTrackTeam(match.homeTeam)}
                        aria-label={
                          homeFollowed
                            ? `Retirer ${match.homeTeam} des favoris`
                            : `Suivre ${match.homeTeam}`
                        }
                        className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg hover:bg-zinc-100"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            homeFollowed ? 'fill-emerald-600 text-emerald-600' : 'text-zinc-300'
                          }`}
                        />
                      </button>
                      <span className="truncate font-display text-base font-bold text-zinc-950">
                        {match.homeTeam}
                      </span>
                      <div className="hidden items-center gap-0.5 sm:flex">
                        {match.stats.homeForm.map((f, i) => (
                          <span
                            key={i}
                            className={`inline-flex h-4 w-4 items-center justify-center rounded-[3px] font-mono text-[10px] font-bold ${FORM_CLASS[f]}`}
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleTrackTeam(match.awayTeam)}
                        aria-label={
                          awayFollowed
                            ? `Retirer ${match.awayTeam} des favoris`
                            : `Suivre ${match.awayTeam}`
                        }
                        className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg hover:bg-zinc-100"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            awayFollowed ? 'fill-emerald-600 text-emerald-600' : 'text-zinc-300'
                          }`}
                        />
                      </button>
                      <span className="truncate font-display text-base font-bold text-zinc-950">
                        {match.awayTeam}
                      </span>
                      <div className="hidden items-center gap-0.5 sm:flex">
                        {match.stats.awayForm.map((f, i) => (
                          <span
                            key={i}
                            className={`inline-flex h-4 w-4 items-center justify-center rounded-[3px] font-mono text-[10px] font-bold ${FORM_CLASS[f]}`}
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Score Box */}
                  <div className="text-right shrink-0">
                    {hasScore ? (
                      <div
                        className={`font-mono text-xl font-bold tabular-nums ${
                          match.status === 'live' ? 'text-emerald-700' : 'text-zinc-950'
                        }`}
                      >
                        {match.homeScore} - {match.awayScore}
                      </div>
                    ) : (
                      <div>
                        <span className="block text-[11px] font-medium text-zinc-400">
                          Score estimé
                        </span>
                        <span className="font-mono text-base font-bold text-zinc-950 tabular-nums">
                          {match.predictedScore}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* 1X2 Probabilities Matrix */}
                <div className="mt-3.5 grid grid-cols-3 gap-2">
                  {(
                    [
                      { key: '1', label: '1 · Dom.', pct: match.probabilities.home },
                      { key: 'X', label: 'X · Nul', pct: match.probabilities.draw },
                      { key: '2', label: '2 · Ext.', pct: match.probabilities.away },
                    ] as const
                  ).map((item) => {
                    const isPick = match.prediction1X2 === item.key;
                    return (
                      <div
                        key={item.key}
                        className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs tabular-nums ${
                          isPick
                            ? 'bg-emerald-600 font-semibold text-white'
                            : 'bg-zinc-100 font-medium text-zinc-700'
                        }`}
                      >
                        <span>{item.label}</span>
                        <span className="font-mono font-bold">{item.pct}%</span>
                      </div>
                    );
                  })}
                </div>

                {/* Probability Distribution Bar */}
                <div className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                  <div
                    style={{ width: `${match.probabilities.home}%` }}
                    className="bg-emerald-600"
                  />
                  <div
                    style={{ width: `${match.probabilities.draw}%` }}
                    className="bg-zinc-400"
                  />
                  <div
                    style={{ width: `${match.probabilities.away}%` }}
                    className="bg-zinc-950"
                  />
                </div>

                {/* Key Stats Line & Insight */}
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600 tabular-nums">
                  <span>
                    Double chance :{' '}
                    <strong className="font-semibold text-zinc-950">{match.doubleChance}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Buts/match :{' '}
                    <strong className="font-mono font-semibold text-zinc-950">
                      {match.stats.homeGoalsAvg} / {match.stats.awayGoalsAvg}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    +2.5 buts :{' '}
                    <strong className="font-mono font-semibold text-zinc-950">
                      {match.stats.over25Probability}%
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    BTTS :{' '}
                    <strong className="font-mono font-semibold text-zinc-950">
                      {match.stats.bttsProbability}%
                    </strong>
                  </span>
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">{match.keyInsight}</p>

                {/* Android Touch Action Row */}
                <div className="mt-3.5 grid grid-cols-2 gap-2 sm:flex sm:items-center">
                  <button
                    type="button"
                    onClick={() => onAnalyzeMatch(match)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 active:scale-[0.98] whitespace-nowrap shrink-0"
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    <span>Analyse complète</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectForChat(match)}
                    className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors active:scale-[0.98] whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50'
                    }`}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>Demander au Bot</span>
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Verified Web Sources */}
      {sources.length > 0 && (
        <div className="border-t border-zinc-200 bg-zinc-50 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500">
            <span className="font-semibold text-zinc-700">Sources vérifiées :</span>
            {sources.map((src, idx) => (
              <a
                key={src.uri}
                href={src.uri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-zinc-600 underline decoration-zinc-300 underline-offset-2 hover:text-emerald-700"
              >
                <span className="max-w-[150px] truncate">{src.title}</span>
                <ArrowUpRight className="h-3 w-3 shrink-0" />
                {idx < sources.length - 1 && (
                  <span className="ml-2 text-zinc-300 no-underline">·</span>
                )}
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
