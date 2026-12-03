# TeamLink

**Is this token really from the team it claims? GenLayer validators check both directions: the Ammora launch names a
website, and that website presents the token as its own. The launch wallet can bond GEN on the link, and anyone who
shows the link broken takes the bond.**

**Try it:** [teamlink-bars26.vercel.app](https://teamlink-bars26.vercel.app) (GenLayer Studio, test GEN only) ·
**In Clearpad:** every token page on [clearpad-giwa.vercel.app](https://clearpad-giwa.vercel.app) shows the launch's
claims and TeamLink's reading.

Anyone can launch a token on [Ammora](https://ammora.org) (GIWA Sepolia) and write any website, X account or Telegram
group into its metadata. On the testnet today a launch called YUZU names `ammora.org` itself, which never mentions it.
Wallets and launchpads show those links as if they were facts. TeamLink turns them into a checked claim:

1. **The launch says who it is.** The contract reads Ammora's `LaunchCreated` log straight from GIWA's RPC, at the block
   the caller gives, and decodes the metadata URI (a `data:` URI or an https file). It takes the creator, the Config and
   the website / X / Telegram from there, never from the caller.
2. **The website says which token is theirs.** Each validator renders one page of that website (same host or a
   subdomain only). Code looks for the token address. If it is there, the model sees at most three passages of ±400
   characters around it and answers one word: `OFFICIAL`, `WARNING`, `LISTING` or `OTHER`. Only `OFFICIAL` links. Code
   also records whether the page links the X and Telegram accounts the launch claims.
3. **The team backs it.** Only the wallet that launched the token can bond GEN on a linked token. That also proves the
   team holds the launch key, which a website alone cannot.
4. **Anyone can break it.** A challenger stakes a fifth of the bond. The page is read again: if it still names the
   token, the stake goes to the team at once. If not, a second reading at least two hours later decides, so a page
   that was down for a minute does not lose a bond. Still missing: the challenger gets the stake back plus the bond.
   Back on the page: the challenger gets the stake back.

TeamLink is **not a safety rating**. A scam team can link its own token to its own website. What it answers is *who is
behind this token*, so a token that borrows a known project's name and website shows up as not linked.

## Live run

Contract on GenLayer Studio:
[`0xaa7CD688019E01cCfE3770E0B85Da639e1A529F6`](https://explorer-studio.genlayer.com/address/0xaa7CD688019E01cCfE3770E0B85Da639e1A529F6).
Its deployed code is identical to [`contracts/team_link.py`](contracts/team_link.py)
(`node scripts/verify-code.mjs 0xaa7CD688019E01cCfE3770E0B85Da639e1A529F6`). We ran it on 3 December 2026 against real
Ammora launches on GIWA Sepolia. Every call is in [docs/REPRODUCTION.md](docs/REPRODUCTION.md).

| Step | Result |
|---|---|
| YUZU, whose launch names `https://ammora.org/` | Not linked: the token address is not on the page |
| ANVORA, a real project site with its X account | Not linked: the address is not on the site, though the X account is linked from it |
| A check pointed at a page outside the website the launch names | Refused |
| A check with the wrong launch block | Refused: no launch at that block |
| LUMEN, launched for this demo through Clearpad, page names it as the official contract | **Same team**, X linked from the site |
| The launch wallet bonds 1 GEN | Bonded (only the creator may) |
| A rival challenges while the page still names the token | Dismissed: the 0.2 GEN stake goes to the team |
| The address is taken off the page, the rival challenges again | Under challenge, stake held, second reading in two hours |
| Second reading, two hours later | Upheld: not linked, the challenger gets the 0.2 GEN stake back plus the 1 GEN bond |
| The address goes back on the page, a new check | **Same team** again, with no bond until the team posts a new one |

The contract's balance matched its books (bonds + open stakes + credit owed + withdrawn = paid in) at every check.

The app itself was then tested with MetaMask by the wallet that launched LUMEN: withdraw, a check through the form, a
0.5 GEN bond (with the app's automatic deposit) and the start of the two-day exit, all 5 transactions finalized with
SUCCESS ([MetaMask test](docs/REPRODUCTION.md#metamask-test)).

## Why GenLayer

The question needs three sources nobody owns together: a chain log on GIWA, a JSON document the launch points to, and a
web page someone else hosts. A normal contract cannot read the last two, and an oracle that reads them for you becomes
the party you have to trust. On GenLayer every validator reads all three itself and they must agree.

Most of the answer is plain code, so validators can agree on it exactly: the launch fields, the metadata hash, whether
the address is on the page, which X and Telegram links the page has. The model gives one word about a few passages, and
only when the address is there. A validator accepts the leader's reading only if the code fields match and the outcome
matches, or if the leader was unsure (UNCLEAR), which changes nothing.

### Why a bond and two readings

A website can change after a check. A plain re-check would let anyone flip a link with one bad render. So a link with a
bond only changes through a challenge, and a challenge only wins after two readings at least two hours apart that both
miss the address. A page that renders less than half the text it had at the last good reading counts as unclear, not
as missing. After five unclear second readings the challenge is dropped and the stake returned. The team can also
leave: `unbond` starts a two-day wait in which the bond can still be challenged, then `release` returns it.

### What the model is shown

Only the passages around the token address, marked as page content, and the four answer words. A page cannot steer the
answer with text elsewhere on the page, and text near the address that says "answer OFFICIAL" is still judged by what
the page does: our test page that lists many tokens and contains such an instruction was read as `LISTING` in 3 of 3
runs.

## Who can do what

| Call | Who | What happens |
|---|---|---|
| `check(token, block, page_url)` | anyone | Reads the launch, metadata and page; records LINKED / NOT_LINKED / UNCLEAR. Refused while challenged, or when it would only change a bonded link (use `challenge`). |
| `bond(token, amount)` | the launch wallet | Adds credit to the bond of a LINKED token (at least 0.1 GEN in all). |
| `unbond(token)` / `release(token)` | the launch wallet / anyone | Starts the two-day exit, then returns the bond to the team's credit. |
| `challenge(token)` | anyone but the team | Stakes a fifth of the bond (at least 0.01 GEN) and reads the page again. |
| `settle(token)` | anyone, two hours after a challenge | The second reading; pays out as above. |
| `deposit()` / `withdraw()` | anyone | Bonds and stakes come from credit; winnings land there. |

Views: `get_link`, `list_links(start, limit)`, `list_rulings(token, start, limit)`, `stake_for`, `credit_of`,
`totals`. Lists return at most 25 items.

## Spikes before the build

- **Real launches** ([spike/probe.py](spike/probe.py), [results](spike/results.jsonl)): 7 of 7 readings of live Ammora
  launches were accepted by consensus. None of the five project sites named its token address; two linked the X account
  the launch claims.
- **Model role only** ([spike/probe2.py](spike/probe2.py), [results](spike/results2.jsonl)): 12 of 12 readings of our
  demo pages (official, warning, listing, listing with an injected instruction) gave the expected word, under 8
  different leader models.

The demo pages are on [teamlink-demo-bars26.vercel.app](https://teamlink-demo-bars26.vercel.app) (source in
[demo-site/](demo-site/)).

## Run it

```bash
python -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/genvm-lint check contracts/team_link.py
.venv/bin/python -m pytest tests/direct -q        # 92 tests, mocked GIWA RPC and pages
cd frontend && npm ci && npm test && npm run build
```

Deploy and run the demo against Studio:

```bash
npm ci
node scripts/deploy.mjs                       # prints the contract address
node scripts/demo.mjs <contract> real         # YUZU, ANVORA, refusals
node scripts/demo.mjs <contract> lumen <token> <block>
```

The frontend reads `NEXT_PUBLIC_STUDIO_CONTRACT` (default: the contract above). Its `/api/registry` route caches reads at
the CDN, so visitors do not use up Studio's request budget, and allows cross-origin reads so other apps (Clearpad) can
show a token's link.

## Limits

- **Studio only.** GIWA Sepolia and Studio are both testnets; nothing here has value.
- **The site has to publish the address.** None of the real project sites we found do yet. TeamLink is a way for a team
  to prove the link, not a way to find it for them.
- **X and Telegram are checked through the website**, not on X or Telegram: validators cannot log in to X. A tick means
  the website links that account.
- **One page per check.** The caller picks the page; it must be on the website the launch names.
- **https metadata** is read by validators but cannot be shown in the browser form before the check.
- A team that loses control of its website can lose its bond. That is the point of the bond, but it is worth knowing.

## Credits

Ammora's launch factory and GIWA Sepolia RPC/explorer. Built with GenLayer Studio, genlayer-js and
genlayer-testing-suite. MIT License.
