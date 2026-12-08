# Live run

Run by `scripts/demo.mjs` on GenLayer Studio against real Ammora launches on GIWA Sepolia, with throwaway accounts and test GEN. Contract: [`0x84E059C08ab83E7219C03126905f6b51e0FDd09e`](https://explorer-studio.genlayer.com/address/0x84E059C08ab83E7219C03126905f6b51e0FDd09e).
To compare its code with this repository: `node scripts/verify-code.mjs 0x84E059C08ab83E7219C03126905f6b51e0FDd09e`. The run comes from [`demo-run.json`](demo-run.json). Accounts: **scout** (checks and settles), **rival** (challenges). LUMEN was launched and bonded by the project's own wallet through Clearpad and the app.

## yuzu: a launch that names ammora.org, which never mentions it

2026-12-08 10:49 UTC. NOT_LINKED: the token address is not on the page; website https://ammora.org/; site links X false

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| scout | `check("0x8817f338a376d9f842a4dfb8a5ba012d59c16a51", 41470129, "https://ammora.org/")` | ACCEPTED / SUCCESS | {"outcome": "NOT_LINKED", "reason": "the token address is not on the page", "change": "UNCLEAR -> NOT_LINKED", "status": "NOT_LINKED"} | [0x207df7f6…](https://explorer-studio.genlayer.com/tx/0x207df7f621536d6f95b2b88ed404c2898c0690faf213002d7ef4b256bf9c06c6) |

## anvora: the launch's X account is on its site, the token address is not

2026-12-08 10:50 UTC. NOT_LINKED: the token address is not on the page; claimed X @anvoraapp, linked from the site: true

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| scout | `check("0x40a36078c9de72ffaafa7ba0925e179c669e5d6e", 42290142, "https://anvora.vercel.app/")` | ACCEPTED / SUCCESS | {"outcome": "NOT_LINKED", "reason": "the token address is not on the page", "change": "UNCLEAR -> NOT_LINKED", "status": "NOT_LINKED"} | [0x1cd82860…](https://explorer-studio.genlayer.com/tx/0x1cd82860aa90da1bf6669bd62fa1b0c61e037022f34768dbcbc5f0bb75182aaa) |

## refused: a page that is not on the website the launch names

2026-12-08 10:50 UTC. not checked: the page is not on the website the launch names

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| scout | `check("0x40a36078c9de72ffaafa7ba0925e179c669e5d6e", 42290142, "https://clearpad-giwa.vercel.app/")` | ACCEPTED / ERROR |  | [0x04a9a4ce…](https://explorer-studio.genlayer.com/tx/0x04a9a4ceea4537d2b679131c6a598046d66b904a6a808785689f437d6f8f4a27) |

## refused: the wrong launch block

2026-12-08 10:50 UTC. not checked: no launch

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| scout | `check("0x1de495b3e533ba65dd774c9dca5571e4cc9d007f", 41609911, "https://kiln-giwa.netlify.app/")` | ACCEPTED / ERROR |  | [0xd83f9fdf…](https://explorer-studio.genlayer.com/tx/0xd83f9fdfd91f179fbddf936c55e00fa9ddf2311b37d1a766e147e284f58a3942) |

## lumen: the demo site's official page names the token

2026-12-08 10:51 UTC. LINKED: the site presents the token as its own; creator 0x4f80b5c475fced34fc9a07ffccf39e1adc1406bf; X linked true; bond 0

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| scout | `check("0x1a29bc6838ed205ed29546afd9318c3fa5a66868", 42945126, "https://teamlink-demo-bars26.vercel.app/lumen.h…` | ACCEPTED / SUCCESS | {"outcome": "LINKED", "reason": "the site presents the token as its own", "change": "UNCLEAR -> LINKED", "status": "LINKED"} | [0x61ef54eb…](https://explorer-studio.genlayer.com/tx/0x61ef54eb79721de340e34d7dcd92e6c91a92dfbbbb4f8147c98ac5a30dc7ea64) |

## lumen: a challenge while the page still names the token pays the team

2026-12-08 10:59 UTC. LINKED; challenger credit 960000000000000000

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| rival | `deposit()` | ACCEPTED / SUCCESS | 1000000000000000000 | [0xf440c804…](https://explorer-studio.genlayer.com/tx/0xf440c80473f8edcefe0fbf09fb5b512b6275d26f167af2e42a3ed70b6978d2b1) |
| rival | `challenge("0x1a29bc6838ed205ed29546afd9318c3fa5a66868")` | ACCEPTED / SUCCESS | {"outcome": "LINKED", "reason": "the site presents the token as its own", "change": "dismissed: the stake goes to the team", "status": "LINKED"} | [0x6f177f0e…](https://explorer-studio.genlayer.com/tx/0x6f177f0e1ad7c09353ce93c592ce0df8e5d9c8c7de3172ab67b37efaa9093ce1) |

## lumen: the page is cut down to a short page without the address, a challenge holds the stake

2026-12-08 11:00 UTC. CHALLENGED; second reading from 2026-12-08T13:00:24 UTC; stake 40000000000000000; bond 200000000000000000

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| rival | `challenge("0x1a29bc6838ed205ed29546afd9318c3fa5a66868")` | ACCEPTED / SUCCESS | {"outcome": "NOT_LINKED", "reason": "the token address is not on the page", "change": "challenged: a second reading from 2026-12-08T13:00:24 decides", "status":… | [0x70e0272b…](https://explorer-studio.genlayer.com/tx/0x70e0272b9185a5def3492791873a369063ab3de65160c7fb3aa250a72e6f0283) |

## lumen: the second reading confirms the break, the challenger takes stake and bond

2026-12-08 13:02 UTC. NOT_LINKED: the token address is not on the page; bond 0; challenger credit +0.24 GEN

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| scout | `settle("0x1a29bc6838ed205ed29546afd9318c3fa5a66868")` | ACCEPTED / SUCCESS | {"outcome": "NOT_LINKED", "reason": "the token address is not on the page", "change": "upheld: the challenger takes the bond", "status": "NOT_LINKED"} | [0x9290a21a…](https://explorer-studio.genlayer.com/tx/0x9290a21a15c91bb8e3916254cec5ae7f16e46f9c6bfb7b9cbe0abc892532e0fb) |

## lumen: the address is back on the page, a new check links it again without a bond

2026-12-08 13:04 UTC. LINKED: the site presents the token as its own; X linked true; bond 0

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| scout | `check("0x1a29bc6838ed205ed29546afd9318c3fa5a66868", 42945126, "https://teamlink-demo-bars26.vercel.app/lumen.h…` | ACCEPTED / SUCCESS | {"outcome": "LINKED", "reason": "the site presents the token as its own", "change": "NOT_LINKED -> LINKED", "status": "LINKED"} | [0x659897c0…](https://explorer-studio.genlayer.com/tx/0x659897c02b2e07fc81c8b6ded1c1a61a9dfe1f087f10a2f5cf8c73ff5748ff16) |

## Books

After each phase the script compares the contract's balance with its books.

| When | Held | Owed | Balance | OK |
|---|---|---|---|---|
| after the real launches | 0 GEN | 0 GEN | 0 GEN | yes |
| after a dismissed challenge | 0.2 GEN | 1 GEN | 1.2 GEN | yes |
| while challenged | 0.24 GEN | 0.96 GEN | 1.2 GEN | yes |
| after a settled challenge | 0 GEN | 1.2 GEN | 1.2 GEN | yes |
| after the re-check | 0 GEN | 1.2 GEN | 1.2 GEN | yes |
