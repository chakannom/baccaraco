// SPDX-License-Identifier: MIT
export type BetType = 'PLAYER' | 'BANKER' | 'TIE' | 'PLAYER_PAIR' | 'BANKER_PAIR' | 'EITHER_PAIR' | 'PERFECT_PAIR';
export interface PlayingCard {
  rank: number;
  suit: string;
}
export interface User {
  name: string;
  administrator: boolean;
  balance: number;
  joined: string;
}
export interface WagerLine {
  bet: BetType;
  stake: number;
}
export interface WagerResult extends WagerLine {
  result: string | null;
  returned: number;
}
export interface GameRound {
  id: string;
  bet: BetType | 'MULTIPLE';
  stake: number;
  wagers?: WagerResult[];
  status: 'RESERVED' | 'SETTLED' | 'CANCELLED';
  result: string | null;
  winner: string | null;
  returned: number;
  balance: number;
  player: PlayingCard[];
  banker: PlayingCard[];
  createdAt: string;
  completedAt: string | null;
}
export interface TableState {
  balance: number;
  pending: GameRound | null;
  previous: GameRound | null;
  refillAt: string;
}
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}
export interface ChipTransaction {
  id: number;
  type: string;
  change: number;
  balance: number;
  round: string | null;
  at: string;
}
export interface AdminUser extends User {
  active: boolean;
}
export interface AdminAudit {
  id: number;
  actor: string;
  subject: string;
  action: string;
  at: string;
}
export interface AdminSummary {
  accounts: number;
  rounds: number;
  reserved: number;
}
