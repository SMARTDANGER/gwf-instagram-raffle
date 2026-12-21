export interface Participant {
  id: string;
  username: string;
  comment: string;
  timestamp?: string;
  source?: "api" | "paste" | "csv" | "json";
  /** Checked when verifying winner */
  likedVerified?: boolean;
  followVerified?: boolean;
}

export interface WinnerRecord {
  id: string;
  participant: Participant;
  type: "asıl" | "yedek";
  drawnAt: string;
  likedVerified: boolean;
  followVerified: boolean;
  rejected?: boolean;
  rejectionReason?: string;
}

export interface RaffleSettings {
  title: string;
  prize: string;
  dedupeByUser: boolean;
  spinDurationMs: number;
  soundEnabled: boolean;
  removeWinnerFromPool: boolean;
  hostHandle: string;
}

export interface FetchCommentsResponse {
  ok: boolean;
  mode: "graph_api" | "manual_required" | "error";
  shortcode?: string;
  postUrl?: string;
  comments: Participant[];
  message: string;
  hint?: string;
  /** Username of the connected Instagram account (post owner) */
  ownerUsername?: string;
}
