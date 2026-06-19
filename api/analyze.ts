import type { VercelRequest, VercelResponse } from "@vercel/node";
import { analyzeContent } from "../src/lib/analyzer.js";

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["sourceLabel", "expertise", "audience", "audienceWants", "opportunity", "alternatives", "nextAction", "questions", "evidenceSufficient"],
  properties: {
    sourceLabel: { type: "string" },
    expertise: { type: "string" },
    audience: { type: "string" },
    audienceWants: { type: "array", items: { type: "string" } },
    opportunity: { $ref: "#/$defs/opportunity" },
    alternatives: { type: "array", items: { $ref: "#/$defs/opportunity" } },
    nextAction: { type: "string" },
    questions: { type: "array", items: { type: "string" } },
    evidenceSufficient: { type: "boolean" },
  },
  $defs: {
    opportunity: {
      type: "object",
      additionalProperties: false,
      required: ["name", "type", "buyer", "pain", "outcome", "price", "confidence", "rationale", "evidence"],
      properties: {
        name: { type: "string" },
        type: { type: "string", enum: ["Audit", "Service", "Workshop", "Course", "Toolkit", "Membership"] },
        buyer: { type: "string" },
        pain: { type: "string" },
        outcome: { type: "string" },
        price: { type: "string" },
        confidence: { type: "integer", minimum: 0, maximum: 100 },
        rationale: { type: "string" },
        evidence: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["quote", "reason"],
            properties: { quote: { type: "string" }, reason: { type: "string" } },
          },
        },
      },
    },
  },
};

export default async function handler(request: VercelRequest, response: VercelResponse) {
  if (request.method !== "POST") return response.status(405).json({ error: "Method not allowed" });
  const text = String(request.body?.text || "").trim();
  const sourceLabel = String(request.body?.sourceLabel || "Pasted content");
  if (text.length < 80) return response.status(400).json({ error: "Add more source content before analysis." });

  if (!process.env.OPENAI_API_KEY) return response.status(200).json(analyzeContent(text, sourceLabel));

  try {
    const aiResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-5-mini",
        input: [
          { role: "system", content: "You are KIM, an evidence-first business opportunity strategist. Recommend only offers directly supported by the source. Quote source evidence exactly. If evidence is weak, ask three precise questions instead of inventing certainty." },
          { role: "user", content: `Source label: ${sourceLabel}\n\nContent:\n${text}` },
        ],
        text: { format: { type: "json_schema", name: "kim_analysis", strict: true, schema } },
      }),
    });
    if (!aiResponse.ok) throw new Error(`OpenAI returned ${aiResponse.status}`);
    const payload = await aiResponse.json();
    const output = payload.output?.flatMap((item: { content?: Array<{ type: string; text?: string }> }) => item.content || []).find((item: { type: string }) => item.type === "output_text")?.text;
    return response.status(200).json(JSON.parse(output));
  } catch (error) {
    console.error("KIM AI analysis failed; using evidence fallback", error);
    return response.status(200).json(analyzeContent(text, sourceLabel));
  }
}
