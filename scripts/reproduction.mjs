// Writes docs/REPRODUCTION.md from docs/demo-run.json (written by scripts/demo.mjs) and, if present and for the same
// contract, docs/ui-test.json (the MetaMask test, written by hand).
//   node scripts/reproduction.mjs
import { existsSync, readFileSync, writeFileSync } from "fs";

const run = JSON.parse(readFileSync(new URL("../docs/demo-run.json", import.meta.url), "utf8"));
const EXPLORER = "https://explorer-studio.genlayer.com";
const cell = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\s+/g, " ");
const cut = (s, n = 140) => (s.length > n ? `${s.slice(0, n)}…` : s);
const gen = (wei) => `${(Number(wei) / 1e18).toLocaleString("en-US", { maximumFractionDigits: 4 })} GEN`;
const tx = (h) => (h ? `[${h.slice(0, 10)}…](${EXPLORER}/tx/${h})` : "");

const out = [];
out.push("# Live run", "");
out.push(
  `Run by \`scripts/demo.mjs\` on GenLayer Studio against real Ammora launches on GIWA Sepolia, with throwaway accounts and test GEN. Contract: [\`${run.contract}\`](${EXPLORER}/address/${run.contract}).`,
  `To compare its code with this repository: \`node scripts/verify-code.mjs ${run.contract}\`. The run comes from [\`demo-run.json\`](demo-run.json). Accounts: **scout** (checks and settles), **rival** (challenges). LUMEN was launched and bonded by the project's own wallet through Clearpad and the app.`,
  ""
);
for (const s of run.steps) {
  out.push(`## ${s.name}`, "", `${s.at.slice(0, 16).replace("T", " ")} UTC. ${s.note ?? ""}`, "");
  out.push("| Who | Call | Status | Result | Transaction |", "|---|---|---|---|---|");
  for (const t of s.txs) out.push(`| ${t.who} | \`${cell(cut(t.call, 110))}\` | ${t.status} / ${t.exec} | ${cell(cut(String(t.returned ?? ""), 160))} | ${tx(t.hash)} |`);
  out.push("");
}
if (run.reconciliations?.length) {
  out.push("## Books", "", "After each phase the script compares the contract's balance with its books.", "");
  out.push("| When | Held | Owed | Balance | OK |", "|---|---|---|---|---|");
  for (const r of run.reconciliations) out.push(`| ${cell(r.label ?? r.when ?? "")} | ${gen(r.held)} | ${gen(r.owed)} | ${gen(r.balance)} | ${r.ok ? "yes" : "NO"} |`);
  out.push("");
}
const ui = new URL("../docs/ui-test.json", import.meta.url);
if (existsSync(ui)) {
  const t = JSON.parse(readFileSync(ui, "utf8"));
  if (t.contract === run.contract) {
    out.push("## MetaMask test", "", t.summary ?? "", "", "| Step | Result | Transaction |", "|---|---|---|");
    for (const s of t.steps) out.push(`| ${cell(s.step)} | ${cell(s.result)} | ${tx(s.hash)} |`);
    out.push("");
  }
}
writeFileSync(new URL("../docs/REPRODUCTION.md", import.meta.url), out.join("\n"));
console.log("wrote docs/REPRODUCTION.md");
