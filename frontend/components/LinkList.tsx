"use client";

import { Loader2, Search } from "lucide-react";
import { useState } from "react";
import { STATUS, TOKEN_RE, formatGen, short, wei, type Link } from "@/lib/contracts/types";
import { findLaunch, type Launch } from "@/lib/giwa";
import { useWallet } from "@/lib/genlayer/wallet";
import { useLinks, useTokenName, useWrite } from "@/lib/hooks/useTeamLink";
import { Field, Notice, StateTag } from "./Field";
import { Pager } from "./Pager";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

export function LinkRow({ l }: { l: Link }) {
  const s = STATUS[l.status];
  const t = useTokenName(l.token);
  return (
    <li>
      <a href={`#/${l.token}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border bg-card p-4 hover:border-accent">
        <StateTag tone={s.tone}>{s.label}</StateTag>
        <span className="mono text-sm">{short(l.token)}</span>
        {t.name || t.symbol ? (
          <span className="text-sm font-medium">
            {t.name || t.symbol}
            {t.name && t.symbol && <span className="ml-1 font-normal text-muted-foreground">{t.symbol}</span>}
          </span>
        ) : (
          l.title && <span className="text-sm">{l.title}</span>
        )}
        <span className="text-sm text-muted-foreground">{host(l.website) || "no website"}</span>
        {wei(l.bond) > 0n && <span className="ml-auto text-sm font-medium">{formatGen(l.bond)} GEN bond</span>}
      </a>
    </li>
  );
}

export function LinkList() {
  const [start, setStart] = useState(0);
  const { data, error, isLoading, refetch } = useLinks(start);
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-2xl font-semibold">Checked launches</h2>
        {data && (
          <p className="text-sm text-muted-foreground">
            {data.total} checked · {formatGen(data.totals.held)} GEN in bonds and open stakes
          </p>
        )}
      </div>
      {isLoading && <p className="text-sm text-muted-foreground">Reading the contract…</p>}
      {error && <Notice retry={() => refetch()}>Could not read the contract: {error.message}</Notice>}
      {data && data.total === 0 && <Notice>No launch has been checked yet.</Notice>}
      <ul className="space-y-2">{data?.links.map((l) => <LinkRow key={l.token} l={l} />)}</ul>
      {data && <Pager start={start} total={data.total} onStart={setStart} />}
    </section>
  );
}

/** Find an Ammora launch on GIWA, show what it claims, and ask validators to check one page of the named website. */
export function CheckForm({ initial = "" }: { initial?: string }) {
  const { address } = useWallet();
  const { write, pending } = useWrite();
  const [token, setToken] = useState(initial);
  const [launch, setLaunch] = useState<Launch>();
  const [page, setPage] = useState("");
  const [looking, setLooking] = useState(false);
  const [problem, setProblem] = useState<string>();

  const look = async () => {
    setProblem(undefined);
    setLaunch(undefined);
    if (!TOKEN_RE.test(token.trim())) return setProblem("Enter the token's 0x address (40 hex digits).");
    setLooking(true);
    try {
      const l = await findLaunch(token.trim());
      setLaunch(l);
      setPage(l.website.startsWith("https://") ? l.website : "");
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e));
    } finally {
      setLooking(false);
    }
  };

  const pageOk = /^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(:[0-9]{1,5})?(\/[!-~]*)?$/.test(page) && page.length <= 400;
  return (
    <section className="brand-card space-y-4 p-5">
      <h2 className="text-xl font-semibold">Check a launch</h2>
      <p className="text-sm text-muted-foreground">
        Paste an Ammora token address from GIWA Sepolia. The app finds its launch and shows what the launch metadata claims. Then choose the page of that
        website that names the token: validators read it themselves.
      </p>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          look();
        }}
      >
        <div className="min-w-72 flex-1">
          <Field label="Token address">
            <Input value={token} onChange={(e) => setToken(e.target.value.trim())} placeholder="0x…" className="mono" />
          </Field>
        </div>
        <Button type="submit" variant="secondary" disabled={looking}>
          {looking ? <Loader2 className="animate-spin" /> : <Search />}
          Find the launch
        </Button>
      </form>
      {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      {launch && (
        <div className="space-y-3 text-sm">
          <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-[10rem_1fr]">
            <dt className="text-muted-foreground">Launched by</dt>
            <dd className="mono break-all">{launch.creator}</dd>
            <dt className="text-muted-foreground">Block · Config</dt>
            <dd>{launch.block} · #{launch.config}</dd>
            <dt className="text-muted-foreground">Website it names</dt>
            <dd className="break-all">{launch.website || (launch.meta ? "none" : "metadata is not on chain; validators will fetch it")}</dd>
            <dt className="text-muted-foreground">X · Telegram</dt>
            <dd>{launch.claimedX ? `@${launch.claimedX}` : "none"} · {launch.claimedTg ? `t.me/${launch.claimedTg}` : "none"}</dd>
          </dl>
          {launch.meta && !launch.website && (
            <Notice>This launch names no website, so there is nothing to link it to. A check would be refused.</Notice>
          )}
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!pageOk) return setProblem("The page needs a plain https:// address of up to 400 characters.");
              write({ kind: "check", token: launch.token, block: launch.block, pageUrl: page }).catch(() => {});
            }}
          >
            <Field label="Page that names the token" hint="Must be on the website the launch names (or a subdomain of it).">
              <Input value={page} onChange={(e) => setPage(e.target.value.trim())} placeholder="https://…" />
            </Field>
            <Button type="submit" disabled={!address || !!pending || !pageOk}>
              {pending === "check" && <Loader2 className="animate-spin" />}
              {address ? "Ask validators to check" : "Connect a wallet to check"}
            </Button>
            <a className="ml-3 text-accent underline" href={`#/${launch.token}`}>Open this token</a>
          </form>
        </div>
      )}
    </section>
  );
}
