# FitMyCV

![Snapshot](public/hero.jpg)

**Stop sending the same CV everywhere. FitMyCV tailors your resume and cover letter to every job, so you show up as the perfect fit.**

FitMyCV is an AI-powered career and application assistant built with Next.js 16 and Google Gemini. Upload your base resume, paste any job description, and generate tailored resumes, cover letters, ATS match scores, interview prep guides, and company research in seconds.

---

## Key Features

- **AI Resume & Cover Letter Tailoring:** Adapts your experience, skills, and bullet points to align with a specific job posting without fabricating credentials.
- **ATS Score & Keyword Analysis:** Evaluates how well your tailored CV matches a job description across keywords, skills, experience, and section completeness.
- **Job Extraction & Fit Scoring:** Parses raw job descriptions into structured requirements and scores role compatibility before you apply.
- **Company Research & Interview Prep:** Generates tailored interview questions, talking points, and company insights for upcoming interviews.
- **LinkedIn Outreach & Offer Comparison:** Drafts personalized recruiter outreach messages and compares competing job offers side-by-side.
- **PDF Parsing & Export:** Extracts structured resume data from uploaded PDFs (`unpdf`) and exports clean, formatted documents (`jspdf`).

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19
- **Runtime & Package Manager:** Bun
- **AI Engine:** Google Gemini (`@google/genai`)
- **Database:** MongoDB with Mongoose
- **Authentication:** NextAuth.js v5 (`next-auth`)
- **Payments & Billing:** Polar (`@polar-sh/nextjs`, `@polar-sh/sdk`)
- **Styling & UI:** Tailwind CSS v4, Radix UI, Lucide & Phosphor Icons, Motion
- **Analytics & Email:** PostHog (reverse-proxied via `/ingest`), Vercel Analytics, Resend

---

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) (`>= 1.2`)
- A MongoDB database URI
- A Google Gemini API key from [Google AI Studio](https://aistudio.google.com/)

### 1. Clone and Install Dependencies

```bash
git clone [https://github.com/MarcelNazare/fitmycv.git](https://github.com/MarcelNazare/fitmycv.git)
cd fitmycv
bun install