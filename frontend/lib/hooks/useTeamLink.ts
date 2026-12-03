"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import TeamLink, { type TxProgress, type TxResult } from "../contracts/TeamLink";
import { tokenName } from "../giwa";
import { readLink, readLinks, type LinksView, type LinkView, type ReadFn } from "../contracts/read";
import { formatGen, formatTime } from "../contracts/types";
import { isOnGenLayerNetwork, switchToGenLayerNetwork } from "../genlayer/client";
import { useWallet } from "../genlayer/wallet";
import { currentNetwork, hasContract } from "../network";
import { TxError, classifyError } from "../utils/errors";
import { error, success } from "../utils/toast";
import { startTx, updateTx, type TxKind } from "./useTxLog";

export function useTeamLink(): TeamLink | null {
  const { address } = useWallet();
  return useMemo(() => (hasContract() ? new TeamLink(currentNetwork(), address) : null), [address]);
}

// --- reads -----------------------------------------------------------------------------------------------------

/** For a minute after a write, read the contract directly: the cached route may still show the state before it. */
let directUntil = 0;

async function viaRoute<T>(params: Record<string, string>): Promise<T> {
  const res = await fetch(`/api/registry?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(60_000) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
  return body as T;
}

function useView<T>(key: unknown[], params: Record<string, string> | null, direct: (read: ReadFn) => Promise<T>) {
  const contract = useTeamLink();
  return useQuery<T, Error>({
    queryKey: ["view", ...key],
    enabled: !!params && !!contract,
    queryFn: async () => {
      if (Date.now() >= directUntil) {
        try {
          return await viaRoute<T>(params!);
        } catch {
          // The server's own budget may be used up; try with this browser's.
        }
      }
      return direct(contract!.read);
    },
    staleTime: 20_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export const useLinks = (start: number) => useView<LinksView>(["links", start], { start: String(start) }, (read) => readLinks(read, start));

export const useLink = (token: string | null, start: number) =>
  useView<LinkView>(["link", token, start], token ? { token: token.toLowerCase(), start: String(start) } : null, (read) => readLink(read, token!, start));

/** The token's name and symbol from GIWA, cached for the session; empty while loading or if GIWA does not answer. */
export function useTokenName(token: string) {
  const { data } = useQuery({
    queryKey: ["tokenName", token.toLowerCase()],
    queryFn: () => tokenName(token.toLowerCase()),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  return data ?? { name: "", symbol: "" };
}

export function useCredit() {
  const contract = useTeamLink();
  const { address } = useWallet();
  return useQuery({
    queryKey: ["credit", address],
    enabled: !!contract && !!address,
    queryFn: () => contract!.creditOf(address!),
    staleTime: 20_000,
    retry: false,
  });
}

// --- writes ----------------------------------------------------------------------------------------------------

export type WriteVars =
  | { kind: "check"; token: string; block: number; pageUrl: string }
  | { kind: "bond"; token: string; amount: bigint }
  | { kind: "challenge"; token: string; stake: bigint }
  | { kind: "unbond" | "release" | "settle"; token: string }
  | { kind: "withdraw" };

export const WRITE_LABEL: Record<TxKind, string> = {
  check: "Check the link",
  bond: "Bond the link",
  unbond: "Ask for the bond back",
  release: "Release the bond",
  challenge: "Challenge the link",
  settle: "Settle the challenge",
  withdraw: "Withdraw your GEN",
};

type Outcome = { outcome: string; reason: string; change: string; status: string };

function outcomeOf(result: TxResult): Outcome {
  try {
    const out = typeof result.returned === "string" ? JSON.parse(result.returned) : result.returned;
    if (out && typeof out === "object" && "outcome" in out) return out as Outcome;
  } catch {
    // handled below
  }
  throw new TxError({
    kind: "accepted_no_effect",
    phase: "verify",
    txHash: result.txHash,
    message: "The transaction finished, but its result could not be read here.",
    hint: "Refresh the page to see what changed before you send anything again.",
    detail: String(result.returned),
  });
}

const sentence = (o: Outcome) => `${o.outcome === "LINKED" ? "Linked" : o.outcome === "NOT_LINKED" ? "Not linked" : "Unclear"}: ${o.reason}.`;

export function useWrite() {
  const contract = useTeamLink();
  const { address } = useWallet();
  const qc = useQueryClient();
  const [pending, setPending] = useState<TxKind | null>(null);

  const mutation = useMutation({
    mutationFn: async (vars: WriteVars) => {
      const target = "token" in vars ? vars.token : "";
      const logId = startTx(vars.kind, target);
      setPending(vars.kind);
      const on = (p: TxProgress) =>
        updateTx(logId, {
          state: p.step === "awaiting_wallet" ? "awaiting_wallet" : "confirming",
          txHash: p.txHash,
          progress: p.message,
        });
      try {
        if (!contract) throw new TxError({ kind: "unknown", phase: "send", message: "The contract address is not configured." });
        if (!address) throw new TxError({ kind: "wallet_missing", phase: "send", message: "No wallet is connected." });
        if (!(await isOnGenLayerNetwork())) {
          try {
            await switchToGenLayerNetwork();
          } catch (err) {
            throw classifyError(err, "send");
          }
        }
        /** Bonds and stakes come from deposited credit, so deposit what is missing in a transaction of its own first. */
        const topUp = async (needed: bigint) => {
          const credit = await contract.creditOf(address);
          if (credit >= needed) return;
          const missing = needed - credit;
          await contract.deposit(missing, (p) => on({ ...p, message: `Step 1 of 2, deposit ${formatGen(missing)} GEN: ${p.message ?? ""}` }));
          updateTx(logId, { txHash: undefined, progress: "Step 2 of 2: preparing the transaction." });
        };
        let result: TxResult;
        let note = "Done.";
        switch (vars.kind) {
          case "check": {
            result = await contract.check(vars.token, vars.block, vars.pageUrl, on);
            const o = outcomeOf(result);
            note = `${sentence(o)}${o.change.startsWith("none") ? ` The link did not change (${o.change.replace(/^none: ?/, "")}).` : ""}`;
            break;
          }
          case "bond":
            await topUp(vars.amount);
            result = await contract.bond(vars.token, vars.amount, on);
            note = `The link is backed by ${formatGen(String(result.returned ?? vars.amount))} GEN. Anyone who proves it broken can take it.`;
            break;
          case "unbond":
            result = await contract.unbond(vars.token, on);
            note = `The bond can be released from ${formatTime(String(result.returned ?? ""))}. Until then it can still be challenged.`;
            break;
          case "release":
            result = await contract.release(vars.token, on);
            note = "The bond is back in the launch wallet's credit.";
            break;
          case "challenge": {
            await topUp(vars.stake);
            result = await contract.challenge(vars.token, on);
            const o = outcomeOf(result);
            note =
              o.status === "CHALLENGED"
                ? `${sentence(o)} Your ${formatGen(vars.stake)} GEN stake is held; a second reading in two hours decides.`
                : o.outcome === "LINKED"
                  ? `The page still names the token. Your ${formatGen(vars.stake)} GEN stake went to the team.`
                  : "The reading was unclear, so nothing changed and no stake was taken.";
            break;
          }
          case "settle": {
            result = await contract.settle(vars.token, on);
            const o = outcomeOf(result);
            note = `${sentence(o)} ${o.change.replace(/^./, (c) => c.toUpperCase())}.`;
            break;
          }
          case "withdraw":
            result = await contract.withdraw(on);
            note = "GEN is on its way to your wallet; it arrives once the transaction is finalized.";
            break;
        }
        updateTx(logId, { state: "accepted", txHash: result.txHash, status: result.status, executionResult: result.executionResult, progress: note });
        return { kind: vars.kind, txHash: result.txHash, note };
      } catch (err) {
        const e = classifyError(err, "send");
        updateTx(logId, { state: "failed", txHash: e.txHash, error: { kind: e.kind, message: e.message, hint: e.hint, detail: e.detail, phase: e.phase } });
        error(`${WRITE_LABEL[vars.kind]}: not done`, { description: [e.message, e.hint].filter(Boolean).join(" "), duration: 12000 });
        throw e;
      } finally {
        setPending(null);
        directUntil = Date.now() + 60_000;
        for (const queryKey of [["view"], ["credit"], ["genBalance"]]) qc.invalidateQueries({ queryKey });
      }
    },
    onSuccess: ({ kind, note }) => success(WRITE_LABEL[kind], { description: note, duration: 12000 }),
  });

  return { write: mutation.mutateAsync, pending };
}
