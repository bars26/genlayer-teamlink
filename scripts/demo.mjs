// Live demo on GenLayer Studio against real Ammora launches on GIWA Sepolia. Resumable: finished steps are kept in
// docs/demo-run.json and skipped on the next run.
//
//   node scripts/demo.mjs <contract> real        real launches nobody here controls (no wallet needed)
//   node scripts/demo.mjs <contract> lumen TOKEN BLOCK   the demo token launched for the demo site (after its bond)
//   node scripts/demo.mjs <contract> lumen-challenge|lumen-break|lumen-settle TOKEN
//   node scripts/demo.mjs <contract> lumen-recheck TOKEN BLOCK   after the address is back on the page

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { homedir } from "os";
import { createAccount, generatePrivateKey } from "genlayer-js";
import { client, fund, log, read, reconcile, reconciliations, setContract, sleep, write, GEN } from "./studio.mjs";

const [contract, phase, lumenToken, lumenBlock] = process.argv.slice(2);
if (!/^0x[0-9a-fA-F]{40}$/.test(contract || "")) throw new Error("usage: node scripts/demo.mjs <contract> real|lumen ...");
setContract(contract);

const DIR = `${homedir()}/.config/genlayer-demos`;
const KEYS = `${DIR}/teamlink-demo.json`;
mkdirSync(DIR, { recursive: true, mode: 0o700 });
const keys = existsSync(KEYS) ? JSON.parse(readFileSync(KEYS, "utf8")) : { scout: generatePrivateKey(), rival: generatePrivateKey() };
writeFileSync(KEYS, JSON.stringify(keys), { mode: 0o600 });
const scout = client(createAccount(keys.scout));
const rival = client(createAccount(keys.rival));

const OUT = new URL("../docs/demo-run.json", import.meta.url);
mkdirSync(new URL("../docs/", import.meta.url), { recursive: true });
const run = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : { contract, steps: [] };
if (run.contract !== contract) throw new Error(`docs/demo-run.json is for ${run.contract}`);
const save = () => writeFileSync(OUT, JSON.stringify({ ...run, reconciliations: [...(run.reconciliations || []), ...reconciliations] }, null, 2));

async function step(name, fn) {
  if (run.steps.some((s) => s.name === name)) return console.log(`skip ${name} (done)`);
  console.log(`\n== ${name}`);
  const before = log.length;
  const note = await fn();
  run.steps.push({ name, at: new Date().toISOString(), note: note ?? null, txs: log.slice(before) });
  save();
}
const link = async (token) => JSON.parse(await read(scout, "get_link", [token]));

const YUZU = { token: "0x8817f338a376d9f842a4dfb8a5ba012d59c16a51", block: 41470129n };
const ANVORA = { token: "0x40a36078c9de72ffaafa7ba0925e179c669e5d6e", block: 42290142n };

await fund(scout.account.address, 5n);
await fund(rival.account.address, 5n);
await sleep(3000);

if (phase === "real") {
  await step("yuzu: a launch that names ammora.org, which never mentions it", async () => {
    await write(scout, "scout", "check", [YUZU.token, YUZU.block, "https://ammora.org/"]);
    const l = await link(YUZU.token);
    return `${l.status}: ${l.reason}; website ${l.website}; site links X ${l.x_linked}`;
  });
  await step("anvora: the launch's X account is on its site, the token address is not", async () => {
    await write(scout, "scout", "check", [ANVORA.token, ANVORA.block, "https://anvora.vercel.app/"]);
    const l = await link(ANVORA.token);
    return `${l.status}: ${l.reason}; claimed X @${l.claimed_x}, linked from the site: ${l.x_linked}`;
  });
  await step("refused: a page that is not on the website the launch names", async () => {
    const row = await write(scout, "scout", "check", [ANVORA.token, ANVORA.block, "https://clearpad-giwa.vercel.app/"], 0n, { expectError: true });
    return row.refused;
  });
  await step("refused: the wrong launch block", async () => {
    const row = await write(scout, "scout", "check", ["0x1de495b3e533ba65dd774c9dca5571e4cc9d007f", 41609911n, "https://kiln-giwa.netlify.app/"], 0n, { expectError: true });
    return row.refused;
  });
  await reconcile(scout, "after the real launches");
  save();
} else if (phase === "lumen") {
  if (!/^0x[0-9a-fA-F]{40}$/.test(lumenToken || "") || !lumenBlock) throw new Error("lumen needs TOKEN BLOCK");
  const T = lumenToken.toLowerCase();
  const SITE = "https://teamlink-demo-bars26.vercel.app";
  await step("lumen: the demo site's official page names the token", async () => {
    await write(scout, "scout", "check", [T, BigInt(lumenBlock), `${SITE}/lumen.html`]);
    const l = await link(T);
    return `${l.status}: ${l.reason}; creator ${l.creator}; X linked ${l.x_linked}; bond ${l.bond}`;
  });
  console.log("next: the launch wallet bonds in the app, then run phase lumen-challenge");
  save();
} else if (phase === "lumen-challenge") {
  const T = lumenToken.toLowerCase();
  await step("lumen: a challenge while the page still names the token pays the team", async () => {
    await write(rival, "rival", "deposit", [], GEN);
    await write(rival, "rival", "challenge", [T]);
    const l = await link(T);
    return `${l.status}; challenger credit ${await read(rival, "credit_of", [rival.account.address])}`;
  });
  await reconcile(scout, "after a dismissed challenge");
  save();
} else if (phase === "lumen-break") {
  // The demo site took the address off lumen.html before this runs.
  const T = lumenToken.toLowerCase();
  await step(process.env.BREAK_NAME || "lumen: the page stops naming the token, a challenge holds the stake", async () => {
    await write(rival, "rival", "challenge", [T]);
    const l = await link(T);
    return `${l.status}; second reading from ${l.challenge_until} UTC; stake ${l.stake}; bond ${l.bond}`;
  });
  await reconcile(scout, "while challenged");
  save();
} else if (phase === "lumen-settle") {
  const T = lumenToken.toLowerCase();
  await step("lumen: the second reading confirms the break, the challenger takes stake and bond", async () => {
    const before = BigInt(await read(rival, "credit_of", [rival.account.address]));
    await write(scout, "scout", "settle", [T]);
    const l = await link(T);
    const after = BigInt(await read(rival, "credit_of", [rival.account.address]));
    return `${l.status}: ${l.reason}; bond ${l.bond}; challenger credit +${Number(after - before) / 1e18} GEN`;
  });
  await reconcile(scout, "after a settled challenge");
  save();
} else if (phase === "lumen-recheck") {
  // The demo site put the address back on lumen.html before this runs.
  const T = lumenToken.toLowerCase();
  await step("lumen: the address is back on the page, a new check links it again without a bond", async () => {
    await write(scout, "scout", "check", [T, BigInt(lumenBlock), "https://teamlink-demo-bars26.vercel.app/lumen.html"]);
    const l = await link(T);
    return `${l.status}: ${l.reason}; X linked ${l.x_linked}; bond ${l.bond}`;
  });
  await reconcile(scout, "after the re-check");
  save();
}
