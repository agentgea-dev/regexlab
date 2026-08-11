import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { suggestPattern, llmEnabled } from "@/lib/llm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  description: z.string().min(1).max(500),
  text: z.string().max(50_000).default(""),
});

export async function POST(req: NextRequest) {
  let body: z.infer<typeof BodySchema>;
  try {
    body = BodySchema.parse(await req.json());
  } catch (e) {
    return NextResponse.json(
      { error: "invalid_body", detail: (e as Error).message },
      { status: 400 }
    );
  }

  if (!llmEnabled()) {
    return NextResponse.json(
      {
        error: "llm_disabled",
        detail:
          "AI suggestion needs an OPENAI_API_KEY (optional). All matching works without it via the RegExp engine.",
      },
      { status: 503 }
    );
  }

  try {
    const result = await suggestPattern(body.description, body.text);
    return NextResponse.json({ ...result, llmAvailable: true });
  } catch (e) {
    return NextResponse.json(
      { error: "suggest_failed", detail: (e as Error).message, llmAvailable: true },
      { status: 502 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    llmAvailable: llmEnabled(),
    hint: "POST { description, text } to get an AI-proposed pattern that the engine then executes.",
  });
}
