# Live run

Run by `scripts/demo.mjs` on GenLayer Studio against real Ammora launches on GIWA Sepolia, with throwaway accounts and test GEN. Contract: [`0xaa7CD688019E01cCfE3770E0B85Da639e1A529F6`](https://explorer-studio.genlayer.com/address/0xaa7CD688019E01cCfE3770E0B85Da639e1A529F6).
To compare its code with this repository: `node scripts/verify-code.mjs 0xaa7CD688019E01cCfE3770E0B85Da639e1A529F6`. The run comes from [`demo-run.json`](demo-run.json). Accounts: **scout** (checks and settles), **rival** (challenges). LUMEN was launched and bonded by the project's own wallet through Clearpad and the app.

## yuzu: a launch that names ammora.org, which never mentions it

2026-12-03 09:03 UTC. NOT_LINKED: the token address is not on the page; website https://ammora.org/; site links X false

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| scout | `check("0x8817f338a376d9f842a4dfb8a5ba012d59c16a51", 41470129, "https://ammora.org/")` | ACCEPTED / SUCCESS | {"outcome": "NOT_LINKED", "reason": "the token address is not on the page", "change": "UNCLEAR -> NOT_LINKED", "status": "NOT_LINKED"} | [0xfcc9975c…](https://explorer-studio.genlayer.com/tx/0xfcc9975c0dad75cf95a4a2b8a6f91a96a65ab7517035e18c0a9b8736947f24f1) |

## anvora: the launch's X account is on its site, the token address is not

2026-12-03 09:03 UTC. NOT_LINKED: the token address is not on the page; claimed X @anvoraapp, linked from the site: true

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| scout | `check("0x40a36078c9de72ffaafa7ba0925e179c669e5d6e", 42290142, "https://anvora.vercel.app/")` | ACCEPTED / SUCCESS | {"outcome": "NOT_LINKED", "reason": "the token address is not on the page", "change": "UNCLEAR -> NOT_LINKED", "status": "NOT_LINKED"} | [0xef2930e9…](https://explorer-studio.genlayer.com/tx/0xef2930e91d25de7b645184947554fbd6f485f7d3c270d1a34e7c6f8028059d1f) |

## refused: a page that is not on the website the launch names

2026-12-03 09:03 UTC. not checked: the page is not on the website the launch names

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| scout | `check("0x40a36078c9de72ffaafa7ba0925e179c669e5d6e", 42290142, "https://clearpad-giwa.vercel.app/")` | ACCEPTED / ERROR |  | [0xf4c63631…](https://explorer-studio.genlayer.com/tx/0xf4c63631f3f7caecb77d36aba55093c0eb1682270286b8d08a1e0c44f5275646) |

## refused: the wrong launch block

2026-12-03 09:03 UTC. not checked: no launch

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| scout | `check("0x1de495b3e533ba65dd774c9dca5571e4cc9d007f", 41609911, "https://kiln-giwa.netlify.app/")` | ACCEPTED / ERROR |  | [0x6987135c…](https://explorer-studio.genlayer.com/tx/0x6987135c9269d95977adee651e0e1cc46ce259032f53304f9cff57773b7af29d) |

## lumen: the demo site's official page names the token

2026-12-03 09:32 UTC. LINKED: the site presents the token as its own; creator 0x4f80b5c475fced34fc9a07ffccf39e1adc1406bf; X linked true; bond 0

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| scout | `check("0x1a29bc6838ed205ed29546afd9318c3fa5a66868", 42945126, "https://teamlink-demo-bars26.vercel.app/lumen.h…` | ACCEPTED / SUCCESS | {"outcome": "LINKED", "reason": "the site presents the token as its own", "change": "UNCLEAR -> LINKED", "status": "LINKED"} | [0x67695567…](https://explorer-studio.genlayer.com/tx/0x67695567755ed36bd1ddef876663e438be1b14195e550469090cec256955d283) |

## lumen: a challenge while the page still names the token pays the team

2026-12-03 09:35 UTC. LINKED; challenger credit 800000000000000000

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| rival | `deposit()` | ACCEPTED / SUCCESS | 1000000000000000000 | [0x030ca3cc…](https://explorer-studio.genlayer.com/tx/0x030ca3cc7c18623696af921555597b74c6116a0ad8d815b2c785636eb55d8aac) |
| rival | `challenge("0x1a29bc6838ed205ed29546afd9318c3fa5a66868")` | ACCEPTED / SUCCESS | {"outcome": "LINKED", "reason": "the site presents the token as its own", "change": "dismissed: the stake goes to the team", "status": "LINKED"} | [0x90d31bbb…](https://explorer-studio.genlayer.com/tx/0x90d31bbb4f4fc05ef5968717718b3279f4bca6f3f048cd3825a1467f0beb9e0a) |

## lumen: the page stops naming the token, a challenge holds the stake

2026-12-03 09:41 UTC. CHALLENGED; second reading from 2026-12-03T11:41:30 UTC; stake 200000000000000000; bond 1000000000000000000

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| rival | `challenge("0x1a29bc6838ed205ed29546afd9318c3fa5a66868")` | ACCEPTED / SUCCESS | {"outcome": "NOT_LINKED", "reason": "the token address is not on the page", "change": "challenged: a second reading from 2026-12-03T11:41:30 decides", "status":… | [0x59995d86…](https://explorer-studio.genlayer.com/tx/0x59995d86bb4a98134b7e0156cd36eac4ff2a49a928fbcac343c1ef0d2e708067) |

## lumen: the second reading confirms the break, the challenger takes stake and bond

2026-12-03 11:43 UTC. NOT_LINKED: the token address is not on the page; bond 0; challenger credit +1.2 GEN

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| scout | `settle("0x1a29bc6838ed205ed29546afd9318c3fa5a66868")` | ACCEPTED / SUCCESS | {"outcome": "NOT_LINKED", "reason": "the token address is not on the page", "change": "upheld: the challenger takes the bond", "status": "NOT_LINKED"} | [0x7d52f6e1…](https://explorer-studio.genlayer.com/tx/0x7d52f6e10b735dddcf6e9cf1fd792556f77ced78889baefbb840b2b971f16df1) |

## lumen: the address is back on the page, a new check links it again without a bond

2026-12-03 11:45 UTC. LINKED: the site presents the token as its own; X linked true; bond 0

| Who | Call | Status | Result | Transaction |
|---|---|---|---|---|
| scout | `check("0x1a29bc6838ed205ed29546afd9318c3fa5a66868", 42945126, "https://teamlink-demo-bars26.vercel.app/lumen.h…` | ACCEPTED / SUCCESS | {"outcome": "LINKED", "reason": "the site presents the token as its own", "change": "NOT_LINKED -> LINKED", "status": "LINKED"} | [0x58dd8793…](https://explorer-studio.genlayer.com/tx/0x58dd879382919abb93fec560760a3fee5ef9886f40902398f68705d4560d3eca) |

## Books

After each phase the script compares the contract's balance with its books.

| When | Held | Owed | Balance | OK |
|---|---|---|---|---|
| after the real launches | 0 GEN | 0 GEN | 0 GEN | yes |
| after a dismissed challenge | 1 GEN | 1 GEN | 2 GEN | yes |
| while challenged | 1.2 GEN | 0.8 GEN | 2 GEN | yes |
| after a settled challenge | 0 GEN | 2 GEN | 2 GEN | yes |
| after the re-check | 0 GEN | 2 GEN | 2 GEN | yes |

## MetaMask test

A MetaMask test on the live app (teamlink-bars26.vercel.app) on 3 December 2026 (UTC), with the wallet that launched LUMEN. It withdrew its credit (the stake it won from the dismissed challenge), checked YUZU through the form (still not linked), bonded 0.5 GEN on LUMEN (the app deposited the missing credit first) and asked for the bond back, which starts the two-day exit. All 5 transactions are FINALIZED and executed with SUCCESS. Challenging is not part of this test: the contract does not let the launch wallet challenge its own token; the demo accounts ran that path. Afterwards totals() (held 0.5 GEN + owed 1.8 GEN) matched the contract's balance of 2.3 GEN.

| Step | Result | Transaction |
|---|---|---|
| withdraw() | FINALIZED / FINISHED_WITH_RETURN: 0.2 GEN paid out to the wallet | [0x1bfd3aed…](https://explorer-studio.genlayer.com/tx/0x1bfd3aeda5ce6fc7f1e84633341cdd7928bb8f1071041edd3e99d713e542fb73) |
| check("0x8817…6a51", 41470129, "https://ammora.org/") | FINALIZED / FINISHED_WITH_RETURN: NOT_LINKED: the token address is not on the page (same) | [0x82926a95…](https://explorer-studio.genlayer.com/tx/0x82926a955d0bad5ec0c4e744c5f0c72a3c608e11099eb3e89615f6976f122cb6) |
| deposit() with 0.5 GEN | FINALIZED / FINISHED_WITH_RETURN: 0.5 GEN credited | [0xbcd5952d…](https://explorer-studio.genlayer.com/tx/0xbcd5952de68f7c3dd99d354b3de4760eeef53506c71eb2ba90c266c871dad43a) |
| bond("0x1a29…6868", 0.5 GEN) | FINALIZED / FINISHED_WITH_RETURN: bond is now 0.5 GEN | [0xf5dc83cf…](https://explorer-studio.genlayer.com/tx/0xf5dc83cfd69e0ac8d299dea5c6786971ee37af1cb003450db63f306f152b5654) |
| unbond("0x1a29…6868") | FINALIZED / FINISHED_WITH_RETURN: bond can be released from 2026-12-05T12:07:54 UTC | [0x28639591…](https://explorer-studio.genlayer.com/tx/0x286395912f1efd6933e14f422a6a35c3b2bebb1e590bfa29977321baeec10192) |
