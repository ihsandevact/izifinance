import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

export const MODEL = "claude-haiku-5-5";

const Transaction = z.object({
  type: z.enum(["expense", "income", "transfer"]),
  // Whole rupiah.
  amount: z.number().int(),
  description: z.string(),
  // Expense only; null for income and transfer.
  category: z.string().nullable(),
  // Source wallet (expense, transfer) or receiving wallet (income). Null when not mentioned.
  wallet: z.string().nullable(),
  // Transfer only: destination wallet.
  to_wallet: z.string().nullable(),
  // YYYY-MM-DD
  date: z.string(),
});
const Output = z.object({ transactions: z.array(Transaction) });

export type Transaction = z.infer<typeof Transaction>;

export interface ParseContext {
  today: string; // YYYY-MM-DD in the household's time zone
  categories: string[];
  wallets: string[];
}

export interface ParseResult {
  transactions: Transaction[];
  usage: { input_tokens: number; output_tokens: number };
}

export class ParseError extends Error {}

type Client = { messages: Pick<Anthropic["messages"], "parse"> };

const SYSTEM = `Kamu adalah pencatat keuangan keluarga Indonesia. Ubah pesan chat menjadi daftar transaksi.

Aturan nominal (selalu rupiah utuh):
- "rb", "ribu", "k" = ribu; "jt", "juta" = juta. "1,5jt" = 1500000 (koma adalah desimal). "23.500" = 23500 (titik adalah pemisah ribuan).
- Slang: seceng = 1000, goceng = 5000, ceban = 10000, gocap = 50000, cepek = 100000.

Aturan jenis:
- expense: uang keluar untuk membeli atau membayar sesuatu.
- income: uang masuk (gaji, bonus, kiriman, hasil jual).
- transfer: memindahkan uang antar dompet sendiri (isi/top up e-wallet, tarik tunai). Bukan pengeluaran.

Aturan kolom:
- category: hanya untuk expense, pilih tepat satu nama dari daftar kategori. income dan transfer: null.
- wallet: nama persis dari daftar dompet jika disebut ("pake bca", "gopay", "tunai"); null jika tidak disebut. Dompet yang disebut hanya berlaku untuk transaksi yang ia terangkan, kecuali pesan bilang "semua".
- to_wallet: hanya untuk transfer (dompet tujuan; tarik tunai = Tunai). Selain transfer: null.
- date: tanggal transaksi. Default hari ini. Hitung "kemarin", "2 hari lalu", "senin kemarin" dari tanggal hari ini.
- description: singkat, sesuai kata pengguna.

Jika pesan bukan laporan transaksi yang sudah terjadi (sapaan, pertanyaan, rencana), kembalikan daftar kosong.`;

export async function parseExpense(
  client: Client,
  text: string,
  ctx: ParseContext,
): Promise<ParseResult> {
  const response = await client.messages.parse({
    model: MODEL,
    max_tokens: 1024,
    // Simple extraction: skip thinking to keep output tokens (and cost) low.
    thinking: { type: "disabled" },
    system: SYSTEM,
    messages: [{
      role: "user",
      content: `Hari ini: ${ctx.today}
Kategori: ${ctx.categories.join(", ")}
Dompet: ${ctx.wallets.join(", ")}

Pesan:
${text}`,
    }],
    output_config: { format: zodOutputFormat(Output) },
  });

  if (response.stop_reason !== "end_turn") {
    throw new ParseError(`model stopped: ${response.stop_reason}`);
  }
  if (!response.parsed_output) throw new ParseError("no parsed output");

  const { transactions } = response.parsed_output;
  for (const t of transactions) {
    const problem = validate(t, ctx);
    if (problem) throw new ParseError(problem);
  }
  return {
    transactions,
    usage: {
      input_tokens: response.usage.input_tokens,
      output_tokens: response.usage.output_tokens,
    },
  };
}

// Returns a reason when the transaction is not safe to store, else null.
export function validate(t: Transaction, ctx: ParseContext): string | null {
  if (t.amount <= 0) return `amount must be positive: ${t.amount}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t.date) || Number.isNaN(Date.parse(t.date))) {
    return `invalid date: ${t.date}`;
  }
  if (t.date > ctx.today) return `date in the future: ${t.date}`;
  if (t.wallet !== null && !ctx.wallets.includes(t.wallet)) {
    return `unknown wallet: ${t.wallet}`;
  }
  if (t.type === "expense") {
    if (t.category === null || !ctx.categories.includes(t.category)) {
      return `unknown category: ${t.category}`;
    }
  } else if (t.category !== null) {
    return `${t.type} must not have a category`;
  }
  if (t.type === "transfer") {
    if (t.wallet === null || t.to_wallet === null) return "transfer needs both wallets";
    if (!ctx.wallets.includes(t.to_wallet)) return `unknown wallet: ${t.to_wallet}`;
    if (t.wallet === t.to_wallet) return "transfer to the same wallet";
  } else if (t.to_wallet !== null) {
    return `${t.type} must not have to_wallet`;
  }
  return null;
}
