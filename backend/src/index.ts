import { Elysia, t } from "elysia";
import { cors } from "@elysiajs/cors";
import { fetchOpenIssues, parseRepoUrl, checkRepoActivity } from "./github";
import { scoreIssue } from "./scoring";
import { analyzeIssueWithAI } from "./ai";
import type { AnalyzeResponse } from "./types";

const app = new Elysia()
    .use(cors())
    .post(
        "/analyze",
        async ({ body }): Promise<AnalyzeResponse> => {
            const { owner, repo } = parseRepoUrl(body.repoUrl);

            // Fetch issues and repo activity in parallel
            const [issues, repoActiveRecently] = await Promise.all([
                fetchOpenIssues(owner, repo),
                checkRepoActivity(owner, repo),
            ]);

            const ctx = { repoActiveRecently };

            const scored = issues
                .map((issue) => scoreIssue(issue, ctx))
                .sort((a, b) => b.score - a.score); // highest score first

            return {
                repo: `${owner}/${repo}`,
                issues: scored,
            };
        },
        {
            body: t.Object({
                repoUrl: t.String(),
            }),
        }
    )
    .post(
        "/analyze-issue",
        async ({ body }) => {
            const { owner, repo } = parseRepoUrl(body.repo);

            // Fetch the full issue details from GitHub (we need the body)
            const token = process.env.GITHUB_TOKEN;
            const headers: Record<string, string> = {
                Accept: "application/vnd.github+json",
                "X-GitHub-Api-Version": "2022-11-28",
            };
            if (token) headers.Authorization = `Bearer ${token}`;

            const res = await fetch(
                `https://api.github.com/repos/${owner}/${repo}/issues/${body.issueNumber}`,
                { headers }
            );

            if (!res.ok) {
                throw new Error(`GitHub API error ${res.status}: ${await res.text()}`);
            }

            const issue = (await res.json()) as {
                title: string;
                body: string | null;
                labels: Array<{ name: string }>;
                comments: number;
            };

            const analysis = await analyzeIssueWithAI({
                repo: `${owner}/${repo}`,
                issueNumber: body.issueNumber,
                title: issue.title,
                body: issue.body ?? "",
                labels: issue.labels.map((l) => l.name),
                comments: issue.comments,
                score: body.score,
                classification: body.classification,
            });

            return analysis;
        },
        {
            body: t.Object({
                repo: t.String(),
                issueNumber: t.Number(),
                score: t.Number(),
                classification: t.String(),
            }),
        }
    )
    .listen(3000);

console.log(`🔭 PR Radar backend running at http://localhost:${app.server?.port}`);

