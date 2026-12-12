# ChainHarbor — by IRFAQO Technology

## Current identity and historical token status

ChainHarbor is the free crypto research project of **IRFAQO Technology**, alongside experimental software and blockchain development.

The IRFAQO name and domain were previously used for a book and Solana-token initiative. That earlier activity is part of the project history; it is not erased by the current technology focus. Historical Solana tokens are separate from the experimental native blockchain. No automatic migration, redemption, ownership interest or revenue entitlement is announced.

Read the [current project identity and historical token status](https://irfaqo.com/project-history.html), [project previews](https://irfaqo.com/projects/) and [release status](https://irfaqo.com/launch.html). Experimental post-quantum work is not a quantum-proof, independently audited or production-ready network claim.

The website now has page-specific metadata, canonical URLs, Schema.org identity markup and a sitemap of current public pages. Search Console submission does not guarantee ranking or imply Google endorsement.


Free, read-only crypto research. Evidence, timestamps and explicit coverage limits.

## Official channels

- Website: https://irfaqo.com/
- Research lab: https://irfaqo.com/?lang=ar#intelligence
- X: https://x.com/ChainHarborHQ
- First tools announcement: https://x.com/ChainHarborHQ/status/2129227255092310046
- GitHub repository: https://github.com/ChainHarborHQ/chainharbor

IRFAQO is the founding technology initiative; ChainHarbor is its first free project. No registered-company status, independent security audit or additional human team is claimed. No new ChainHarbor token sale is announced; historical IRFAQO token activity is explained above.

## Current tools

| Tool | Available scope |
| --- | --- |
| Contract report | Solana mint, supply, authorities, pool market data, indexed holders, provider developer and launch metadata |
| Extended permission inspection | Token-2022 extensions exposed by the RPC parser; unsupported or missing data stays unknown |
| Creator evidence | Bounded successful transaction samples; initialization instructions, signers and fee payer are separated |
| Developer history | Recent sampled mint initializations and a separately attributed provider mint count; not a complete archive |
| Wallet transfer graph | Recent sampled SOL transfers with transaction links; common funding is not proof of shared ownership |
| Liquidity control | Exact-pool Raydium provider lock metadata when available; not universal escrow verification |
| Activity research | Up to 300 indexed pool trades plus separately attributed Jupiter activity fields |
| Research history | Public on-request snapshots, comparisons and observation replay; browser-local reports remain available |
| Exit capacity | Sequential unsigned quotes for different user-selected sizes |
| Manual paper ledger | Independent browser-local ledger with 2 virtual SOL, 0.5 SOL entries, quote-based manual closes |
| Watchlist | Up to six tokens, updated while the page is visible only |
| Export | JSON research snapshots, investigation evidence, history and local paper results |

No wallet connection, private keys, transaction construction, signing or real trading. Quotes are indicative and not executed fills. Network / priority fees and landing delay are excluded from paper results. A failed provider is not proof selling is impossible. No investment-return guarantees or personal identities inferred from addresses.

## Current limits

- Public RPC history is limited and can fail in production. Creation not found in a sample does not mean creation did not happen.
- Full creator archives, full first-funding history, universal pool-lock decoding, personal identities and comprehensive social research are unavailable.
- No background alerts or notifications after the page is hidden or closed.
- The AI report assistant is implemented but disabled in production.
- The main interface supports ten language choices. The new evidence lab is Arabic / English; other choices currently show that lab in English. Independent translation review is pending.
- Historical replay displays observations only, not every trade or historical execution.
- No official ChainHarbor token, token sale or fixed development deadline has been announced.

## Run and test

Requires Node.js 24 or newer. No third-party packages are required for the research server.

```sh
npm test
npm start
```

Local address: http://127.0.0.1:18801/

The research test suite has 25 checks. The full existing-site workspace validation has 31 checks including six separate legacy buyer-access and payment regression checks. Tests cover provider failures, wrong-mint matches, token-program spoofing, ambiguous relationships, unsigned quote validation, history deduplication / retention, quotas and legacy route isolation. Tests do not constitute an independent security audit.

## Architecture

- `sentinel.mjs`: public report routes, unsigned quotes, cache and basic request limits.
- `investigation.mjs`: bounded RPC samples, permissions, transaction evidence and activity providers.
- `evidence-store.mjs` / `evidence.sql`: optional D1 public snapshot storage.
- `dist/intelligence.js`: evidence lab, history replay, exit ladder and local manual paper ledger.
- `assistant.mjs`: optional, disabled-by-default report explanations.
- `usage.mjs` / `usage.sql`: aggregate first-party usage counters.
- `server.mjs`: local read-only server; database features are unavailable unless integrated with a D1-compatible binding.

The production website uses the existing hosting account and domain. Private commerce, buyer delivery, operator credentials, wallet records and owner analytics are excluded from this public package.

## Data retention and privacy

Public snapshots are collected on analysis requests, not continuously. D1 retention is capped at 30 days, 200 snapshots per mint and 10,000 globally; history reads return the latest 100. The browser stores up to 40 local reports. The manual paper ledger remains in local browser storage.

Usage analytics store aggregate counts and hashes of random daily browser IDs, not IP addresses in the usage database. Hosting and upstream providers can process normal connection metadata. See https://irfaqo.com/privacy.html and https://irfaqo.com/methodology.html for details.

## Optional server-only settings

`SOLANA_RPC_URL` and `SOLANA_RPC_FALLBACK_URL` can select operator-managed RPC providers. Never commit credentials embedded in provider URLs.

The optional AI assistant requires a server-only `OPENAI_API_KEY`, `AI_ENABLED=true`, D1 quota tables and explicit operator approval for costs. It is not enabled on the public deployment. The implemented shared ceiling is 50 explanations per UTC day and 500 output tokens per response.

## Development

Evidence quality and provider coverage are prerequisites for expanded features. Work is organized by stages without fixed delivery dates. Updates should document what is implemented, what was tested and what remains unavailable.

Copyright 2026 IRFAQO Technology / ChainHarbor. All rights reserved pending a source-code license decision. Free product access is not a source-code license grant.
