export type LeagueFilter =
  | 'all'
  | 'Ligue 1'
  | 'Ligue des Champions'
  | 'Premier League'
  | 'Liga'
  | 'Serie A';

export type MatchStatus = 'live' | 'upcoming' | 'finished';

export type MatchFilterStatus = 'all' | MatchStatus;

export type Prediction1X2 = '1' | 'X' | '2';

export type ConfidenceLevel = 'Élevée' | 'Modérée' | 'Faible';

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface FootballMatchStats {
  homeForm: Array<'V' | 'N' | 'D'>;
  awayForm: Array<'V' | 'N' | 'D'>;
  homeGoalsAvg: string;
  awayGoalsAvg: string;
  bttsProbability: number;
  over25Probability: number;
}

export interface MatchItem {
  id: string;
  league: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: string | null;
  awayScore: string | null;
  status: MatchStatus;
  timeLabel: string;
  venue?: string;
  broadcaster?: string;
  prediction1X2: Prediction1X2;
  doubleChance: '1X' | 'X2' | '12';
  predictedScore: string;
  probabilities: {
    home: number;
    draw: number;
    away: number;
  };
  confidenceLevel: ConfidenceLevel;
  confidenceScore: number;
  stats: FootballMatchStats;
  keyInsight: string;
}

export interface MatchesResponse {
  matches: MatchItem[];
  dateLabel: string;
  summary: string;
  sources: GroundingSource[];
  grounded?: boolean;
}

export interface KeyFactor {
  title: string;
  impact: 'home' | 'away' | 'neutral';
  detail: string;
}

export interface PlayerWatch {
  name: string;
  team: string;
  note: string;
}

export interface MatchAnalysis {
  matchTitle: string;
  competition: string;
  kickoffInfo: string;
  venue: string;
  prediction1X2: Prediction1X2;
  doubleChance: '1X' | 'X2' | '12';
  probabilities: {
    home: number;
    draw: number;
    away: number;
  };
  predictedScore: string;
  confidence: ConfidenceLevel;
  confidenceScore: number;
  bttsProbability: number;
  over25Probability: number;
  homeGoalsAvg: string;
  awayGoalsAvg: string;
  summary: string;
  keyFactors: KeyFactor[];
  homeForm: Array<'V' | 'N' | 'D'>;
  awayForm: Array<'V' | 'N' | 'D'>;
  playersToWatch: PlayerWatch[];
  sources: GroundingSource[];
  grounded?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  sources?: GroundingSource[];
  grounded?: boolean;
  timestamp: string;
  isStreaming?: boolean;
  error?: string;
}
