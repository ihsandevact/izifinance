// Accuracy and cost eval against real Claude calls. Costs money: every run bills the API.
// Run from this folder, with ANTHROPIC_API_KEY in supabase/functions/.env (gitignored):
//   npx deno run --env-file=../.env --allow-net --allow-env --allow-read eval.ts
import Anthropic from "@anthropic-ai/sdk";
import { type ParseContext, parseExpense, type Transaction } from "./parse.ts";

type Expected = Pick<Transaction, "type" | "amount" | "category" | "wallet" | "date"> & {
  to_wallet?: string | null;
};
const { context, cases } = JSON.parse(
  await Deno.readTextFile(new URL("./fixtures.json", import.meta.url)),
) as { context: ParseContext; cases: { text: string; expected: Expected[] }[] };

// USD per 1M tokens (Claude Haiku 5.5, prompts up to 100K tokens) and IDR per USD.
const PRICE_IN = 0.10, PRICE_OUT = 0.50, IDR = 16500;

const client = new Anthropic();
const fails: string[] = [];
let amountOk = 0, catTotal = 0, catOk = 0, walletTotal = 0, walletOk = 0, dateOk = 0, dateTotal = 0;
let tokensIn = 0, tokensOut = 0;

async function runCase({ text, expected }: (typeof cases)[number]) {
  let got: Transaction[];
  try {
    const r = await parseExpense(client, text, context);
    got = r.transactions;
    tokensIn += r.usage.input_tokens;
    tokensOut += r.usage.output_tokens;
  } catch (e) {
    fails.push(`ERROR  ${text}\n       ${e instanceof Error ? e.message : e}`);
    return;
  }

  const sameAmounts = got.length === expected.length &&
    expected.every((e, i) => e.type === got[i].type && e.amount === got[i].amount);
  if (!sameAmounts) {
    fails.push(`AMOUNT ${text}\n       want ${JSON.stringify(expected.map((e) => [e.type, e.amount]))}` +
      `\n       got  ${JSON.stringify(got.map((g) => [g.type, g.amount]))}`);
    return;
  }
  amountOk++;

  expected.forEach((e, i) => {
    const g = got[i];
    if (e.type === "expense") {
      catTotal++;
      if (e.category === g.category) catOk++;
      else fails.push(`CATEG  ${text}\n       want ${e.category}, got ${g.category}`);
    }
    walletTotal++;
    const walletMatch = e.wallet === g.wallet && (e.to_wallet ?? null) === g.to_wallet;
    if (walletMatch) walletOk++;
    else fails.push(`WALLET ${text}\n       want ${e.wallet}->${e.to_wallet ?? null}, got ${g.wallet}->${g.to_wallet}`);
    dateTotal++;
    if (e.date === g.date) dateOk++;
    else fails.push(`DATE   ${text}\n       want ${e.date}, got ${g.date}`);
  });
}

// Small worker pool to stay well under rate limits.
const queue = [...cases];
await Promise.all(Array.from({ length: 5 }, async () => {
  for (let c = queue.shift(); c; c = queue.shift()) await runCase(c);
}));

const pct = (a: number, b: number) => (b === 0 ? "n/a" : `${(100 * a / b).toFixed(1)}%`);
const n = cases.length;
const usd = (tokensIn * PRICE_IN + tokensOut * PRICE_OUT) / 1e6;

console.log(fails.join("\n"));
console.log(`
Cases:            ${n}
Amount + type:    ${pct(amountOk, n)}  (target >= 95%)
Category:         ${pct(catOk, catTotal)}  (target >= 85%)
Wallet:           ${pct(walletOk, walletTotal)}
Date:             ${pct(dateOk, dateTotal)}
Avg tokens/msg:   ${Math.round(tokensIn / n)} in, ${Math.round(tokensOut / n)} out
Cost this run:    $${usd.toFixed(4)}  (~Rp ${(usd * IDR / n).toFixed(1)} per message)`);

if (amountOk / n < 0.95 || catOk / catTotal < 0.85) Deno.exit(1);
