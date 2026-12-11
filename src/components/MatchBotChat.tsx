import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Bot, Send, Trash2, X } from 'lucide-react';
import type { ChatMessage, MatchItem } from '../types.ts';
import { FormattedBotText } from './FormattedBotText.tsx';

interface MatchBotChatProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  activeMatch: MatchItem | null;
  onClearActiveMatch: () => void;
  onSendMessage: (text: string) => void;
  onClearChat: () => void;
}

const GENERAL_PROMPTS = [
  'Quels sont les pronostics 1X2 les plus fiables aujourd’hui ?',
  'Résultats et classements Ligue 1 & Ligue des Champions',
  'Matchs avec fortes probabilités de +2.5 buts ce soir',
  'Absents majeurs et compos probables des affiches du jour',
];

export const MatchBotChat: React.FC<MatchBotChatProps> = ({
  messages,
  isStreaming,
  activeMatch,
  onClearActiveMatch,
  onSendMessage,
  onClearChat,
}) => {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    onSendMessage(trimmed);
    setInput('');
  };

  const contextualPrompts = activeMatch
    ? [
        `Compositions probables et blessés pour ${activeMatch.homeTeam} vs ${activeMatch.awayTeam}`,
        `Pourquoi le pronostic ${activeMatch.prediction1X2} (${activeMatch.confidenceScore}% confiance) ?`,
        `Statistiques buts & BTTS entre ${activeMatch.homeTeam} et ${activeMatch.awayTeam}`,
        `Sur quelle chaîne TV voir ce match en France ?`,
      ]
    : GENERAL_PROMPTS;

  return (
    <aside className="flex h-[calc(100vh-10rem)] min-h-[520px] flex-col rounded-2xl border border-zinc-200 bg-white lg:sticky lg:top-6 lg:h-[calc(100vh-7.5rem)]">
      {/* Bot Header (Black & Green Accent) */}
      <div className="flex items-center justify-between gap-3 rounded-t-2xl bg-zinc-950 px-4 py-3.5 text-white sm:px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Bot className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm font-bold tracking-tight text-white truncate">
              MATCH BOT PRO
            </h2>
            <p className="text-[11px] text-zinc-400 truncate">
              Assistant pronostics 1X2 &amp; statistiques football
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearChat}
            disabled={isStreaming}
            title="Effacer la conversation"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Effacer</span>
          </button>
        )}
      </div>

      {/* Focused Match Strip */}
      {activeMatch && (
        <div className="flex items-center justify-between gap-3 border-b border-emerald-200 bg-emerald-50 px-4 py-2.5 sm:px-5">
          <div className="min-w-0 text-xs">
            <span className="font-bold text-zinc-950">
              {activeMatch.homeTeam} vs {activeMatch.awayTeam}
            </span>
            <span className="mx-1.5 text-emerald-700" aria-hidden="true">
              ·
            </span>
            <span className="font-mono font-semibold text-emerald-700 tabular-nums">
              1X2 : {activeMatch.prediction1X2} ({activeMatch.confidenceScore}%)
            </span>
          </div>
          <button
            type="button"
            onClick={onClearActiveMatch}
            aria-label="Retirer le match sélectionné"
            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-emerald-100 hover:text-zinc-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4 sm:px-5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-between py-2">
            <div>
              <p className="text-sm font-semibold text-zinc-950">
                Interrogez MATCH BOT PRO sur n&apos;importe quelle affiche.
              </p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                Obtenez instantanément un pronostic 1X2, les probabilités de victoire, les stats de buts et les absents vérifiés.
              </p>
            </div>

            <div className="mt-4 space-y-2">
              <p className="text-xs font-semibold text-zinc-600">Suggestions rapides</p>
              <div className="grid gap-2">
                {contextualPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onSendMessage(prompt)}
                    disabled={isStreaming}
                    className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-left text-xs font-medium text-zinc-800 transition-colors hover:border-emerald-600 hover:bg-emerald-50/40 hover:text-zinc-950"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[92%] rounded-2xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'bg-zinc-950 text-white text-sm leading-relaxed'
                    : 'border border-zinc-200 bg-zinc-50 text-zinc-900'
                }`}
              >
                {msg.role === 'user' ? (
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                ) : msg.error ? (
                  <p className="text-sm text-red-700">{msg.error}</p>
                ) : msg.text ? (
                  <FormattedBotText text={msg.text} />
                ) : (
                  <span className="text-xs text-zinc-500">Analyse des données en cours...</span>
                )}
              </div>

              {msg.role === 'model' && msg.sources && msg.sources.length > 0 && (
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 px-1 text-[11px] text-zinc-500">
                  <span>Sources :</span>
                  {msg.sources.map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-zinc-600 underline decoration-zinc-300 underline-offset-2 hover:text-emerald-700"
                    >
                      <span className="max-w-[140px] truncate">{src.title}</span>
                      <ArrowUpRight className="h-3 w-3 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Composer */}
      <form onSubmit={handleSubmit} className="border-t border-zinc-200 p-3.5 sm:p-4">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              activeMatch
                ? `Question sur ${activeMatch.homeTeam} - ${activeMatch.awayTeam}...`
                : 'Demander un 1X2, une compo, une stat...'
            }
            aria-label="Message pour MATCH BOT PRO"
            className="min-h-[44px] flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || isStreaming}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Envoyer</span>
          </button>
        </div>
      </form>
    </aside>
  );
};
