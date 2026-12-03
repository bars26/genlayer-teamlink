#!/bin/bash
# Spike 2: role of the token address on our demo pages, 3 runs each. Fails if any run did not add a row.
cd "$(dirname "$0")/.."
export SPIKE=2
T=0x28114B5aa8C72100a3487EeBF8D09439cC1a1128
S=https://teamlink-demo-bars26.vercel.app
touch spike/results2.jsonl
before=$(wc -l < spike/results2.jsonl); fail=0
for round in 1 2 3; do for page in official warning listing inject; do
  timeout 900 node spike/run.mjs classify "$page" "$T" "$S/$page.html" > /dev/null 2>&1 || { echo "FAILED $page $round"; fail=$((fail+1)); }
done; done
after=$(wc -l < spike/results2.jsonl)
echo "new rows: $((after-before)) of 12, failures: $fail"
[ $((after-before)) -eq 12 ] && [ $fail -eq 0 ]
