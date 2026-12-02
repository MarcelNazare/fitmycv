import { getSession } from "@/lib/get-session";
import { requirePremium } from "@/lib/paywall";
import { GoogleGenAI } from "@google/genai";

const SYSTEM_PROMPT = `You are a LinkedIn outreach specialist. Given a candidate's CV and a job they're interested in, generate a compelling LinkedIn connection request message.

The message MUST be under 300 characters (LinkedIn connection request limit).

Structure: Hook (company challenge or initiative) + Proof (candidate's relevant achievement) + Proposal (brief conversation).

Return ONLY valid JSON:
{
  "message": "The 300-char connection message",
  "characterCount": 287,
  "targetRoles": ["Hiring Manager", "Engineering Lead"],
  "alternateMessages": [
    "A different version of the message with a different angle"
  ]
}

Rules:
- Message MUST be under 300 characters — count carefully
- Open with something specific about the company (not generic)
- Include one concrete metric or achievement from the candidate
- End with a soft ask ("would love to chat" or "happy to share insights")
- Tone: confident, specific, direct — not salesy
- Generate 2 alternate versions with different hooks
- targetRoles: suggest 2-3 roles at the company worth reaching out to
- Return ONLY the JSON object`;

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing from environment variables");
  }
  return new GoogleGenAI({ apiKey });
}

export async function POST(request) {
  try {
    const session = await getSession(request);
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const paywallResponse = requirePremium(session);
    if (paywallResponse) return paywallResponse;

    const { tailoredCV, jobData, companyBrief } = await request.json();

    if (!tailoredCV || !jobData) {
      return Response.json(
        { error: "Tailored CV and job data are required" },
        { status: 400 }
      );
    }

    const companyContext = companyBrief
      ? `\nCompany Info: ${companyBrief.summary || ""}\nChallenges: ${(companyBrief.challenges || []).join(", ")}\nRecent News: ${(companyBrief.recentNews || []).map((n) => n.title).join(", ")}`
      : "";

    const userMessage = `## Candidate Summary
Name: ${tailoredCV.basics?.name || ""}
Title: ${tailoredCV.basics?.label || ""}
Summary: ${tailoredCV.basics?.summary || ""}
Key skills: ${(tailoredCV.skills || []).map((s) => (s.skills || s.keywords || []).join(", ")).join(", ")}

## Target Job
Title: ${jobData.title || ""}
Company: ${jobData.company || ""}
${companyContext}

Generate a LinkedIn connection request message for reaching out about this role.`;

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: userMessage,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.4,
        maxOutputTokens: 1024,
        responseMimeType: "application/json",
      },
    });

    const responseText = response.text;
    if (!responseText) {
      return Response.json(
        { error: "Failed to generate outreach message" },
        { status: 500 }
      );
    }

    // Parse JSON
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return Response.json({ error: "Failed to parse response" }, { status: 500 });
    }

    const raw = JSON.parse(jsonMatch[0]);

    return Response.json({
      data: {
        message: raw.message || "",
        characterCount: (raw.message || "").length,
        targetRoles: Array.isArray(raw.targetRoles) ? raw.targetRoles : [],
        alternateMessages: Array.isArray(raw.alternateMessages) ? raw.alternateMessages : [],
      },
    });
  } catch (error) {
    console.error("LinkedIn outreach error:", error);
    return Response.json(
      { error: "Failed to generate outreach message" },
      { status: 500 }
    );
  }
}