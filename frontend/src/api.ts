import type { AnalyzeResponse, AIAnalysis } from "./types";

export async function analyzeRepo(repoUrl: string): Promise<AnalyzeResponse> {
    const res = await fetch("/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl }),
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `Request failed with status ${res.status}`);
    }

    return res.json();
}

export async function analyzeIssue(
    repo: string,
    issueNumber: number,
    score: number,
    classification: string
): Promise<AIAnalysis> {
    const res = await fetch("/analyze-issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo, issueNumber, score, classification }),
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `Request failed with status ${res.status}`);
    }

    return res.json();
}
