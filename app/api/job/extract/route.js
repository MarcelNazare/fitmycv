import { getSession } from "@/lib/get-session";
import { parseJobFromResponse } from "@/utils/job-parser";
import { GoogleGenAI } from "@google/genai";

const SYSTEM_PROMPT = `You are an expert job listing parser. Given the raw text content scraped from a job posting page, extract the structured job information. Return ONLY valid JSON with no additional text.

Use this exact schema:
{
  "title": "Job title",
  "company": "Company name",
  "location": "Job location (city, state, remote, etc.)",
  "type": "Full-time, Part-time, Contract, etc.",
  "requirements": ["Required skill 1", "Required skill 2"],
  "responsibilities": ["Responsibility 1", "Responsibility 2"],
  "qualifications": ["Qualification 1", "Qualification 2"],
  "salary": "Salary range if listed, or empty string",
  "keywords": ["keyword1", "keyword2", "keyword3"]
}

Rules:
- Extract ALL relevant information from the job posting
- "requirements" should list key technical and soft skills required
- "responsibilities" should list main duties and tasks
- "qualifications" should list education, certifications, years of experience
- "keywords" should list 15-20 key technical skills, tools, frameworks, and domain terms that the job emphasizes most. Extract specific technologies (e.g. "React", "AWS", "Python") and domain concepts (e.g. "CI/CD", "microservices", "agile"). These are the terms an ATS would scan for.
- If a field is not found, use an empty string or empty array
- Return ONLY the JSON object, no markdown, no explanation

IMPORTANT — Extraction Strategy:
- The page text may be noisy, partial, or mixed with unrelated content (navigation, ads, sidebar text). Focus on the job description body.
- LinkedIn and similar sites often embed requirements inside prose paragraphs rather than clean bullet lists. Read the ENTIRE text carefully and infer requirements, responsibilities, and qualifications even when they are not explicitly labeled.
- If the description says things like "you will...", "you should have...", "we're looking for someone who...", "experience with...", these are requirements or qualifications — extract them.
- Always return at least 3-5 items per array field if the job posting contains a meaningful description. Try hard to populate every field.
- Do NOT return empty arrays if there is any text describing the role — infer from context.`;

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing from environment variables");
  }
  return new GoogleGenAI({ apiKey });
}

function stripHtml(html) {
  if (!html) return "";
  return html
    .replace(/<(script|style|noscript|svg)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|br\s*\/?)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isSafePublicUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "0.0.0.0" ||
      host.endsWith(".local") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function fetchWorkdayJobText(rawUrl) {
  try {
    const urlObj = new URL(rawUrl);
    const host = urlObj.hostname.toLowerCase();
    if (!host.endsWith(".myworkdayjobs.com")) return null;

    const parts = urlObj.pathname.split("/").filter(Boolean);
    const jobIdx = parts.findIndex((p) => p === "job" || p === "details");
    if (jobIdx < 1 || jobIdx > 2) return null;

    const tenant = host.split(".")[0];
    const site = parts[jobIdx - 1];
    const rest = parts.slice(jobIdx);
    if (rest[rest.length - 1] === "apply") rest.pop();
    if (rest.length < 2) return null;
    if (rest[0] === "details") rest[0] = "job";

    const cxsUrl = `https://${urlObj.hostname}/wday/cxs/${tenant}/${site}/${rest.join("/")}`;
    const res = await fetch(cxsUrl, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      console.warn(`[job-extract] Workday CXS ${res.status} for ${cxsUrl}`);
      return null;
    }

    const data = await res.json();
    const info = data?.jobPostingInfo;
    if (!info?.jobDescription && !info?.title) return null;

    const sections = [
      info.title ? `Title: ${info.title}` : "",
      data.hiringOrganization?.name ? `Company: ${data.hiringOrganization.name}` : "",
      info.location ? `Location: ${info.location}` : "",
      info.timeType ? `Type: ${info.timeType}` : "",
      "",
      stripHtml(info.jobDescription || ""),
    ].filter((line, idx) => idx === 4 || Boolean(line));

    const text = sections.join("\n").slice(0, 15000);
    console.log(`[job-extract] Workday CXS extracted ${text.length} chars from ${cxsUrl}`);
    return text;
  } catch (err) {
    console.warn("[job-extract] Workday CXS fetch error:", err?.message || err);
    return null;
  }
}

async function fetchDirectHtmlText(rawUrl) {
  if (!isSafePublicUrl(rawUrl)) return null;
  try {
    const res = await fetch(rawUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; FitMyCVBot/1.0)",
        Accept: "text/html,application/xhtml+xml,text/plain",
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
      return null;
    }
    const html = await res.text();
    const text = stripHtml(html).slice(0, 15000);
    if (
      text.length < 100 ||
      (/enable\s+javascript/i.test(text) && text.length < 500)
    ) {
      return null;
    }
    return text;
  } catch {
    return null;
  }
}

export async function POST(request) {
  try {
    const session = await getSession(request);
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    let { url } = await request.json();

    if (!url || typeof url !== "string") {
      return Response.json({ error: "A valid URL is required" }, { status: 400 });
    }

    // Transform any LinkedIn URL with currentJobId to a direct public job view URL
    if (url.includes("linkedin.com") && url.includes("currentJobId=")) {
      const match = url.match(/currentJobId=(\d+)/);
      if (match) {
        url = `https://www.linkedin.com/jobs/view/${match[1]}/`;
        console.log("[job-extract] Transformed LinkedIn search URL to:", url);
      }
    }

    // Normalize any Indeed URL to canonical viewjob?jk=VALUE form
    if (url.includes("indeed.com")) {
      // jk= appears in viewjob URLs; vjk= appears in search result URLs — both are the same job key
      const jkMatch = url.match(/[?&]jk=([a-zA-Z0-9]+)/) || url.match(/[?&]vjk=([a-zA-Z0-9]+)/);
      if (jkMatch) {
        url = `https://www.indeed.com/viewjob?jk=${jkMatch[1]}`;
        console.log("[job-extract] Normalized Indeed URL to:", url);
      }
    }

    // Glassdoor: keep only the jl= (job listing ID) param, strip all tracking noise
    if (url.includes("glassdoor.com")) {
      try {
        const urlObj = new URL(url);
        const jl = urlObj.searchParams.get("jl");
        urlObj.search = jl ? `?jl=${jl}` : "";
        url = urlObj.toString();
        console.log("[job-extract] Normalized Glassdoor URL to:", url);
      } catch {}
    }

    // Lever: strip /apply suffix and lever-* tracking params
    if (url.includes("jobs.lever.co")) {
      url = url.replace(/\/apply(\?.*)?$/, "");
      try {
        const urlObj = new URL(url);
        for (const key of [...urlObj.searchParams.keys()]) {
          if (key.startsWith("lever-")) urlObj.searchParams.delete(key);
        }
        url = urlObj.toString().replace(/\?$/, "");
        console.log("[job-extract] Normalized Lever URL to:", url);
      } catch {}
    }

    // Greenhouse: job-boards.greenhouse.io → boards.greenhouse.io (canonical domain)
    if (url.includes("greenhouse.io")) {
      url = url.replace("job-boards.greenhouse.io", "boards.greenhouse.io");
      console.log("[job-extract] Normalized Greenhouse URL to:", url);
    }

    // Workday: strip source= tracking param
    if (url.includes("myworkdayjobs.com")) {
      try {
        const urlObj = new URL(url);
        urlObj.searchParams.delete("source");
        url = urlObj.toString().replace(/\?$/, "");
        console.log("[job-extract] Normalized Workday URL to:", url);
      } catch {}
    }

    // AngelList → Wellfound (rebranded domain)
    if (url.includes("angel.co/")) {
      url = url.replace("angel.co/", "wellfound.com/");
      console.log("[job-extract] Normalized AngelList URL to Wellfound:", url);
    }

    // Step 1: Scrape page content (Workday CXS JSON first for myworkdayjobs.com, then Exa.ai + direct fallback)
    let finalText = null;

    if (url.includes("myworkdayjobs.com")) {
      finalText = await fetchWorkdayJobText(url);
    }

    let exaAuthFailed = false;
    if (!finalText && process.env.EXA_API_KEY) {
      const exaRes = await fetch("https://api.exa.ai/contents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.EXA_API_KEY}`,
        },
        body: JSON.stringify({
          urls: [url],
          text: {
            maxCharacters: 15000,
            includeHtmlTags: false,
          },
          livecrawl: "always",
          livecrawlTimeout: 15000,
        }),
      });

      if (!exaRes.ok) {
        const exaError = await exaRes.text();
        console.error("Exa.ai error:", exaRes.status, exaError);
        if (exaRes.status === 401 || exaRes.status === 403) {
          exaAuthFailed = true;
        }
      } else {
        const exaData = await exaRes.json();
        const pageText = exaData.results?.[0]?.text;

        console.log(
          "[job-extract] Scraped %d chars from %s | %s",
          pageText?.length ?? 0,
          url,
          pageText ? `Preview: ${pageText.substring(0, 500)}` : "No text"
        );

        // Detect LinkedIn login wall — short content with sign-in text but no job keywords
        const isLoginWall = pageText &&
          pageText.length < 2000 &&
          /sign\s*in|log\s*in/i.test(pageText) &&
          !/requirements|responsibilities|qualifications|experience/i.test(pageText);

        if (!isLoginWall && pageText && pageText.length >= 50) {
          finalText = pageText;
        }
      }

      // Fallback: try Exa.ai neural search if direct crawl was blocked or empty
      if ((!finalText || finalText.length < 50) && !exaAuthFailed) {
        console.log("[job-extract] Direct crawl failed, trying Exa.ai search fallback...");
        try {
          const searchRes = await fetch("https://api.exa.ai/search", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${process.env.EXA_API_KEY}`,
            },
            body: JSON.stringify({
              query: url,
              numResults: 1,
              contents: {
                text: { maxCharacters: 15000, includeHtmlTags: false },
              },
            }),
          });

          if (searchRes.ok) {
            const searchData = await searchRes.json();
            const searchText = searchData.results?.[0]?.text;
            if (searchText && searchText.length >= 50) {
              console.log(`[job-extract] Search fallback returned ${searchText.length} chars`);
              finalText = searchText;
            }
          }
        } catch (err) {
          console.error("[job-extract] Search fallback error:", err);
        }
      }
    }

    // Direct HTML fetch fallback for non-SPA career pages if Exa is unavailable or failed
    if (!finalText || finalText.length < 50) {
      const directText = await fetchDirectHtmlText(url);
      if (directText) {
        console.log(`[job-extract] Direct HTML fallback extracted ${directText.length} chars`);
        finalText = directText;
      }
    }

    // If still no usable content, return actionable 422
    if (!finalText || finalText.length < 50) {
      let errorMsg = "Could not extract enough content from the page. Try a direct job listing URL.";
      if (url.includes("linkedin.com")) {
        errorMsg = "LinkedIn blocks job page access. Try the company's own careers page URL instead.";
      } else if (url.includes("indeed.com")) {
        errorMsg = "Could not extract the Indeed job listing. Try opening the job directly and copying its URL from the address bar.";
      } else if (url.includes("glassdoor.com")) {
        errorMsg = "Glassdoor blocks direct access. Try the company's own careers page URL instead.";
      } else if (url.includes("myworkdayjobs.com")) {
        errorMsg = "Workday job pages are JavaScript-rendered and difficult to scrape. Try the company's direct careers page URL instead.";
      } else if (url.includes("wellfound.com") || url.includes("angel.co")) {
        errorMsg = "Wellfound job pages require a login to view. Try the company's own careers page URL instead.";
      }
      return Response.json({ error: errorMsg }, { status: 422 });
    }

    // Step 2: Parse with Gemini
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: finalText,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.1,
        maxOutputTokens: 4096,
        responseMimeType: "application/json",
      },
    });

    const responseText = response.text;
    if (!responseText) {
      return Response.json({ error: "Failed to parse job listing" }, { status: 500 });
    }

    // Step 3: Parse structured data
    const parsed = parseJobFromResponse(responseText);

    return Response.json({ data: parsed });
  } catch (error) {
    console.error("Job extraction error:", error);
    return Response.json(
      { error: "Failed to extract job requirements" },
      { status: 500 }
    );
  }
}