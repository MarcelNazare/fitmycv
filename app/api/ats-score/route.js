// app/api/ats-score/route.js
import { auth } from "@/lib/auth";
import { requirePremium } from "@/lib/paywall";
import { parseAtsResponse } from "@/utils/ats-parser";
import { GoogleGenAI } from "@google/genai";
import { headers } from "next/headers";

const SYSTEM_PROMPT = `You are an ATS (Applicant Tracking System) expert. Analyze how well a CV matches a job description.
Score each dimension 0-100. Extract keywords from job requirements/responsibilities/qualifications.
Check which keywords appear in the CV (case-insensitive). Return ONLY valid JSON, no markdown.

Return this exact JSON structure:
{
  "score": 78,
  "breakdown": { "keywords": 85, "skills": 90, "experience": 75, "sectionCompleteness": 80 },
  "keywordsMatched": ["React", "TypeScript", "Node.js"],
  "keywordsMissing": ["AWS", "Docker", "CI/CD"],
  "formattingNotes": ["Avoid tables", "Keep to one page"],
  "recommendations": ["Add 'AWS' to skills — mentioned 4x in job", "Expand DevOps bullet to mention containerization"]
}`;

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing from environment variables");
  }
  return new GoogleGenAI({ apiKey });
}

// Helper to read the Better Auth session on the server
async function getSession() {
  return auth.api.getSession({
    headers: await headers(),
  });
}

export async function POST(request) {
  const session = await getSession();
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const paywallResponse = requirePremium(session);
  if (paywallResponse) return paywallResponse;

  try {
    const { tailoredCV, jobData } = await request.json();

    if (!tailoredCV || !jobData) {
      return Response.json(
        { error: "Tailored CV and job data are required" },
        { status: 400 }
      );
    }

    const userMessage = `## Tailored CV
${JSON.stringify(tailoredCV, null, 2)}

## Job Description
Title: ${jobData.title || "Not specified"}
Company: ${jobData.company || "Not specified"}

Requirements:
${(jobData.requirements || []).map((r) => `- ${r}`).join("\n")}

Responsibilities:
${(jobData.responsibilities || []).map((r) => `- ${r}`).join("\n")}

Qualifications:
${(jobData.qualifications || []).map((q) => `- ${q}`).join("\n")}

Analyze how well this tailored CV matches the job description and return the ATS score JSON.`;

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: userMessage,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.1,
        maxOutputTokens: 2048,
        responseMimeType: "application/json",
      },
    });

    const responseText = response.text;
    if (!responseText) {
      return Response.json(
        { error: "Failed to generate ATS score" },
        { status: 500 }
      );
    }

    const atsResult = parseAtsResponse(responseText);

    return Response.json({ data: atsResult });
  } catch (error) {
    console.error("ATS score error:", error);
    return Response.json(
      { error: "Failed to analyze ATS score" },
      { status: 500 }
    );
  }
}