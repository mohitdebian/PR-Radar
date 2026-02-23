export type Classification = "HIGH_MERGE_PROBABILITY" | "COMPETITIVE" | "HIGH_RISK";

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

export interface AIAnalysis {
    summary: string;
    difficulty: string;
    requiredSkills: string[];
    approachSuggestion: string;
    timeEstimate: string;
    potentialChallenges: string[];
    firstSteps: string[];
}
