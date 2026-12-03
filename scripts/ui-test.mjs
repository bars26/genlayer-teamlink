// Read-only: write docs/ui-test.json from the transactions one wallet sent to the contract through the app (MetaMask).
// Studio lists every transaction of an address; this keeps those to the contract since a given time, decodes each call
// from its calldata, and checks the contract's books once at the end. Sends nothing.
//   node scripts/ui-test.mjs <contract> <wallet> <since ISO time> [summary]
import { writeFileSync } from "fs";
import { abi } from "genlayer-js";
import { generatePrivateKey, createAccount } from "genlayer-js";
import { balance, client, read, rpc, setContract } from "./studio.mjs";

const [contract, wallet, since, summary = ""] = process.argv.slice(2);
if (!/^0x[0-9a-fA-F]{40}$/.test(contract || "") || !/^0x[0-9a-fA-F]{40}$/.test(wallet || "") || Number.isNaN(Date.parse(since || "")))
  throw new Error("usage: node scripts/ui-test.mjs <contract> <wallet> <since ISO time> [summary]");
setContract(contract);

const gen = (wei) => `${(Number(BigInt(wei)) / 1e18).toLocaleString("en-US", { maximumFractionDigits: 4 })} GEN`;
const short = (a) => (/^0x[0-9a-f]{40}$/i.test(String(a)) ? `${a.slice(0, 6)}…${a.slice(-4)}` : String(a));

function describe(method, args, value, result) {
  let out = result;
  try {
    out = typeof result === "string" && result.startsWith("{") ? JSON.parse(result) : result;
  } catch {
    // keep the raw text
  }
  switch (method) {
    case "deposit":
      return `${gen(value)} credited`;
    case "withdraw":
      return `${gen(out ?? 0)} paid out to the wallet`;
    case "bond":
      return `bond is now ${gen(out ?? args[1])}`;
    case "unbond":
      return `bond can be released from ${out} UTC`;
    case "release":
      return "bond back in the launch wallet's credit";
    case "check":
    case "challenge":
    case "settle":
      return out && typeof out === "object" ? `${out.outcome}: ${out.reason} (${out.change})` : String(out);
    default:
      return String(out ?? "");
  }
}

const txs = (await rpc("sim_getTransactionsForAddress", [wallet])) ?? [];
const mine = txs
  .filter((t) => t.to_address?.toLowerCase() === contract.toLowerCase() && t.from_address?.toLowerCase() === wallet.toLowerCase())
  .filter((t) => Date.parse(t.created_at.endsWith("Z") || t.created_at.includes("+") ? t.created_at : `${t.created_at}Z`) >= Date.parse(since))
  .sort((a, b) => a.created_at.localeCompare(b.created_at));
if (!mine.length) throw new Error("no transactions from this wallet to the contract since then");

const steps = mine.map((t) => {
  const call = abi.calldata.decode(new Uint8Array(Buffer.from(t.data.calldata, "base64")));
  const method = call.get("");
  const args = call.get("args") ?? [];
  const value = BigInt(t.value ?? t.data?.user_value ?? 0);
  const shown = args.map((a) => (typeof a === "bigint" ? (a >= 10n ** 12n ? gen(a) : String(a)) : typeof a === "string" ? JSON.stringify(short(a)) : String(a)));
  return {
    step: `${method}(${shown.join(", ")})${value ? ` with ${gen(value)}` : ""}`,
    result: `${t.status} / ${t.txExecutionResultName}: ${describe(method, args, value, t.result)}`,
    hash: t.hash,
    at: t.created_at,
  };
});

const reader = client(createAccount(generatePrivateKey()));
const totals = JSON.parse(await read(reader, "totals"));
const onChain = await balance(contract);
const ok = BigInt(totals.held) + BigInt(totals.owed) === onChain;
const books = `Afterwards totals() (held ${gen(totals.held)} + owed ${gen(totals.owed)}) ${ok ? "matched" : "DID NOT MATCH"} the contract's balance of ${gen(onChain)}.`;

writeFileSync(
  new URL("../docs/ui-test.json", import.meta.url),
  `${JSON.stringify({ contract, wallet, since, summary: [summary, books].filter(Boolean).join(" "), steps }, null, 1)}\n`
);
for (const s of steps) console.log(s.at.slice(0, 19), s.step, "->", s.result, s.hash);
console.log(books);
