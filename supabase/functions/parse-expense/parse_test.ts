import { assertEquals, assertRejects } from "@std/assert";
import { type ParseContext, ParseError, parseExpense, type Transaction } from "./parse.ts";

const ctx: ParseContext = {
  today: "2026-11-28",
  categories: ["Makan", "Transport", "Lainnya"],
  wallets: ["Tunai", "BCA", "GoPay"],
};

const expense = (over: Partial<Transaction> = {}): Transaction => ({
  type: "expense",
  amount: 25000,
  description: "makan siang",
  category: "Makan",
  wallet: "GoPay",
  to_wallet: null,
  date: "2026-11-28",
  ...over,
});

// Fake client: returns a canned parse() response.
function fakeClient(transactions: Transaction[] | null, stop_reason = "end_turn") {
  return {
    messages: {
      parse: () =>
        Promise.resolve({
          stop_reason,
          parsed_output: transactions === null ? null : { transactions },
          usage: { input_tokens: 1500, output_tokens: 120 },
        }),
    },
  } as unknown as Parameters<typeof parseExpense>[0];
}

Deno.test("returns valid transactions with usage", async () => {
  const result = await parseExpense(fakeClient([expense()]), "makan siang 25rb gopay", ctx);
  assertEquals(result.transactions, [expense()]);
  assertEquals(result.usage, { input_tokens: 1500, output_tokens: 120 });
});

Deno.test("empty list for non-transactions is valid", async () => {
  const result = await parseExpense(fakeClient([]), "halo izi", ctx);
  assertEquals(result.transactions, []);
});

Deno.test("accepts transfer and income", async () => {
  const txs: Transaction[] = [
    expense({ type: "transfer", amount: 200000, category: null, wallet: "BCA", to_wallet: "GoPay" }),
    expense({ type: "income", amount: 8000000, category: null, wallet: "BCA" }),
  ];
  const result = await parseExpense(fakeClient(txs), "isi gopay 200rb dari bca, gaji 8jt", ctx);
  assertEquals(result.transactions.length, 2);
});

const rejected: [string, Transaction][] = [
  ["zero amount", expense({ amount: 0 })],
  ["negative amount", expense({ amount: -5000 })],
  ["unknown category", expense({ category: "Belanja" })],
  ["expense without category", expense({ category: null })],
  ["unknown wallet", expense({ wallet: "Jenius" })],
  ["future date", expense({ date: "2026-11-29" })],
  ["malformed date", expense({ date: "28/11/2026" })],
  ["income with category", expense({ type: "income", category: "Makan" })],
  ["transfer to same wallet", expense({ type: "transfer", category: null, wallet: "BCA", to_wallet: "BCA" })],
  ["transfer without source", expense({ type: "transfer", category: null, wallet: null, to_wallet: "GoPay" })],
  ["expense with to_wallet", expense({ to_wallet: "BCA" })],
];

for (const [name, tx] of rejected) {
  Deno.test(`rejects ${name}`, async () => {
    await assertRejects(() => parseExpense(fakeClient([tx]), "x", ctx), ParseError);
  });
}

Deno.test("rejects when the model stops early", async () => {
  await assertRejects(() => parseExpense(fakeClient([expense()], "max_tokens"), "x", ctx), ParseError);
  await assertRejects(() => parseExpense(fakeClient([expense()], "refusal"), "x", ctx), ParseError);
});

Deno.test("rejects missing parsed output", async () => {
  await assertRejects(() => parseExpense(fakeClient(null), "x", ctx), ParseError);
});
