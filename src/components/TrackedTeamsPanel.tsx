import React, { useState } from 'react';
import { Bot, Plus, Search, Star, X } from 'lucide-react';

interface TrackedTeamsPanelProps {
  trackedTeams: string[];
  onAddTeam: (team: string) => void;
  onRemoveTeam: (team: string) => void;
  onBriefingTeams: () => void;
  onFilterMatchesByTeams: () => void;
}

const SUGGESTED_CLUBS = [
  'PSG',
  'Olympique de Marseille',
  'AS Monaco',
  'Olympique Lyonnais',
  'Real Madrid',
  'Arsenal',
  'FC Barcelone',
  'Liverpool',
];

export const TrackedTeamsPanel: React.FC<TrackedTeamsPanelProps> = ({
  trackedTeams,
  onAddTeam,
  onRemoveTeam,
  onBriefingTeams,
  onFilterMatchesByTeams,
}) => {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = input.trim();
    if (!cleaned) return;
    onAddTeam(cleaned);
    setInput('');
  };

  const remainingSuggestions = SUGGESTED_CLUBS.filter(
    (s) => !trackedTeams.some((t) => t.toLowerCase() === s.toLowerCase())
  );

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white">
      <div className="border-b border-zinc-200 px-4 py-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-zinc-950">
              Mes clubs suivis
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Suivez vos équipes favorites pour recevoir leurs pronostics 1X2 et statistiques en priorité.
            </p>
          </div>

          {trackedTeams.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onFilterMatchesByTeams}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-900 transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Voir leurs matchs</span>
              </button>
              <button
                type="button"
                onClick={onBriefingTeams}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                <Bot className="h-3.5 w-3.5" />
                <span>Briefing 1X2</span>
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ajouter un club (ex: Lens, Bayern Munich, Inter)..."
            aria-label="Ajouter un club de football"
            className="min-h-[44px] flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Ajouter</span>
          </button>
        </form>
      </div>

      {/* Followed Clubs List */}
      <div className="divide-y divide-zinc-100">
        {trackedTeams.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-semibold text-zinc-950">Aucun club suivi.</p>
            <p className="mt-1 text-xs text-zinc-500">
              Touchez l&apos;étoile sur un match ou sélectionnez un club ci-dessous.
            </p>
          </div>
        ) : (
          trackedTeams.map((team) => (
            <div
              key={team}
              className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-zinc-50 sm:px-6"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Star className="h-4 w-4 shrink-0 fill-emerald-600 text-emerald-600" />
                <span className="text-sm font-semibold text-zinc-950 truncate">{team}</span>
              </div>
              <button
                type="button"
                onClick={() => onRemoveTeam(team)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 whitespace-nowrap shrink-0"
              >
                <X className="h-3.5 w-3.5" />
                <span>Retirer</span>
              </button>
            </div>
          ))
        )}
      </div>

      {/* Popular Clubs */}
      {remainingSuggestions.length > 0 && (
        <div className="border-t border-zinc-200 bg-zinc-50 px-4 py-4 sm:px-6">
          <p className="mb-2.5 text-xs font-semibold text-zinc-700">Clubs populaires</p>
          <div className="flex flex-wrap gap-2">
            {remainingSuggestions.map((team) => (
              <button
                key={team}
                type="button"
                onClick={() => onAddTeam(team)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:border-emerald-600 hover:text-emerald-700 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{team}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
