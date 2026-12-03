#!/bin/bash
# Real Ammora launches, read-only. Fails if any probe did not add a result row.
cd "$(dirname "$0")/.."
before=$(wc -l < spike/results.jsonl)
fail=0
run() { timeout 900 node spike/run.mjs probe "$@" > /dev/null 2>&1 || { echo "FAILED $1"; fail=$((fail+1)); }; }
run anvora2 0x40A36078c9dE72FFAaFa7ba0925E179c669E5D6E 42290142 https://anvora.vercel.app/
run kiln 0x1de495B3E533ba65DD774c9dCA5571e4Cc9D007F 41609910 https://kiln-giwa.netlify.app/
run starx 0x74C61aBE07dE3aa113389794A77A89Dfa5195A90 42007231 https://starpadx.vercel.app/
run yuzu 0x8817F338A376d9f842a4DFb8a5ba012d59c16a51 41470129 https://ammora.org/
run offsite 0xF30b6Cbc22730b52f4CBFa9b54c6F6eF94121536 42218154 https://clearpad-giwa.vercel.app/
run wrongblock 0xF30b6Cbc22730b52f4CBFa9b54c6F6eF94121536 42218155 https://anvora.vercel.app/
after=$(wc -l < spike/results.jsonl)
echo "new rows: $((after-before)) of 6, failures: $fail"
[ $((after-before)) -eq 6 ] && [ $fail -eq 0 ]
