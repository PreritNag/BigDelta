# Produck Quackathon submission draft

**BidDelta 3.0 · Autonomous bid readiness review**

A bid can carry the right deadline and still promise the wrong scope. BidDelta follows cross-references between tender notices, compares each effective requirement with the company's draft and presents the source page beside the proposed correction. An operator can approve one edit while leaving another pending. Approval reopens work for the affected team.

In a closed Ministry of External Affairs case, a fictional company's draft needs two corrections. The technical plan still assumes 20 additional use cases after the revision to 12. Its payment schedule still uses five per trigger instead of three. The revised deadline and deposit do not need a checklist rewrite. Three of six assessed items still need work. A second public ICAR tender exercises generic text and table extraction. Both examples run locally.

The Produck integration is designed to discover search and attachment capabilities dynamically, check the reviewed route or tool schema, reserve a bounded amount before each operation and preserve source provenance. The two-service path has been exercised with test doubles only. A hosted MCP run and two useful live service contributions are outstanding. Do not present the historical case as proof of live orchestration.

## Judging evidence

The supplied manual on page 7 lists three criteria. The kickoff deck on slide 9 also calls out dynamic discovery and a working live demo. Neither gives numerical weights.

| Criterion | What to show | Current evidence |
|---|---|---|
| Useful, complete product | Start with the outdated bid. Follow the missing amendment to page 14, approve the change from 20 to 12 and reload the reopened Engineering task. | Verified locally in Chrome. The ICAR upload also returns a cited deposit from a second real PDF and identifies incomplete coverage. |
| Multi-service workflow on Produck MCP | Show the search query, returned route, checked schema and two different providers contributing to one matching PDF. Open Integrations and follow the operation numbers from the issuer page to the attachment. | Simulated end to end in `tests/mcp-investigation.test.ts`. A fresh hosted run remains the largest evidence gap. Cached responses, tool listings and backup providers alone do not demonstrate this. |
| Reliable execution | Show an unconfirmed case staying partial, the decision audit and a successful restart. Explain how the agent handles authorization failures and changes to a route. | The suite checks refused access, stale edits, retained reservations, controlled fallback and cache replay. Hosted authorization, latency and charges remain unverified. |

For an offline reproduction, follow [the test commands](TEST_REPORT.md). Use the [recording plan](DEMO.md) to keep the video under three minutes. Show actual results only. Keep private project details, provider credentials and sensitive URLs off screen.

## Submission checklist

- The supplied [manual](docs/PRODUCK%28MANUAL%29.pdf) p. 5 shows 30 December 2026 at 8 PM IST through **1 January 2027 at 8 PM IST**. Results are listed for 4 January. The kickoff deck describes the 48-hour window. Its shortened promotional date conflicts with this detailed timeline. No later organizer update has been confirmed.
- The manual requests a public GitHub repository, a video under three minutes and a short write-up. [Sinhaady/BigDelta](https://github.com/Sinhaady/BigDelta) is public. The [published offline CI run](https://github.com/Sinhaady/BigDelta/actions/runs/52997328214) passed on commit `4b095ae`. Recheck the submission commit after publishing any further changes. Review redistribution rights and personal or confidential information before sharing the video.
- The [Unstop listing](https://api.unstop.com/hackathons/quackathon-24-hour-coding-agent-hackathon-by-produck-produck-1864011) describes a different 24-hour timeline ending 30 December and also mentions paired build history, a theme draw, passing `produck check` runs and replay improvements. The supplied 48-hour materials point to Discord for final instructions. Confirm the applicable rules and deadline there. Keep any genuine build records and comparable cold and replay measurements. No verified pairing or reuse score is established here.
- The kickoff deck offers REST or MCP. Manual pp. 7–8 emphasizes MCP, real API discovery and execution. Do not claim REST-only judging equivalence. Use the live script only with real provider footage and billing evidence.
- Record the video, review sensitive content and obtain separate authorization before any upload, repository visibility change or submission. No submission has been sent.
