/** Shapes the server sends (same as the website's). */
export interface LiveSummary {
  status: "LIVE" | "INNINGS_BREAK" | "COMPLETED" | "UPCOMING";
  battingTeamId: string | null;
  teams: { id: string; name: string; short: string; logoUrl?: string; color?: string; runs: number | null; wickets: number | null; overs: string | null }[];
  crr: number | null;
  target: number | null;
  need: { runs: number; balls: number } | null;
  lastBalls: string[];
  winProb: Record<string, number>;
  result: string | null;
  maxOvers: number;
}

export interface LiveCard {
  id: string;
  title: string;
  ballType: string;
  status: string;
  summary: LiveSummary;
  updatedAt: string;
}

export interface FeedGroup {
  key: string;
  title: string;
  mine?: boolean;
  href: string | null;
  matches: LiveCard[];
}

export interface UpcomingFixture {
  id: string;
  tournamentId: string;
  tournament: string;
  mine: boolean;
  matchNumber: number | null;
  scheduledAt: string | null;
  venue: string | null;
  home: { name: string; shortName: string; logoUrl: string | null; color: string | null };
  away: { name: string; shortName: string; logoUrl: string | null; color: string | null };
}
