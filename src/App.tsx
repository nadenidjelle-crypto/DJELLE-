import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Bot, RefreshCw, Star, Trophy } from 'lucide-react';
import { MatchAnalysisPanel } from './components/MatchAnalysisPanel.tsx';
import { MatchBotChat } from './components/MatchBotChat.tsx';
import { MatchFeed } from './components/MatchFeed.tsx';
import { MatchSpotlight } from './components/MatchSpotlight.tsx';
import { OfflineBanner } from './components/OfflineBanner.tsx';
import { TrackedTeamsPanel } from './components/TrackedTeamsPanel.tsx';
import type {
  ChatMessage,
  GroundingSource,
  LeagueFilter,
  MatchAnalysis,
  MatchFilterStatus,
  MatchItem,
  MatchesResponse,
} from './types.ts';

type ActiveSection = 'matches' | 'analysis' | 'teams' | 'assistant';

const STORAGE_TEAMS_KEY = 'matchbot_pro_tracked_teams_v1';
const STORAGE_CHAT_KEY = 'matchbot_pro_chat_history_v1';

function loadStoredTeams(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_TEAMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function loadStoredChat(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_CHAT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((m) => m && typeof m.text === 'string') : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('matches');

  // Matches state
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [dateLabel, setDateLabel] = useState<string>(
    new Intl.DateTimeFormat('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date())
  );
  const [summary, setSummary] = useState<string>('Analyse automatique des matchs en cours...');
  const [matchSources, setMatchSources] = useState<GroundingSource[]>([]);
  const [matchesLoading, setMatchesLoading] = useState<boolean>(true);
  const [matchesError, setMatchesError] = useState<string | null>(null);

  // Filters
  const [league, setLeague] = useState<LeagueFilter>('all');
  const [statusFilter, setStatusFilter] = useState<MatchFilterStatus>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Tracked clubs
  const [trackedTeams, setTrackedTeams] = useState<string[]>(loadStoredTeams);

  // Active match context
  const [activeMatch, setActiveMatch] = useState<MatchItem | null>(null);

  // Deep analysis state
  const [analysis, setAnalysis] = useState<MatchAnalysis | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(loadStoredChat);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TEAMS_KEY, JSON.stringify(trackedTeams));
    } catch {
      // Ignore storage quota errors
    }
  }, [trackedTeams]);

  useEffect(() => {
    try {
      const finalized = chatMessages.filter((m) => !m.isStreaming);
      localStorage.setItem(STORAGE_CHAT_KEY, JSON.stringify(finalized.slice(-30)));
    } catch {
      // Ignore storage quota errors
    }
  }, [chatMessages]);

  const fetchMatches = useCallback(
    async (opts?: { league?: LeagueFilter; status?: MatchFilterStatus; query?: string }) => {
      const targetLeague = opts?.league ?? league;
      const targetStatus = opts?.status ?? statusFilter;
      const targetQuery = opts?.query !== undefined ? opts.query : searchQuery;

      setMatchesLoading(true);
      setMatchesError(null);

      try {
        const res = await fetch('/api/matches', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            league: targetLeague,
            status: targetStatus,
            query: targetQuery,
            trackedTeams,
          }),
        });

        const data = (await res.json()) as Partial<MatchesResponse> & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Impossible de charger les matchs de football.');
        }

        setMatches(Array.isArray(data.matches) ? data.matches : []);
        if (data.dateLabel) setDateLabel(data.dateLabel);
        if (data.summary) setSummary(data.summary);
        setMatchSources(Array.isArray(data.sources) ? data.sources : []);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Erreur réseau lors du chargement des matchs.';
        setMatchesError(message);
      } finally {
        setMatchesLoading(false);
      }
    },
    [league, statusFilter, searchQuery, trackedTeams]
  );

  useEffect(() => {
    void fetchMatches({ league: 'all', status: 'all', query: '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLeagueChange = (nextLeague: LeagueFilter) => {
    setLeague(nextLeague);
    void fetchMatches({ league: nextLeague, status: statusFilter, query: searchQuery });
  };

  const handleStatusChange = (nextStatus: MatchFilterStatus) => {
    setStatusFilter(nextStatus);
    void fetchMatches({ league, status: nextStatus, query: searchQuery });
  };

  const handleSearchMatches = (query: string) => {
    setSearchQuery(query);
    void fetchMatches({ league, status: statusFilter, query });
  };

  const handleToggleTrackTeam = (team: string) => {
    setTrackedTeams((prev) => {
      const exists = prev.some((t) => t.toLowerCase() === team.toLowerCase());
      if (exists) {
        return prev.filter((t) => t.toLowerCase() !== team.toLowerCase());
      }
      return [...prev, team];
    });
  };

  const handleRemoveTeam = (team: string) => {
    setTrackedTeams((prev) => prev.filter((t) => t.toLowerCase() !== team.toLowerCase()));
  };

  const handleAddTeam = (team: string) => {
    setTrackedTeams((prev) => {
      if (prev.some((t) => t.toLowerCase() === team.toLowerCase())) return prev;
      return [...prev, team];
    });
  };

  const runAnalysis = async (params: {
    homeTeam: string;
    awayTeam: string;
    competition?: string;
    timeLabel?: string;
  }) => {
    setActiveSection('analysis');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setAnalysisLoading(true);
    setAnalysisError(null);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });

      const data = (await res.json()) as MatchAnalysis & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Impossible de générer l’analyse du match.');
      }
      setAnalysis(data);
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Erreur lors de l’analyse du match.'
      );
    } finally {
      setAnalysisLoading(false);
    }
  };

  const sendChatMessage = async (text: string, focusMatchOverride?: MatchItem | null) => {
    const trimmed = text.trim();
    if (!trimmed || isStreaming) return;

    const currentFocus =
      focusMatchOverride !== undefined ? focusMatchOverride : activeMatch;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };

    const assistantId = `bot-${Date.now() + 1}`;
    const placeholderMsg: ChatMessage = {
      id: assistantId,
      role: 'model',
      text: '',
      timestamp: new Date().toISOString(),
      isStreaming: true,
    };

    const historyForApi = [...chatMessages, userMsg].map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setChatMessages((prev) => [...prev, userMsg, placeholderMsg]);
    setIsStreaming(true);

    const processEventBlock = (rawEvent: string) => {
      const line = rawEvent.split('\n').find((l) => l.startsWith('data: '));
      if (!line) return;
      const jsonStr = line.slice(6).trim();
      if (!jsonStr) return;

      try {
        const payload = JSON.parse(jsonStr) as {
          type: 'chunk' | 'sources' | 'done' | 'error';
          text?: string;
          sources?: GroundingSource[];
          error?: string;
        };

        if (payload.type === 'chunk' && payload.text) {
          setChatMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, text: m.text + payload.text } : m
            )
          );
        } else if (payload.type === 'sources' && payload.sources) {
          setChatMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, sources: payload.sources } : m
            )
          );
        } else if (payload.type === 'error') {
          setChatMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    error: payload.error || 'Une erreur est survenue.',
                    isStreaming: false,
                  }
                : m
            )
          );
        } else if (payload.type === 'done') {
          setChatMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, isStreaming: false } : m))
          );
        }
      } catch {
        // Ignore partial or malformed SSE lines
      }
    };

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyForApi,
          activeMatch: currentFocus,
          trackedTeams,
        }),
      });

      if (!res.ok || !res.body) {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(
          (errPayload as { error?: string }).error || 'Erreur de communication avec MATCH BOT PRO.'
        );
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          if (buffer.trim()) {
            processEventBlock(buffer);
          }
          break;
        }
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const rawEvent of events) {
          processEventBlock(rawEvent);
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Impossible de joindre MATCH BOT PRO.';
      setChatMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, error: msg, isStreaming: false } : m
        )
      );
    } finally {
      setIsStreaming(false);
      setChatMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? { ...m, isStreaming: false } : m))
      );
    }
  };

  const handleSelectForChat = (match: MatchItem) => {
    setActiveMatch(match);
    if (window.innerWidth < 1024) {
      setActiveSection('assistant');
    }
    void sendChatMessage(
      `Analyse détaillée pour ${match.homeTeam} vs ${match.awayTeam} (${match.league}) : compositions probables, blessés et validation du pronostic ${match.prediction1X2}.`,
      match
    );
  };

  const handleAnalyzeMatch = (match: MatchItem) => {
    setActiveMatch(match);
    void runAnalysis({
      homeTeam: match.homeTeam,
      awayTeam: match.awayTeam,
      competition: match.league,
      timeLabel: match.timeLabel,
    });
  };

  const handleBriefingTeams = () => {
    if (trackedTeams.length === 0) return;
    if (window.innerWidth < 1024) {
      setActiveSection('assistant');
    }
    void sendChatMessage(
      `Fais-moi le briefing 1X2 et la forme actuelle de mes clubs suivis : ${trackedTeams.join(', ')}.`,
      null
    );
  };

  const handleFilterMatchesByTeams = () => {
    if (trackedTeams.length === 0) return;
    const query = trackedTeams.join(', ');
    setActiveSection('matches');
    setSearchQuery(query);
    void fetchMatches({ league: 'all', status: 'all', query });
  };

  const highConfidenceCount = matches.filter((m) => m.confidenceLevel === 'Élevée').length;
  const avgOver25 =
    matches.length > 0
      ? Math.round(
          matches.reduce((acc, m) => acc + (m.stats?.over25Probability ?? 50), 0) /
            matches.length
        )
      : 0;

  const navItems: Array<{ id: ActiveSection; label: string }> = [
    { id: 'matches', label: 'Matchs 1X2' },
    { id: 'analysis', label: 'Analyse' },
    { id: 'teams', label: 'Mes clubs' },
    { id: 'assistant', label: 'Bot Pro' },
  ];

  const mobileTabs: Array<{
    id: ActiveSection;
    label: string;
    icon: typeof Trophy;
  }> = [
    { id: 'matches', label: 'Matchs', icon: Trophy },
    { id: 'analysis', label: 'Analyse', icon: BarChart3 },
    { id: 'teams', label: 'Clubs', icon: Star },
    { id: 'assistant', label: 'Bot Pro', icon: Bot },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-950 pb-16 lg:pb-0">
      {/* Compact Sticky Top Bar on Mobile (48px) / 3-Zone Header on Desktop */}
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950 text-white">
        <div className="mx-auto flex h-12 max-w-[1400px] items-center justify-between gap-8 px-4 sm:px-6 lg:h-16 lg:px-8">
          {/* Zone 1: Wordmark */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('matches');
            }}
            className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 lg:text-xl"
          >
            MATCH BOT <span className="text-emerald-500">PRO</span>
          </a>

          {/* Zone 2: Desktop Single-Line Nav Links */}
          <nav
            aria-label="Navigation principale"
            className="hidden lg:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`border-b-2 py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-emerald-500 text-white'
                      : 'border-transparent text-zinc-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => void fetchMatches()}
              disabled={matchesLoading}
              aria-label="Actualiser les matchs"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${matchesLoading ? 'animate-spin' : ''}`} />
              <span>Actualiser</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-3 py-4 sm:px-6 lg:px-8 lg:py-6">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Primary Left Column */}
          <div
            className={`space-y-5 lg:col-span-7 ${
              activeSection === 'assistant' ? 'hidden lg:block' : 'block'
            }`}
          >
            {activeSection === 'matches' && (
              <>
                <MatchSpotlight
                  dateLabel={dateLabel}
                  totalCount={matches.length}
                  highConfidenceCount={highConfidenceCount}
                  avgOver25={avgOver25}
                  onOpenCustomAnalysis={() => setActiveSection('analysis')}
                />
                <MatchFeed
                  matches={matches}
                  dateLabel={dateLabel}
                  summary={summary}
                  sources={matchSources}
                  loading={matchesLoading}
                  error={matchesError}
                  league={league}
                  statusFilter={statusFilter}
                  selectedMatchId={activeMatch?.id ?? null}
                  trackedTeams={trackedTeams}
                  onLeagueChange={handleLeagueChange}
                  onStatusChange={handleStatusChange}
                  onSearchMatches={handleSearchMatches}
                  onRefresh={() => void fetchMatches()}
                  onSelectForChat={handleSelectForChat}
                  onAnalyzeMatch={handleAnalyzeMatch}
                  onToggleTrackTeam={handleToggleTrackTeam}
                />
              </>
            )}

            {activeSection === 'analysis' && (
              <MatchAnalysisPanel
                analysis={analysis}
                loading={analysisLoading}
                error={analysisError}
                onRunCustomAnalysis={(params) => void runAnalysis(params)}
              />
            )}

            {activeSection === 'teams' && (
              <TrackedTeamsPanel
                trackedTeams={trackedTeams}
                onAddTeam={handleAddTeam}
                onRemoveTeam={handleRemoveTeam}
                onBriefingTeams={handleBriefingTeams}
                onFilterMatchesByTeams={handleFilterMatchesByTeams}
              />
            )}

            {activeSection === 'assistant' && (
              <MatchFeed
                matches={matches}
                dateLabel={dateLabel}
                summary={summary}
                sources={matchSources}
                loading={matchesLoading}
                error={matchesError}
                league={league}
                statusFilter={statusFilter}
                selectedMatchId={activeMatch?.id ?? null}
                trackedTeams={trackedTeams}
                onLeagueChange={handleLeagueChange}
                onStatusChange={handleStatusChange}
                onSearchMatches={handleSearchMatches}
                onRefresh={() => void fetchMatches()}
                onSelectForChat={handleSelectForChat}
                onAnalyzeMatch={handleAnalyzeMatch}
                onToggleTrackTeam={handleToggleTrackTeam}
              />
            )}
          </div>

          {/* Right Companion Column: MATCH BOT PRO Chat */}
          <div
            className={`lg:col-span-5 ${
              activeSection === 'assistant' ? 'block' : 'hidden lg:block'
            }`}
          >
            <MatchBotChat
              messages={chatMessages}
              isStreaming={isStreaming}
              activeMatch={activeMatch}
              onClearActiveMatch={() => setActiveMatch(null)}
              onSendMessage={(text) => void sendChatMessage(text)}
              onClearChat={() => {
                setChatMessages([]);
                localStorage.removeItem(STORAGE_CHAT_KEY);
              }}
            />
          </div>
        </div>
      </main>

      {/* Desktop Minimal Footer */}
      <footer className="hidden border-t border-zinc-200 bg-white lg:block">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-8 py-4 text-xs text-zinc-500">
          <span>MATCH BOT PRO · Analyses et pronostics 1X2 football</span>
          <span>Estimations statistiques basées sur les données récentes</span>
        </div>
      </footer>

      <OfflineBanner />

      {/* Android Bottom Tab Bar (Fixed <= 56px + safe area) */}
      <nav
        aria-label="Navigation mobile"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-zinc-200 bg-white/95 backdrop-blur-md pb-safe lg:hidden"
      >
        <div className="grid h-14 grid-cols-4 items-center">
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveSection(tab.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex min-h-[44px] flex-col items-center justify-center transition-colors ${
                  isActive ? 'text-emerald-700' : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="mt-0.5 text-[11px] font-semibold tracking-tight">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
