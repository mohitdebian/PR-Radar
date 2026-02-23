const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

interface AnalyzeIssueRequest {
    repo: string;
    issueNumber: number;
    title: string;
    body: string;
    labels: string[];
    comments: number;
    score: number;
    classification: string;
}

interface AIAnalysis {
    summary: string;
    difficulty: string;
    requiredSkills: string[];
    approachSuggestion: string;
    timeEstimate: string;
    potentialChallenges: string[];
    firstSteps: string[];
}

export async function analyzeIssueWithAI(
    input: AnalyzeIssueRequest
): Promise<AIAnalysis> {
    const apiKey = process.env.OPENROUTER_API_KEY || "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";
    if (!apiKey) {
        throw new Error("OPENROUTER_API_KEY environment variable is not set");
    }

    const prompt = `You are an expert open-source contributor advisor. Analyze this GitHub issue and provide actionable guidance for someone who wants to contribute a fix or implementation.

Repository: ${input.repo}
Issue #${input.issueNumber}: ${input.title}
Labels: ${input.labels.join(", ") || "none"}
Comments: ${input.comments}
Contribution Score: ${input.score}/120 (${input.classification})

Issue Description:
${input.body || "(No description provided)"}

Respond in this exact JSON format (no markdown, no code fences, just raw JSON):
{
  "summary": "A concise 2-3 sentence summary of what this issue is about and what needs to be done",
  "difficulty": "Beginner | Intermediate | Advanced",
  "requiredSkills": ["skill1", "skill2"],
  "approachSuggestion": "A paragraph describing the recommended approach to solve this issue",
  "timeEstimate": "Estimated time to complete (e.g., '2-4 hours', '1-2 days')",
  "potentialChallenges": ["challenge1", "challenge2"],
  "firstSteps": ["step1", "step2", "step3"]
}`;

    const res = await fetch(OPENROUTER_URL, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://pr-radar.dev",
            "X-Title": "PR Radar",
        },
        body: JSON.stringify({
            model: "google/gemini-2.0-flash-001",
            messages: [{ role: "user", content: prompt }],
            temperature: 0.3,
        }),
    });

    if (!res.ok) {
        const body = await res.text();
        throw new Error(`OpenRouter API error ${res.status}: ${body}`);
    }

    const data = await res.json() as {
        choices: Array<{ message: { content: string } }>;
    };

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
        throw new Error("Empty response from AI model");
    }

    // Parse the JSON response, stripping any markdown fences the model might add
    const cleaned = content
        .replace(/```json\s*/gi, "")
        .replace(/```\s*/g, "")
        .trim();

    try {
        return JSON.parse(cleaned) as AIAnalysis;
    } catch {
        throw new Error(`Failed to parse AI response: ${cleaned.slice(0, 200)}`);
    }
}
