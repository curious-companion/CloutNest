import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export interface GenerateCopyInput {
  goal: string;           // e.g. "promote summer sale", "onboard new users"
  tone: string;           // e.g. "professional", "friendly", "urgent"
  audienceDescription: string; // e.g. "e-commerce store owners in India"
  senderName: string;
  productOrService: string;
  variants?: number;      // number of subject line variants (default 3)
}

export interface GeneratedCopy {
  subjectLines: string[];
  emailBody: string;
}

export async function generateEmailCopy(input: GenerateCopyInput): Promise<GeneratedCopy> {
  const { goal, tone, audienceDescription, senderName, productOrService, variants = 3 } = input;

  const prompt = `You are an expert email copywriter for a marketing agency.

Generate a marketing email for the following brief:
- Goal: ${goal}
- Tone: ${tone}
- Audience: ${audienceDescription}
- Sender / Brand: ${senderName}
- Product / Service: ${productOrService}

Return ONLY valid JSON in this exact shape (no markdown, no extra text):
{
  "subjectLines": ["subject 1", "subject 2", "subject 3"],
  "emailBody": "<full HTML email body — use inline styles, keep it clean and mobile-friendly>"
}

Requirements:
- Write exactly ${variants} subject line variants (A/B test ready, each under 60 chars)
- The email body should be compelling, have a clear CTA, and end with an unsubscribe note placeholder: {{unsubscribe_link}}
- Do not include <html>, <head>, or <body> tags — only the inner content`;

  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2048,
    messages: [{ role: "user", content: prompt }],
  });

  const text = message.content
    .filter((b) => b.type === "text")
    .map((b) => (b as { type: "text"; text: string }).text)
    .join("");

  try {
    return JSON.parse(text) as GeneratedCopy;
  } catch {
    throw new Error("AI returned invalid JSON. Raw output: " + text.slice(0, 200));
  }
}
