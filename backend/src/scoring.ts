import type { GitHubIssue, Classification, ScoredIssue, ScoringContext } from "./types";

/**
 * Compute a contribution-viability score for a GitHub issue.
 *
 * Base score: 70 (clamped to 0–100)
 *
 * Positive signals:
 *   +15  label "good first issue"
 *   +10  label "help wanted"
 *   +10  comments <= 5     (low noise)
 *    +5  updated within last 30 days
 *    +5  no assignee
 *    +5  no linked PR  (proxy: pull_request field absent)
 *
 * Negative signals:
 *   -40  has open PR (pull_request field present — item is a PR in disguise)
 *   -25  has assignee
 *   -20  comments > 20
 *   -15  comments 10–20
 *   -30  last update > 180 days
 *   -20  label "blocked"
 *   -15  label "discussion"
 *   -10  repo had no commits in last 60 days
 */
export function scoreIssue(
    issue: GitHubIssue,
    ctx: ScoringContext
): ScoredIssue {
    let score = 70;
    const reasons: string[] = [];

    const labelNames = issue.labels.map((l) => l.name.toLowerCase());
    const daysSinceUpdate = Math.floor(
        (Date.now() - new Date(issue.updated_at).getTime()) / (1000 * 60 * 60 * 24)
    );

    // ── Positive signals ──────────────────────────────────────────────

    if (labelNames.includes("good first issue")) {
        score += 15;
        reasons.push('Label "good first issue" (+15)');
    }

    if (labelNames.includes("help wanted")) {
        score += 10;
        reasons.push('Label "help wanted" (+10)');
    }

    if (issue.comments <= 5) {
        score += 10;
        reasons.push(`Low comment count: ${issue.comments} (+10)`);
    }

    if (daysSinceUpdate <= 30) {
        score += 5;
        reasons.push("Updated within last 30 days (+5)");
    }

    if (!issue.assignee) {
        score += 5;
        reasons.push("No assignee (+5)");
    }

    if (!issue.pull_request) {
        score += 5;
        reasons.push("No linked PR (+5)");
    }

    // ── Negative signals ──────────────────────────────────────────────

    if (issue.pull_request) {
        score -= 40;
        reasons.push("Has open PR (-40)");
    }

    if (issue.assignee) {
        score -= 25;
        reasons.push("Has assignee (-25)");
    }

    if (issue.comments > 20) {
        score -= 20;
        reasons.push(`High comment count: ${issue.comments} (-20)`);
    } else if (issue.comments > 10) {
        score -= 15;
        reasons.push(`Moderate comment count: ${issue.comments} (-15)`);
    }

    if (daysSinceUpdate > 180) {
        score -= 30;
        reasons.push(`Stale: not updated in ${daysSinceUpdate} days (-30)`);
    }

    if (labelNames.includes("blocked")) {
        score -= 20;
        reasons.push('Label "blocked" (-20)');
    }

    if (labelNames.includes("discussion")) {
        score -= 15;
        reasons.push('Label "discussion" (-15)');
    }

    if (!ctx.repoActiveRecently) {
        score -= 10;
        reasons.push("Repo inactive: no commits in last 60 days (-10)");
    }

    // ── Clamp & classify ──────────────────────────────────────────────

    score = Math.max(0, Math.min(100, score));

    return {
        number: issue.number,
        title: issue.title,
        score,
        classification: classify(score),
        reasons,
    };
}

function classify(score: number): Classification {
    if (score >= 75) return "HIGH_MERGE_PROBABILITY";
    if (score >= 50) return "COMPETITIVE";
    return "HIGH_RISK";
}
