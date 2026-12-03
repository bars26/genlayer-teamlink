"use client";

import { useEffect, useSyncExternalStore } from "react";
import { CreditCard } from "@/components/CreditCard";
import { Notice } from "@/components/Field";
import { CheckForm, LinkList } from "@/components/LinkList";
import { LinkView } from "@/components/LinkView";
import { Navbar } from "@/components/Navbar";
import { TransactionPanel } from "@/components/TransactionPanel";
import { addressUrl, currentNetwork, hasContract } from "@/lib/network";

const STEPS = [
  ["Launch names a site", "An Ammora launch on GIWA carries metadata. TeamLink reads the website, X and Telegram it names straight from the LaunchCreated log."],
  ["Site names the token", "Validators open a page of that website. Code finds the token address on it; the model only says whether the page presents it as the team's own."],
  ["Team bonds it", "Only the wallet that launched the token can put GEN behind the link. That also proves the team holds the launch key."],
  ["Anyone can challenge", "If the page stops naming the token, a challenger stakes, a second reading two hours later confirms it, and the challenger takes the bond."],
];

function useHash(): string {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("hashchange", cb);
      return () => window.removeEventListener("hashchange", cb);
    },
    () => window.location.hash,
    () => ""
  );
}

function Intro() {
  return (
    <section className="max-w-3xl space-y-4">
      <h1 className="display text-4xl leading-tight md:text-5xl">Is this token really from the team it claims?</h1>
      <p className="text-lg">
        Anyone can launch a token on Ammora and put a famous project&apos;s website in its metadata. TeamLink checks both directions: the launch names the
        website, and the website names the token. Teams can back the link with a bond that anyone can take if it breaks.
      </p>
    </section>
  );
}

function Steps() {
  return (
    <section className="space-y-3">
      <h2 className="text-2xl font-semibold">How it works</h2>
      <ol className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {STEPS.map(([title, body], i) => (
          <li key={title} className="border-t border-border pt-3">
            <h3 className="font-semibold">{i + 1}. {title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function HomePage() {
  const token = /^#\/(0x[0-9a-fA-F]{40})$/.exec(useHash())?.[1]?.toLowerCase();
  // Braces matter: newer browsers return a promise from scrollTo, which React would take for a cleanup function.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [token]);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-grow space-y-10 px-4 py-10">
        {!hasContract() && <Notice>This copy of the app has no contract address, so it cannot show or change anything yet.</Notice>}
        {token && hasContract() ? (
          <LinkView key={token} token={token} />
        ) : (
          <>
            <Intro />
            {hasContract() && <LinkList />}
            <Steps />
            {hasContract() && <CheckForm />}
          </>
        )}
        <div className="grid items-start gap-6 md:grid-cols-2">
          <TransactionPanel />
          <CreditCard />
        </div>
      </main>
      <footer className="border-t border-border px-4 py-5 text-center text-sm text-muted-foreground">
        Runs on GenLayer Studio with test GEN, and reads Ammora launches on GIWA Sepolia. Not a safety rating.
        {hasContract() && (
          <>
            {" "}
            <a className="underline" href={addressUrl(currentNetwork().contract)} target="_blank" rel="noopener noreferrer">
              View the contract
            </a>
          </>
        )}
      </footer>
    </div>
  );
}
