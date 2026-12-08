"use client";

import { Check, Loader2, X as Cross } from "lucide-react";
import { useState } from "react";
import { MIN_BOND, STATUS, actionsFor, formatGen, formatTime, parseGen, sameAddress, short, timeLeft, wei, type Link, type Ruling } from "@/lib/contracts/types";
import { giwaTxUrl, tokenUrl } from "@/lib/giwa";
import { useWallet } from "@/lib/genlayer/wallet";
import { useLink, useTokenName, useWrite } from "@/lib/hooks/useTeamLink";
import { useNow } from "@/lib/hooks/useNow";
import { addressUrl } from "@/lib/network";
import { Field, Notice, StateTag } from "./Field";
import { CheckForm } from "./LinkList";
import { Pager } from "./Pager";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

function Claim({ label, value, ok, href }: { label: string; value: string; ok: boolean | null; href?: string }) {
  return (
    <li className="flex items-center gap-2">
      {ok === null ? <span className="w-4" /> : ok ? <Check className="size-4 text-accent" /> : <Cross className="size-4 text-destructive" />}
      <span className="w-32 text-muted-foreground">{label}</span>
      {value ? (
        href ? <a className="break-all underline" href={href} target="_blank" rel="noopener noreferrer">{value}</a> : <span className="break-all">{value}</span>
      ) : (
        <span className="text-muted-foreground">none claimed</span>
      )}
    </li>
  );
}

function RulingItem({ r }: { r: Ruling }) {
  const tone = r.outcome === "LINKED" ? "good" : r.outcome === "NOT_LINKED" ? "bad" : "muted";
  return (
    <li className="space-y-1 rounded-lg border border-border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <StateTag tone={tone}>{r.outcome.replace("_", " ").toLowerCase()}</StateTag>
        <span className="font-medium capitalize">{r.kind}</span>
        <span className="text-muted-foreground">{formatTime(r.at)} · by <span className="mono">{short(r.by)}</span></span>
      </div>
      <p>{r.reason}. <span className="text-muted-foreground">Change: {r.change}.</span></p>
      {r.role && r.role !== "ABSENT" && <p className="text-muted-foreground">The model read the token as: {r.role.toLowerCase()}.</p>}
      {r.quote && <blockquote className="border-l-2 border-border pl-3 text-muted-foreground">…{r.quote}…</blockquote>}
      <p className="break-all text-xs text-muted-foreground">Page {r.page_url}{r.evidence ? ` · passages sha256 ${r.evidence.slice(0, 16)}…` : ""}</p>
    </li>
  );
}

function Actions({ l }: { l: Link }) {
  const { address } = useWallet();
  const { write, pending } = useWrite();
  const now = useNow();
  const can = actionsFor(l, address, now);
  const [bond, setBond] = useState("0.5");
  const amount = parseGen(bond);
  const team = sameAddress(address, l.creator);
  const busy = (k: string) => pending === k && <Loader2 className="animate-spin" />;
  const go = (vars: Parameters<typeof write>[0]) => write(vars).catch(() => {});
  if (!address) return <p className="text-sm text-muted-foreground">Connect a wallet to bond, challenge or settle this link.</p>;
  return (
    <div className="space-y-4 text-sm">
      {team && <Notice>You are connected with the wallet that launched this token, so you can back the link with a bond.</Notice>}
      {can.has("bond") && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (amount && amount > 0n) go({ kind: "bond", token: l.token, amount });
          }}
        >
          <Field label="Add to the bond (GEN)" hint={wei(l.bond) === 0n ? `At least ${formatGen(MIN_BOND)} GEN.` : undefined}>
            <Input value={bond} onChange={(e) => setBond(e.target.value)} inputMode="decimal" className="w-32" />
          </Field>
          <Button type="submit" disabled={!amount || (wei(l.bond) + amount < MIN_BOND) || !!pending}>{busy("bond")}Bond</Button>
        </form>
      )}
      <div className="flex flex-wrap gap-2">
        {can.has("challenge") && (
          <Button variant="secondary" disabled={!!pending} onClick={() => go({ kind: "challenge", token: l.token, stake: wei(l.stake_for) })}>
            {busy("challenge")}Challenge ({formatGen(l.stake_for)} GEN stake)
          </Button>
        )}
        {can.has("settle") && <Button disabled={!!pending} onClick={() => go({ kind: "settle", token: l.token })}>{busy("settle")}Second reading: settle</Button>}
        {can.has("unbond") && <Button variant="secondary" disabled={!!pending} onClick={() => go({ kind: "unbond", token: l.token })}>{busy("unbond")}Ask for the bond back</Button>}
        {can.has("release") && <Button disabled={!!pending} onClick={() => go({ kind: "release", token: l.token })}>{busy("release")}Release the bond</Button>}
        {can.has("check") && (
          <Button variant="secondary" disabled={!!pending} onClick={() => go({ kind: "check", token: l.token, block: l.block, pageUrl: l.page_url })}>
            {busy("check")}Check this page again
          </Button>
        )}
      </div>
      {can.has("challenge") && (
        <p className="text-muted-foreground">
          A challenge re-reads the page. If it still names the token, your stake goes to the team. If it does not, your stake is held and a second
          reading two hours later decides: still missing, and you get your stake back plus the {formatGen(l.bond)} GEN bond; back on the page, and you
          get your stake back. An unclear reading takes nothing. A page that renders without the address counts as missing it, however short.
        </p>
      )}
      {wei(l.bond) > 0n && l.status === "UNCLEAR" && (
        <p className="text-muted-foreground">
          A challenge ended after five unclear readings. The bond stays held and can be challenged again; it can only go back to the team
          after a check finds the page presenting the token.
        </p>
      )}
      {l.status === "CHALLENGED" && !can.has("settle") && <p className="text-muted-foreground">The second reading opens {timeLeft(l.challenge_until, now)} ({formatTime(l.challenge_until)}). Anyone can then settle it.</p>}
      {l.unbond_after && !can.has("release") && l.status !== "UNCLEAR" && <p className="text-muted-foreground">The bond can be released {timeLeft(l.unbond_after, now)} ({formatTime(l.unbond_after)}). It can be challenged until then.</p>}
    </div>
  );
}

export function LinkView({ token }: { token: string }) {
  const [start, setStart] = useState(0);
  const { data, error, isLoading, refetch } = useLink(token, start);
  const named = useTokenName(token);
  if (isLoading) return <p className="text-sm text-muted-foreground">Reading the contract…</p>;
  if (error) return <Notice retry={() => refetch()}>Could not read the contract: {error.message}</Notice>;
  const l = data?.link;
  if (!l)
    return (
      <div className="space-y-6">
        <h1 className="display text-3xl">Not checked yet</h1>
        <p className="mono break-all text-sm">{token}</p>
        <CheckForm initial={token} />
      </div>
    );
  const s = STATUS[l.status];
  const checked = l.status === "LINKED" || l.status === "CHALLENGED";
  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <a href="#/" className="text-sm text-accent underline">All launches</a>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="display text-3xl">
            {named.name || named.symbol || l.title || "Ammora launch"}
            {named.name && named.symbol && <span className="ml-2 text-xl text-muted-foreground">{named.symbol}</span>}
          </h1>
          <StateTag tone={s.tone}>{s.label}</StateTag>
          {wei(l.bond) > 0n && <StateTag tone="open">{formatGen(l.bond)} GEN bond</StateTag>}
        </div>
        <p className="text-sm">{s.blurb} {l.reason && <span className="text-muted-foreground">Last reading: {l.reason}.</span>}</p>
        <p className="text-sm text-muted-foreground">Not a safety rating: a scam team can link its own token to its own site. It tells you who is behind the token.</p>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-lg border border-border bg-card p-5 text-sm">
          <h2 className="text-lg font-semibold">On GIWA</h2>
          <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[8rem_1fr]">
            <dt className="text-muted-foreground">Token</dt>
            <dd><a className="mono break-all underline" href={tokenUrl(l.token)} target="_blank" rel="noopener noreferrer">{l.token}</a></dd>
            <dt className="text-muted-foreground">Launched by</dt>
            <dd className="mono break-all">{l.creator}</dd>
            <dt className="text-muted-foreground">Launch</dt>
            <dd>block {l.block} · Config #{l.config} · <a className="underline" href={giwaTxUrl(l.launch_tx)} target="_blank" rel="noopener noreferrer">transaction</a></dd>
          </dl>
          <h2 className="pt-2 text-lg font-semibold">What the launch claims</h2>
          <ul className="space-y-1">
            <Claim label="Website" value={l.website} ok={l.website ? checked : null} href={l.website || undefined} />
            <Claim label="Page read" value={l.page_url} ok={null} href={l.page_url} />
            <Claim label="X account" value={l.claimed_x && `@${l.claimed_x}`} ok={l.claimed_x ? l.x_linked : null} href={l.claimed_x ? `https://x.com/${l.claimed_x}` : undefined} />
            <Claim label="Telegram" value={l.claimed_tg && `t.me/${l.claimed_tg}`} ok={l.claimed_tg ? l.tg_linked : null} href={l.claimed_tg ? `https://t.me/${l.claimed_tg}` : undefined} />
          </ul>
          <p className="text-muted-foreground">A tick on X or Telegram means the website itself links to that account. Validators read the page; they cannot log in to X.</p>
          {l.quote && <blockquote className="border-l-2 border-accent pl-3">…{l.quote}…</blockquote>}
          <p className="text-xs text-muted-foreground">Checked {formatTime(l.checked_at)}{l.linked_at ? ` · last linked ${formatTime(l.linked_at)}` : ""}</p>
        </section>
        <section className="space-y-3 rounded-lg border border-border bg-card p-5">
          <h2 className="text-lg font-semibold">Bond and challenges</h2>
          <p className="text-sm text-muted-foreground">
            {wei(l.bond) > 0n
              ? `The launch wallet has bonded ${formatGen(l.bond)} GEN on this link. Anyone who shows the page no longer names the token takes it.`
              : "No bond yet. Only the wallet that launched the token can bond it, which also proves it holds that key."}
          </p>
          {l.status === "CHALLENGED" && (
            <p className="text-sm">
              Challenged by <a className="mono underline" href={addressUrl(l.challenger)} target="_blank" rel="noopener noreferrer">{short(l.challenger)}</a> with a {formatGen(l.stake)} GEN stake
              {l.settle_tries ? ` · ${l.settle_tries} unclear second reading${l.settle_tries > 1 ? "s" : ""} so far` : ""}.
            </p>
          )}
          <Actions l={l} />
        </section>
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Readings</h2>
        <ul className="space-y-2">{data!.rulings.map((r) => <RulingItem key={r.n} r={r} />)}</ul>
        <Pager start={start} total={data!.total} onStart={setStart} />
      </section>
    </div>
  );
}
