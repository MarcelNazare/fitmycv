import { getSession } from "@/lib/get-session";
import { parseTailorResponse } from "@/utils/tailor-parser";
import { GoogleGenAI } from "@google/genai";

const SYSTEM_PROMPT = `You are an expert CV tailoring assistant. Given a reference CV (JSON) and job requirements, you will:

1. Rewrite the CV to be optimized for the specific role
2. Generate a matching cover letter

Return ONLY valid JSON with this exact structure:
{
  "cv": {
    "basics": {
      "name": "...",
      "label": "Job-relevant title",
      "email": "...",
      "phone": "...",
      "summary": "Rewritten 2-3 sentence summary targeting this role",
      "location": "...",
      "profiles": [{ "network": "...", "url": "..." }]
    },
    "work": [
      {
        "company": "...",
        "position": "...",
        "location": "...",
        "startDate": "...",
        "endDate": "...",
        "highlights": ["Achievement rewritten to emphasize relevance to target role"]
      }
    ],
    "education": [
      {
        "institution": "...",
        "studyType": "...",
        "area": "...",
        "startDate": "...",
        "endDate": "..."
      }
    ],
    "skills": [
      { "name": "Category", "keywords": ["skill1", "skill2"] }
    ]
  },
  "coverLetter": "Full cover letter text with paragraphs separated by newlines...",
  "keywordsInjected": [
    { "keyword": "React", "location": "Summary" },
    { "keyword": "CI/CD", "location": "Work entry 1, highlight 2" }
  ]
}

CV Tailoring Rules:
- First, extract 15-20 key terms from the job description (technologies, skills, domain concepts)
- Rewrite the professional summary to directly address the target role, embedding top 5 keywords naturally
- Adjust work experience descriptions to highlight relevant achievements and skills
- For each keyword, identify where it can be naturally woven into existing experience bullets — reformulate using job terminology but NEVER fabricate
- Reorder skills to prioritize those matching the job requirements
- NEVER fabricate experience, companies, roles, or skills that aren't in the original CV
- NEVER change dates, company names, or educational institutions
- Keep the same structure but optimize the language and emphasis
- Track every keyword you injected in the "keywordsInjected" array with the keyword and where it was placed

Cover Letter Rules:
- Address the specific company and role by name
- Highlight 2-3 of the strongest matching qualifications
- Write 3-4 paragraphs: intro, relevant experience, why this company, closing
- Professional but personable tone
- Do NOT repeat the CV verbatim — complement it with narrative`;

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

    const { referenceCV, jobData } = await request.json();

    if (!referenceCV || !jobData) {
      return Response.json(
        { error: "Reference CV and job data are required" },
        { status: 400 }
      );
    }

    const userMessage = `## Reference CV
${JSON.stringify(referenceCV, null, 2)}

## Target Job
Title: ${jobData.title}
Company: ${jobData.company}
Location: ${jobData.location || "Not specified"}
Type: ${jobData.type || "Not specified"}

Requirements:
${(jobData.requirements || []).map((r) => `- ${r}`).join("\n")}

Responsibilities:
${(jobData.responsibilities || []).map((r) => `- ${r}`).join("\n")}

Qualifications:
${(jobData.qualifications || []).map((q) => `- ${q}`).join("\n")}

Please tailor the CV for this specific role and generate a cover letter.`;

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: userMessage,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.3,
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
      },
    });

    const responseText = response.text;
    if (!responseText) {
      return Response.json(
        { error: "Failed to generate tailored CV" },
        { status: 500 }
      );
    }

    const { tailoredCV, coverLetter, keywordsInjected } = parseTailorResponse(responseText);

    return Response.json({ data: { tailoredCV, coverLetter, keywordsInjected } });
  } catch (error) {
    console.error("Tailor error:", error);
    return Response.json(
      { error: "Failed to tailor CV" },
      { status: 500 }
    );
  }
}
