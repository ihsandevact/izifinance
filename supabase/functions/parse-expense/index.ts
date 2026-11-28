// Spike endpoint for trying the parser by hand (curl). The chat function (T8) imports parse.ts directly.
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { ParseError, parseExpense } from "./parse.ts";

const Body = z.object({
  text: z.string().min(1).max(2000),
  today: z.string(),
  categories: z.array(z.string()).min(1),
  wallets: z.array(z.string()).min(1),
});

const client = new Anthropic();

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: body.error.issues }, { status: 400 });

  const { text, ...ctx } = body.data;
  try {
    return Response.json(await parseExpense(client, text, ctx));
  } catch (e) {
    if (e instanceof ParseError) return Response.json({ error: e.message }, { status: 422 });
    if (e instanceof Anthropic.APIError) {
      return Response.json({ error: "AI unavailable" }, { status: 502 });
    }
    throw e;
  }
});
