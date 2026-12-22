import type { CommandOutcome, ReportOwner } from '../command.js';

type Report = {
  command: string;
  owner: ReportOwner;
  outcome: CommandOutcome;
};
type Envelope = {
  ok: boolean;
  command: string;
  project: string | null;
  ticket: string | null;
  summary: string;
  results: unknown;
  next: string;
  truncated?: boolean;
  fullReport?: string;
};

export {
  type Envelope,
  type Report,
};
