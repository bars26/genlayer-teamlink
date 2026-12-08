/** Records as TeamLink's views return them (JSON; GEN amounts are atto-GEN strings), and display helpers. */

export type Status = "LINKED" | "NOT_LINKED" | "UNCLEAR" | "CHALLENGED";

export interface Link {
  token: string;
  block: number;
  curve: string;
  creator: string;
  config: number;
  launch_tx: string;
  metadata_sha256: string;
  website: string;
  claimed_x: string;
  claimed_tg: string;
  page_url: string;
  status: Status;
  reason: string;
  x_linked: boolean;
  tg_linked: boolean;
  title: string;
  quote: string;
  evidence: string;
  text_chars: number;
  checked_at: string;
  linked_at: string;
  bond: string;
  unbond_after: string;
  stake_for: string;
  challenger: string;
  stake: string;
  challenge_until: string;
  settle_tries: number;
  n_rulings: number;
  index: number;
}

export interface Ruling {
  n: number;
  kind: "check" | "challenge" | "settle";
  at: string;
  by: string;
  page_url: string;
  change: string;
  outcome: "LINKED" | "NOT_LINKED" | "UNCLEAR" | "REFUSED";
  reason: string;
  state: string;
  role?: string;
  title?: string;
  quote?: string;
  evidence?: string;
  text_chars?: number;
  address_on_page?: number;
  site_x?: string[];
  site_tg?: string[];
  x_linked?: boolean;
  tg_linked?: boolean;
}

export interface Totals {
  links: number;
  held: string;
  owed: string;
  withdrawn: string;
}

export const LIST_LIMIT = 25;
export const MIN_BOND = 10n ** 17n;
export const TOKEN_RE = /^0x[0-9a-fA-F]{40}$/;

export function wei(v: string | number | bigint | undefined): bigint {
  try {
    return BigInt(v ?? 0);
  } catch {
    return 0n;
  }
}

export function formatGen(v: string | bigint | undefined, digits = 4): string {
  return (Number(wei(v)) / 1e18).toLocaleString("en-US", { maximumFractionDigits: digits });
}

export function parseGen(input: string): bigint | null {
  const t = input.trim();
  if (!/^\d{1,6}(\.\d{1,18})?$/.test(t)) return null;
  const [whole, frac = ""] = t.split(".");
  return BigInt(whole) * 10n ** 18n + BigInt(frac.padEnd(18, "0"));
}

export const sameAddress = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** Contract times are UTC without a zone. */
export const at = (iso: string) => Date.parse(`${iso}Z`);

export function formatTime(iso: string): string {
  return iso ? `${iso.slice(0, 16).replace("T", " ")} UTC` : "";
}

export function timeLeft(iso: string, now: number): string {
  const min = Math.ceil((at(iso) - now) / 60_000);
  if (min <= 0) return "now";
  if (min < 60) return `in ${min} min`;
  if (min < 2880) return `in ${Math.floor(min / 60)} h ${min % 60} min`;
  return `in ${Math.floor(min / 1440)} days`;
}

export const short = (a: string) => (a && a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a);

export const STATUS: Record<Status, { label: string; tone: "good" | "bad" | "muted" | "busy"; blurb: string }> = {
  LINKED: { label: "Same team", tone: "good", blurb: "The launch names this website, and the website presents the token as its own." },
  NOT_LINKED: { label: "Not linked", tone: "bad", blurb: "The website does not present this token as its own, or the launch does not name it." },
  UNCLEAR: { label: "Not settled", tone: "muted", blurb: "No firm reading yet. Check again later." },
  CHALLENGED: { label: "Under challenge", tone: "busy", blurb: "A challenge found the link broken. A second reading decides." },
};

export type Action = "bond" | "unbond" | "release" | "challenge" | "settle" | "check";

/** What the connected wallet can do with this link right now (the contract checks again). */
export function actionsFor(l: Link, who: string | null | undefined, now: number): Set<Action> {
  const out = new Set<Action>();
  if (l.status !== "CHALLENGED") out.add("check");
  const team = sameAddress(who, l.creator);
  const bonded = wei(l.bond) > 0n;
  if (team && l.status === "LINKED" && !l.unbond_after) out.add("bond");
  if (team && bonded && !l.unbond_after && l.status !== "CHALLENGED") out.add("unbond");
  if (bonded && l.unbond_after && at(l.unbond_after) <= now && l.status === "LINKED") out.add("release");
  if (!team && bonded && (l.status === "LINKED" || l.status === "UNCLEAR")) out.add("challenge");
  if (l.status === "CHALLENGED" && at(l.challenge_until) <= now) out.add("settle");
  return out;
}
