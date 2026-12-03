// Spike runner: deploys spike/probe.py to GenLayer Studio with a throwaway account and runs probes.
//   node spike/run.mjs deploy
//   node spike/run.mjs probe NAME TOKEN BLOCK PAGE_URL
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { homedir } from "os";
import { createAccount, createClient, generatePrivateKey } from "genlayer-js";
import { studionet } from "genlayer-js/chains";

const RPC = "https://studio.genlayer.com/api";
const DIR = `${homedir()}/.config/genlayer-demos`;
const KEYS = `${DIR}/teamlink-spike.json`;
const V2 = process.env.SPIKE === "2";
const OUT = new URL(V2 ? "./results2.jsonl" : "./results.jsonl", import.meta.url);
mkdirSync(DIR, { recursive: true, mode: 0o700 });
const saved = existsSync(KEYS) ? JSON.parse(readFileSync(KEYS, "utf8")) : { key: generatePrivateKey() };
const save = () => writeFileSync(KEYS, JSON.stringify(saved), { mode: 0o600 });
save();
const account = createAccount(saved.key);
const client = createClient({ chain: studionet, endpoint: RPC, account });
const rpc = async (method, params) => (await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json()).result;
const fees = async (t) => { const e = await client.estimateTransactionFees({ leaderTimeunitsAllocation: t, validatorTimeunitsAllocation: t }); return { distribution: e.distribution, feeValue: e.feeValue }; };
const sentHash = (err) => /Timed out while waiting for transaction with hash "(0x[0-9a-f]{64})"/i.exec(String(err?.message || err))?.[1];

async function outcome(hash) {
  const receipt = await client.waitForTransactionReceipt({ hash, status: "ACCEPTED", retries: 200, interval: 6000 });
  let tx = receipt;
  for (let i = 0; i < 60; i++) {
    const rounds = tx?.consensus_history?.consensus_results ?? [];
    if (!rounds.length || ["Accepted", "Undetermined"].includes(rounds.at(-1)?.consensus_round)) break;
    await new Promise((r) => setTimeout(r, 5000));
    tx = await client.getTransaction({ hash });
  }
  return tx;
}

const [cmd, name, token, block, url] = process.argv.slice(2);
if (cmd === "deploy") {
  await rpc("sim_fundAccount", [account.address, 20 * 1e18]);
  await new Promise((r) => setTimeout(r, 3000));
  const code = readFileSync(new URL(V2 ? "./probe2.py" : "./probe.py", import.meta.url), "utf8");
  const hash = await client.deployContract({ code, args: [], leaderOnly: false, fees: await fees(300n) }).catch((e) => sentHash(e) || Promise.reject(e));
  console.log("deploy tx", hash);
  const r = await outcome(hash);
  const lr = [r?.consensus_data?.leader_receipt].flat()[0];
  if (lr?.execution_result !== "SUCCESS") { console.error("deploy failed", JSON.stringify(lr?.result ?? r).slice(0, 600)); process.exit(1); }
  saved[V2 ? "contract2" : "contract"] = r.data?.contract_address ?? r.to_address ?? r.recipient;
  save();
  console.log("contract", saved[V2 ? "contract2" : "contract"]);
} else if (cmd === "probe" || cmd === "classify") {
  const target = V2 ? saved.contract2 : saved.contract;
  const call = cmd === "classify" ? { functionName: "classify", args: [name, token, block] } : { functionName: "probe", args: [name, token, BigInt(block), url] };
  await rpc("sim_fundAccount", [account.address, 5 * 1e18]);
  const t0 = Date.now();
  const hash = await client.writeContract({ address: target, ...call, value: 0n, fees: await fees(500n) }).catch((e) => sentHash(e) || Promise.reject(e));
  console.log(name, "tx", hash);
  const tx = await outcome(hash);
  const rounds = tx?.consensus_history?.consensus_results ?? [];
  const lr = [tx?.consensus_data?.leader_receipt].flat()[0];
  let result = null;
  try { result = JSON.parse(lr?.result?.payload?.readable ? JSON.parse(lr.result.payload.readable) : "null"); } catch { result = lr?.result?.payload?.readable ?? null; }
  const votes = tx?.consensus_data?.validators?.map((v) => v?.vote) ?? [];
  const row = { at: new Date().toISOString(), name, token, block: Number(block), url, hash, status: tx?.status_name ?? tx?.status, round: rounds.at(-1)?.consensus_round, rotations: rounds.length - 1, leader_model: lr?.node_config?.primary_model?.model, votes, exec: lr?.execution_result, seconds: Math.round((Date.now() - t0) / 1000), result };
  appendFileSync(OUT, JSON.stringify(row) + "\n");
  console.log(JSON.stringify(row, null, 1).slice(0, 2500));
}
