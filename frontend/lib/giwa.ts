/**
 * Finding an Ammora launch on GIWA Sepolia from the browser, before anything is sent to GenLayer: the GIWA explorer
 * gives the token's creation transaction and block, and GIWA's RPC gives the LaunchCreated log at that block. The
 * contract reads the same log again on every validator; this only fills in the form and shows what the launch claims.
 */

export const GIWA_RPC = "https://sepolia-rpc.giwa.io";
export const GIWA_EXPLORER = "https://sepolia-explorer.giwa.io";
const FACTORY = "0x35353a2dab7426eccae6f5fb267702a542ab68fa";
const TOPIC = "0x0d8c51804d67b6aa256e855176d3b6f5d0cc3657138b63947cc9eb5a1908d00a";

export interface Launch {
  token: string;
  block: number;
  creator: string;
  config: number;
  launchTx: string;
  metadataUri: string;
  meta: Record<string, unknown> | null;
  website: string;
  claimedX: string;
  claimedTg: string;
}

const word = (data: string, i: number) => data.slice(2 + 64 * i, 2 + 64 * (i + 1));

/** Same rules as the contract's handle(): an account name, or "" if the value is not one account. */
export function handle(value: unknown, kind: "x" | "tg"): string {
  const v = typeof value === "string" ? value.trim() : "";
  const m =
    kind === "x"
      ? /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/@?([A-Za-z0-9_]{1,15})\/?(?:[?#].*)?$/.exec(v)
      : /^(?:https?:\/\/)?(?:www\.)?(?:t|telegram)\.me\/([A-Za-z0-9_]{4,32})\/?(?:[?#].*)?$/.exec(v);
  const p = m ? null : (kind === "x" ? /^@?([A-Za-z0-9_]{1,15})$/ : /^@?([A-Za-z0-9_]{4,32})$/).exec(v);
  const h = (m?.[1] ?? p?.[1] ?? "").toLowerCase();
  return ["home", "share", "intent", "search", "i", "joinchat", "s"].includes(h) ? "" : h;
}

export function decodeDataUri(uri: string): string | null {
  const comma = uri.indexOf(",");
  if (!uri.startsWith("data:") || comma < 0) return null;
  const head = uri.slice(0, comma);
  const body = uri.slice(comma + 1);
  try {
    if (head.endsWith(";base64")) return new TextDecoder().decode(Uint8Array.from(atob(body), (c) => c.charCodeAt(0)));
    return decodeURIComponent(body);
  } catch {
    return null;
  }
}

export function decodeLog(log: { data: string; topics: string[]; transactionHash: string }) {
  const data = log.data;
  const off = Number(BigInt(`0x${word(data, 3)}`) / 32n);
  const n = Number(BigInt(`0x${word(data, off)}`));
  const hex = data.slice(2 + 64 * (off + 1), 2 + 64 * (off + 1) + 2 * n);
  const bytes = Uint8Array.from(hex.match(/../g) ?? [], (b) => parseInt(b, 16));
  return {
    token: `0x${log.topics[1].slice(-40)}`.toLowerCase(),
    creator: `0x${log.topics[3].slice(-40)}`.toLowerCase(),
    config: Number(BigInt(`0x${word(data, 0)}`)),
    launchTx: log.transactionHash,
    metadataUri: new TextDecoder().decode(bytes),
  };
}

async function json(url: string, init?: RequestInit) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return res.json();
}

/** The launch of `token` on Ammora's GIWA Sepolia factory, or an error saying why there is none. */
export async function findLaunch(token: string): Promise<Launch> {
  const t = token.toLowerCase();
  const addr = await json(`${GIWA_EXPLORER}/api/v2/addresses/${t}`).catch(() => null);
  const creation = addr?.creation_transaction_hash;
  if (!creation) throw new Error("The GIWA explorer knows no contract at this address.");
  const tx = await json(`${GIWA_EXPLORER}/api/v2/transactions/${creation}`);
  const block = Number(tx?.block_number);
  if (!Number.isSafeInteger(block) || block < 1) throw new Error("The GIWA explorer did not give the creation block.");
  const body = { jsonrpc: "2.0", id: 1, method: "eth_getLogs", params: [{ address: FACTORY, fromBlock: `0x${block.toString(16)}`, toBlock: `0x${block.toString(16)}`, topics: [TOPIC, `0x${"0".repeat(24)}${t.slice(2)}`] }] };
  const res = await json(GIWA_RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const logs = res?.result;
  if (!Array.isArray(logs) || logs.length !== 1) throw new Error("This token was not launched through Ammora's launch factory.");
  const launch = decodeLog(logs[0]);
  let meta: Record<string, unknown> | null = null;
  const raw = launch.metadataUri.startsWith("data:") ? decodeDataUri(launch.metadataUri) : null;
  try {
    const parsed = raw ? JSON.parse(raw) : null;
    meta = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    meta = null;
  }
  const site = meta?.website ?? meta?.external_url;
  return {
    ...launch,
    block,
    meta,
    website: typeof site === "string" ? site : "",
    claimedX: handle(meta?.twitter ?? meta?.x, "x"),
    claimedTg: handle(meta?.telegram, "tg"),
  };
}

/** Decode an ABI-encoded string return value ("" if it is not one). */
export function abiString(hex: string): string {
  try {
    const h = hex.startsWith("0x") ? hex.slice(2) : hex;
    if (h.length < 128) return "";
    const off = Number(BigInt(`0x${h.slice(0, 64)}`)) * 2;
    const n = Number(BigInt(`0x${h.slice(off, off + 64)}`));
    if (n > 200 || h.length < off + 64 + n * 2) return "";
    const bytes = Uint8Array.from(h.slice(off + 64, off + 64 + n * 2).match(/../g) ?? [], (b) => parseInt(b, 16));
    return new TextDecoder().decode(bytes).replace(/[\u0000-\u001f\u007f]/g, "").trim();
  } catch {
    return "";
  }
}

/** The token's own name() and symbol() on GIWA Sepolia. Display only: launch metadata and pages are judged on chain. */
export async function tokenName(token: string): Promise<{ name: string; symbol: string }> {
  const call = async (data: string) => {
    const body = { jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: token, data }, "latest"] };
    const res = await json(GIWA_RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return typeof res?.result === "string" ? abiString(res.result) : "";
  };
  const [name, symbol] = await Promise.all([call("0x06fdde03"), call("0x95d89b41")]);
  return { name: name.slice(0, 60), symbol: symbol.slice(0, 20) };
}

export const tokenUrl = (token: string) => `${GIWA_EXPLORER}/token/${token}`;
export const giwaTxUrl = (hash: string) => `${GIWA_EXPLORER}/tx/${hash}`;
