import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  Shield,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { MatchAnalysis } from '../types.ts';

interface MatchAnalysisPanelProps {
  analysis: MatchAnalysis | null;
  loading: boolean;
  error: string | null;
  onRunCustomAnalysis: (params: {
    homeTeam: string;
    awayTeam: string;
    competition: string;
  }) => void;
}

const FORM_STYLE: Record<'V' | 'N' | 'D', string> = {
  V: 'bg-emerald-600 text-white',
  N: 'bg-zinc-300 text-zinc-900',
  D: 'bg-zinc-950 text-white',
};

export const MatchAnalysisPanel: React.FC<MatchAnalysisPanelProps> = ({
  analysis,
  loading,
  error,
  onRunCustomAnalysis,
}) => {
  const [homeTeam, setHomeTeam] = useState('');
  const [awayTeam, setAwayTeam] = useState('');
  const [competition, setCompetition] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!homeTeam.trim() || !awayTeam.trim() || loading) return;
    onRunCustomAnalysis({
      homeTeam: homeTeam.trim(),
      awayTeam: awayTeam.trim(),
      competition: competition.trim(),
    });
  };

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white">
      {/* Custom Football Matchup Analyzer */}
      <div className="border-b border-zinc-200 px-4 py-5 sm:px-6">
        <h2 className="font-display text-lg font-bold tracking-tight text-zinc-950">
          Analyse détaillée &amp; Pronostic 1X2
        </h2>
        <p className="mt-0.5 text-xs text-zinc-500">
          Saisissez deux équipes de football ou sélectionnez un match pour obtenir probabilités, statistiques et confiance.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label className="mb-1 block text-xs font-semibold text-zinc-700">
              Équipe Domicile (1)
            </label>
            <input
              type="text"
              value={homeTeam}
              onChange={(e) => setHomeTeam(e.target.value)}
              placeholder="ex: PSG"
              required
              className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="mb-1 block text-xs font-semibold text-zinc-700">
              Équipe Extérieure (2)
            </label>
            <input
              type="text"
              value={awayTeam}
              onChange={(e) => setAwayTeam(e.target.value)}
              placeholder="ex: Marseille"
              required
              className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-zinc-700">Compétition</label>
            <input
              type="text"
              value={competition}
              onChange={(e) => setCompetition(e.target.value)}
              placeholder="Ligue 1"
              className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              disabled={loading || !homeTeam.trim() || !awayTeam.trim()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <BarChart3 className="h-4 w-4" />
              <span>Analyser</span>
            </button>
          </div>
        </form>
      </div>

      {/* Error State */}
      {error && (
        <div className="flex items-start gap-2.5 border-b border-red-200 bg-red-50 px-4 py-4 text-sm text-red-900 sm:px-6">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Body */}
      {loading ? (
        <div className="space-y-4 px-4 py-8 sm:px-6">
          <div className="h-6 w-2/3 animate-pulse rounded bg-zinc-200" />
          <div className="grid grid-cols-3 gap-2">
            <div className="h-12 animate-pulse rounded-xl bg-zinc-100" />
            <div className="h-12 animate-pulse rounded-xl bg-zinc-100" />
            <div className="h-12 animate-pulse rounded-xl bg-zinc-100" />
          </div>
          <div className="h-24 animate-pulse rounded-xl bg-zinc-100" />
        </div>
      ) : !analysis ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-semibold text-zinc-950">
            Aucune analyse approfondie ouverte.
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Appuyez sur &laquo;&nbsp;Analyse complète&nbsp;&raquo; sur un match ou lancez un duel ci-dessus.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-zinc-200">
          {/* Header & 1X2 Verdict */}
          <div className="px-4 py-5 sm:px-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs text-zinc-500">
                  <span className="font-semibold text-zinc-800">{analysis.competition}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="tabular-nums">{analysis.kickoffInfo}</span>
                  {analysis.venue && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span>{analysis.venue}</span>
                    </>
                  )}
                </p>
                <h3 className="mt-1 font-display text-2xl font-bold tracking-tight text-zinc-950">
                  {analysis.matchTitle}
                </h3>
              </div>

              <div className="flex items-center gap-5">
                <div>
                  <span className="block text-[11px] font-medium text-zinc-500">Pronostic 1X2</span>
                  <span className="font-mono text-xl font-bold text-emerald-700">
                    {analysis.prediction1X2} ({analysis.doubleChance})
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] font-medium text-zinc-500">Score estimé</span>
                  <span className="font-mono text-xl font-bold text-zinc-950 tabular-nums">
                    {analysis.predictedScore}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] font-medium text-zinc-500">Confiance</span>
                  <span className="inline-flex items-center gap-1 text-sm font-bold text-emerald-700 tabular-nums">
                    <ShieldCheck className="h-4 w-4" />
                    <span>
                      {analysis.confidence} ({analysis.confidenceScore}%)
                    </span>
                  </span>
                </div>
              </div>
            </div>

            {/* 1X2 Probability Cards + Bar */}
            <div className="mt-5 grid grid-cols-3 gap-2">
              <div
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs tabular-nums ${
                  analysis.prediction1X2 === '1'
                    ? 'bg-emerald-600 font-semibold text-white'
                    : 'bg-zinc-100 font-medium text-zinc-800'
                }`}
              >
                <span>1 · Domicile</span>
                <span className="font-mono text-sm font-bold">{analysis.probabilities.home}%</span>
              </div>
              <div
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs tabular-nums ${
                  analysis.prediction1X2 === 'X'
                    ? 'bg-emerald-600 font-semibold text-white'
                    : 'bg-zinc-100 font-medium text-zinc-800'
                }`}
              >
                <span>X · Nul</span>
                <span className="font-mono text-sm font-bold">{analysis.probabilities.draw}%</span>
              </div>
              <div
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs tabular-nums ${
                  analysis.prediction1X2 === '2'
                    ? 'bg-emerald-600 font-semibold text-white'
                    : 'bg-zinc-100 font-medium text-zinc-800'
                }`}
              >
                <span>2 · Extérieur</span>
                <span className="font-mono text-sm font-bold">{analysis.probabilities.away}%</span>
              </div>
            </div>

            <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-zinc-100">
              <div
                style={{ width: `${analysis.probabilities.home}%` }}
                className="bg-emerald-600"
              />
              <div
                style={{ width: `${analysis.probabilities.draw}%` }}
                className="bg-zinc-400"
              />
              <div
                style={{ width: `${analysis.probabilities.away}%` }}
                className="bg-zinc-950"
              />
            </div>

            <p className="mt-4 text-sm leading-relaxed text-zinc-700">{analysis.summary}</p>
          </div>

          {/* Football Stats & Recent Form */}
          <div className="grid grid-cols-2 gap-4 px-4 py-5 sm:grid-cols-4 sm:px-6 tabular-nums">
            <div>
              <span className="block text-xs text-zinc-500">Moy. buts (Dom / Ext)</span>
              <span className="mt-0.5 block font-mono text-base font-bold text-zinc-950">
                {analysis.homeGoalsAvg} / {analysis.awayGoalsAvg}
              </span>
            </div>
            <div>
              <span className="block text-xs text-zinc-500">Plus de 2.5 buts</span>
              <span className="mt-0.5 block font-mono text-base font-bold text-zinc-950">
                {analysis.over25Probability}%
              </span>
            </div>
            <div>
              <span className="block text-xs text-zinc-500">Les 2 marquent (BTTS)</span>
              <span className="mt-0.5 block font-mono text-base font-bold text-zinc-950">
                {analysis.bttsProbability}%
              </span>
            </div>
            <div>
              <span className="block text-xs text-zinc-500">Double chance</span>
              <span className="mt-0.5 block font-mono text-base font-bold text-emerald-700">
                {analysis.doubleChance}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 px-4 py-4 sm:grid-cols-2 sm:px-6">
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs font-semibold text-zinc-700">Forme Domicile</span>
              <div className="flex items-center gap-1.5">
                {analysis.homeForm.map((res, idx) => (
                  <span
                    key={idx}
                    className={`inline-flex h-6 w-6 items-center justify-center rounded font-mono text-xs font-bold ${
                      FORM_STYLE[res] ?? 'bg-zinc-200 text-zinc-900'
                    }`}
                  >
                    {res}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="text-xs font-semibold text-zinc-700">Forme Extérieur</span>
              <div className="flex items-center gap-1.5">
                {analysis.awayForm.map((res, idx) => (
                  <span
                    key={idx}
                    className={`inline-flex h-6 w-6 items-center justify-center rounded font-mono text-xs font-bold ${
                      FORM_STYLE[res] ?? 'bg-zinc-200 text-zinc-900'
                    }`}
                  >
                    {res}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Key Tactical Factors */}
          {analysis.keyFactors.length > 0 && (
            <div className="px-4 py-5 sm:px-6">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold text-zinc-950">
                <Shield className="h-4 w-4 text-emerald-600" />
                <span>Clés tactiques &amp; statistiques</span>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {analysis.keyFactors.map((factor, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-zinc-950">{factor.title}</span>
                      <span className="text-[11px] font-semibold text-emerald-700">
                        {factor.impact === 'home'
                          ? 'Avantage 1'
                          : factor.impact === 'away'
                            ? 'Avantage 2'
                            : 'Neutre'}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-zinc-600">{factor.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Players to Watch */}
          {analysis.playersToWatch.length > 0 && (
            <div className="px-4 py-5 sm:px-6">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold text-zinc-950">
                <Users className="h-4 w-4 text-emerald-600" />
                <span>Joueurs décisifs &amp; absences</span>
              </div>
              <div className="divide-y divide-zinc-100">
                {analysis.playersToWatch.map((p, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="text-sm font-semibold text-zinc-950">
                      <span>{p.name}</span>
                      <span className="mx-1.5 text-zinc-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-normal text-zinc-500">{p.team}</span>
                    </div>
                    <p className="text-xs text-zinc-600">{p.note}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Grounded Sources */}
          {analysis.sources.length > 0 && (
            <div className="bg-zinc-50 px-4 py-3 sm:px-6">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500">
                <span className="font-semibold text-zinc-700">Sources :</span>
                {analysis.sources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-zinc-600 underline decoration-zinc-300 underline-offset-2 hover:text-emerald-700"
                  >
                    <span className="max-w-[150px] truncate">{src.title}</span>
                    <ArrowUpRight className="h-3 w-3 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
