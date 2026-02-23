export interface GitHubIssue {
  number: number;
  title: string;
  labels: Array<{ name: string }>;
  assignee: { login: string } | null;
  comments: number;
  updated_at: string;
  pull_request?: object;
}

export type Classification =
  | "HIGH_MERGE_PROBABILITY"
  | "COMPETITIVE"
  | "HIGH_RISK";

export interface ScoredIssue {
  number: number;
  title: string;
  score: number;
  classification: Classification;
  reasons: string[];
}

export interface AnalyzeResponse {
  repo: string;
  issues: ScoredIssue[];
}

/**
 * Extra context needed for scoring that isn't on the issue itself.
 */
export interface ScoringContext {
  /** Whether the repo has had any commits in the last 60 days */
  repoActiveRecently: boolean;
}
