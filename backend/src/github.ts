import type { GitHubIssue } from "./types";

const GITHUB_API = "https://api.github.com";

/**
 * Fetch the first 50 open issues (excluding pull requests) from a public
 * GitHub repository.
 */
export async function fetchOpenIssues(
    owner: string,
    repo: string
): Promise<GitHubIssue[]> {
    const token = process.env.GITHUB_TOKEN;

    const headers: Record<string, string> = {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    // GitHub's /issues endpoint returns both issues AND pull requests.
    // We request more than 50 so we can filter out PRs and still return up to 50
    // real issues. Two pages of 50 should be plenty.
    const allIssues: GitHubIssue[] = [];
    let page = 1;

    while (allIssues.length < 50 && page <= 3) {
        const url = `${GITHUB_API}/repos/${owner}/${repo}/issues?state=open&per_page=50&page=${page}&sort=created&direction=desc`;

        const res = await fetch(url, { headers });

        if (!res.ok) {
            const body = await res.text();
            throw new Error(
                `GitHub API error ${res.status}: ${body}`
            );
        }

        const batch = (await res.json()) as GitHubIssue[];

        if (batch.length === 0) break; // no more results

        // Filter out pull requests (they have a `pull_request` key)
        for (const issue of batch) {
            if (!issue.pull_request && allIssues.length < 50) {
                allIssues.push(issue);
            }
        }

        page++;
    }

    return allIssues;
}

/**
 * Parse "owner" and "repo" from a GitHub URL.
 * Accepts formats like:
 *   https://github.com/owner/repo
 *   https://github.com/owner/repo/issues
 *   github.com/owner/repo
 *   owner/repo
 */
export function parseRepoUrl(repoUrl: string): { owner: string; repo: string } {
    // Strip trailing slashes
    const cleaned = repoUrl.replace(/\/+$/, "");

    // Try URL-style parsing first
    try {
        const url = new URL(
            cleaned.startsWith("http") ? cleaned : `https://${cleaned}`
        );
        const parts = url.pathname.split("/").filter(Boolean);

        if (parts.length >= 2) {
            return { owner: parts[0]!, repo: parts[1]! };
        }
    } catch {
        // Fall through to simple split
    }

    // owner/repo shorthand
    const parts = cleaned.split("/").filter(Boolean);
    if (parts.length >= 2) {
        return { owner: parts[parts.length - 2]!, repo: parts[parts.length - 1]! };
    }

    throw new Error(
        `Invalid repository URL: "${repoUrl}". Expected format: owner/repo or https://github.com/owner/repo`
    );
}

/**
 * Check whether the repo has had any commits in the last 60 days.
 */
export async function checkRepoActivity(
    owner: string,
    repo: string
): Promise<boolean> {
    const token = process.env.GITHUB_TOKEN;

    const headers: Record<string, string> = {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const since = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
    const url = `${GITHUB_API}/repos/${owner}/${repo}/commits?since=${since}&per_page=1`;

    try {
        const res = await fetch(url, { headers });
        if (!res.ok) return true; // default to "active" on error
        const commits = (await res.json()) as unknown[];
        return commits.length > 0;
    } catch {
        return true; // default to "active" on error
    }
}
