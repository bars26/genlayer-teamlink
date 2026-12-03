import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import type { Network } from "../network";
import type { Link } from "./types";
import type { ReadFn } from "./read";
import { TxError, classifyError, rawMessage } from "../utils/errors";
import { withBackoff } from "../utils/retry";
import { takeSlot } from "../utils/rateBudget";

export type TxStep = "awaiting_wallet" | "submitted" | "retrying" | "accepted";

export interface TxProgress {
  step: TxStep;
  txHash?: string;
  message?: string;
}

export interface TxResult {
  txHash: string;
  status: string;
  executionResult: string;
  receipt: any;
  /** The contract method's return value (an id, an amount, or a reading's result as JSON). */
  returned?: unknown;
}

/**
 * Pull the contract-execution outcome out of a consensus receipt.
 *   result.status "rollback" -> the contract raised; payload is its message.
 *   result.status "return"   -> payload.readable is the JSON-encoded return value.
 */
export function executionOutcome(receipt: any): { result: string; message: string; returned: unknown } {
  const lr = receipt?.consensus_data?.leader_receipt;
  const first = Array.isArray(lr) ? lr[0] : lr;
  const result = String(first?.execution_result ?? receipt?.execution_result ?? "UNKNOWN");
  const r = first?.result ?? {};
  let returned: unknown = undefined;
  if (r?.status === "return") {
    const readable = r?.payload?.readable;
    try {
      returned = typeof readable === "string" ? JSON.parse(readable) : readable;
    } catch {
      returned = readable;
    }
  }
  const g = first?.genvm_result ?? {};
  const message = [
    r?.status === "rollback" && typeof r?.payload === "string" ? r.payload : "",
    g.error_description,
    typeof g.stderr === "string" ? (g.stderr.match(/UserError[^\n]*/)?.[0] ?? "") : "",
    Array.isArray(g.raw_error?.causes) ? g.raw_error.causes.join(",") : "",
  ]
    .filter((s) => typeof s === "string" && s.trim().length > 0)
    .join(" | ");
  return { result, message, returned };
}

const WRITE_EFFECT: Record<string, string> = {
  deposit: "nothing was credited",
  withdraw: "nothing was sent",
  check: "no link was changed",
  bond: "no bond was taken",
  unbond: "the bond stays as it was",
  release: "the bond stays held",
  challenge: "no stake was taken",
  settle: "the challenge is still open",
};

/** Calls in which validators read GIWA, the metadata and the page: each phase gets more time. */
const READS = new Set(["check", "challenge", "settle"]);

type OnProgress = (p: TxProgress) => void;

/** Typed wrapper around the TeamLink Intelligent Contract on GenLayer Studio. */
class TeamLink {
  private contractAddress: `0x${string}`;
  private client: any;

  constructor(network: Network, address?: string | null) {
    this.contractAddress = network.contract as `0x${string}`;
    const config: any = { chain: studionet, endpoint: network.rpc };
    if (address) config.account = address as `0x${string}`;
    this.client = createClient(config);
  }

  /** A view call. Each attempt draws on the tab's rate budget. */
  read: ReadFn = (functionName, args) =>
    withBackoff(
      async () => {
        await takeSlot();
        return String(await this.client.readContract({ address: this.contractAddress, functionName, args }));
      },
      { phase: "read", attempts: 3 }
    );

  creditOf = async (address: string) => BigInt(await this.read("credit_of", [address.toLowerCase()]));
  getLink = async (token: string) => JSON.parse(await this.read("get_link", [token.toLowerCase()])) as Link | null;

  async getTransactionStatus(txHash: string): Promise<string> {
    const tx: any = await withBackoff(() => this.client.getTransaction({ hash: txHash as `0x${string}` }), { phase: "read" });
    return String(tx?.statusName ?? tx?.status_name ?? tx?.status ?? "UNKNOWN");
  }

  deposit = (amount: bigint, on?: OnProgress) => this.write("deposit", [], amount, on);
  withdraw = (on?: OnProgress) => this.write("withdraw", [], 0n, on);
  check = (token: string, block: number, pageUrl: string, on?: OnProgress) =>
    this.write("check", [token.toLowerCase(), BigInt(block), pageUrl], 0n, on);
  bond = (token: string, amount: bigint, on?: OnProgress) => this.write("bond", [token.toLowerCase(), amount], 0n, on);
  unbond = (token: string, on?: OnProgress) => this.write("unbond", [token.toLowerCase()], 0n, on);
  release = (token: string, on?: OnProgress) => this.write("release", [token.toLowerCase()], 0n, on);
  challenge = (token: string, on?: OnProgress) => this.write("challenge", [token.toLowerCase()], 0n, on);
  settle = (token: string, on?: OnProgress) => this.write("settle", [token.toLowerCase()], 0n, on);

  /** GenLayer Studio charges every transaction a fee distribution: estimate it and send it with the write. */
  private async fees(functionName: string) {
    const time = READS.has(functionName) ? 500n : 120n;
    try {
      const est = await this.client.estimateTransactionFees({ leaderTimeunitsAllocation: time, validatorTimeunitsAllocation: time });
      return { distribution: est.distribution, feeValue: est.feeValue };
    } catch (err) {
      throw classifyError(err, "estimate");
    }
  }

  /**
   * Send a write and wait for consensus. Sends are never auto-retried (each attempt would
   * prompt the wallet again); receipt polling is, because the hash is already known.
   * A call the contract reverted is still ACCEPTED by consensus, so the receipt's
   * execution_result is checked and a revert is reported as such.
   */
  private async write(functionName: string, args: unknown[], value: bigint, onProgress?: OnProgress): Promise<TxResult> {
    await takeSlot((ms) =>
      onProgress?.({ step: "retrying", message: `Waiting ${Math.ceil(ms / 1000)}s to stay under GenLayer Studio's 30 requests per minute.` })
    );
    onProgress?.({ step: "awaiting_wallet", message: "Approve the transaction in your wallet." });
    let txHash: string;
    try {
      txHash = (await this.client.writeContract({ address: this.contractAddress, functionName, args, value, fees: await this.fees(functionName) })) as string;
    } catch (err) {
      throw classifyError(err, "send");
    }
    const reading = READS.has(functionName)
      ? "Validators are reading the launch on GIWA, its metadata and the page. This usually takes 1 to 5 minutes, and longer when GenLayer Studio is busy. Keep this tab open."
      : "Waiting for consensus.";
    onProgress?.({ step: "submitted", txHash, message: `Transaction sent. ${reading}` });

    let receipt: any;
    try {
      receipt = await withBackoff(
        () => this.client.waitForTransactionReceipt({ hash: txHash, status: "ACCEPTED" as any, retries: 240, interval: 5000 }),
        {
          phase: "confirm",
          onRetry: (i) => onProgress?.({ step: "retrying", txHash, message: `RPC busy while confirming; retrying in ${Math.round(i.waitMs / 1000)}s` }),
        }
      );
    } catch (err) {
      throw classifyError(err, "confirm", txHash);
    }

    const status = String(receipt?.statusName ?? receipt?.status_name ?? "ACCEPTED");
    const outcome = executionOutcome(receipt);
    // After rotating leaders without agreeing, a round ends "Undetermined": the leader's result is in the receipt, but
    // nothing was applied.
    // A receipt can read ACCEPTED while leaders are still rotating: wait until the last round is final.
    let rounds: any[] = receipt?.consensus_history?.consensus_results ?? [];
    for (let poll = 0; rounds.length && !["Accepted", "Undetermined"].includes(rounds.at(-1)?.consensus_round) && poll < 180; poll++) {
      onProgress?.({ step: "submitted", txHash, message: "Validators are still deciding (a new leader is taking over)." });
      await new Promise((r) => setTimeout(r, 5000));
      try {
        rounds = ((await this.client.getTransaction({ hash: txHash as any })) as any)?.consensus_history?.consensus_results ?? rounds;
      } catch {
        // keep the last rounds we saw
      }
    }
    if (rounds.length && rounds.at(-1)?.consensus_round === "Undetermined") {
      throw new TxError({
        kind: "accepted_no_effect",
        phase: "verify",
        txHash,
        message: `The validators could not agree, so ${WRITE_EFFECT[functionName] ?? "nothing changed"}.`,
        hint: "No stake was taken, and deposited GEN stays credited to you. You can send it again.",
        detail: rounds.map((r: any) => r?.consensus_round).join(" → "),
      });
    }
    onProgress?.({ step: "accepted", txHash, message: `Consensus status: ${status}` });
    if (outcome.result === "ERROR") {
      throw new TxError({
        kind: "accepted_no_effect",
        phase: "verify",
        txHash,
        message: `The transaction was ACCEPTED, but the contract rejected the call, so ${WRITE_EFFECT[functionName] ?? "nothing changed"}.`,
        hint: outcome.message ? `Contract message: ${outcome.message}` : "Open the transaction in the explorer for details.",
        detail: outcome.message || rawMessage(receipt?.result) || "execution_result: ERROR",
      });
    }
    return { txHash, status, executionResult: outcome.result, receipt, returned: outcome.returned };
  }
}

export default TeamLink;
