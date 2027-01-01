# Evaluation · local release rehearsal

Test environment was Windows, Node 22.20, SQLite on disk, no paid keys used. The timings below are from one verbose run with concurrent test files and isolated databases. All annotations were made by the implementing operator. This is a regression set, with no blinded holdout or independent reviewer.

## Additional review on 1 January 2027

The [fresh issuer download and field comparison](LIVE_VERIFICATION.md#source-review) extend the original eight ICAR annotations. The final regression adds page 26 registration, turnover and experience clauses for manual review. Two identity fields are separate from nine requirements. The eight-field measurements below describe the earlier suite.

## Ground truth

- Closed MEA case GEM/2024/B/4951284. [Original](https://www.mea.gov.in/Portal/Tender/5744_1/1_gem_published_tender_final-1.pdf), [minutes and Corrigendum 1](https://www.mea.gov.in/Portal/Tender/5751_1/2_minutes_of_pre_bd_meeting_and_corrigendum-1.pdf) and [Corrigendum 2](https://www.mea.gov.in/Portal/Tender/5786_1/1_Corrigendum_2-1.pdf). The reviewed subset contains six fields. The draft has two outdated entries, one missing hardcopy deadline and three satisfied entries. Scope changes from 20 to 12 additional use cases, and the payment trigger changes from five to three. Four 5% instalments persist. Submission changes from 29 May to 12 June to 24 June 2024. INR 2,175,000 is unchanged. STQC remains an acceptable option. The first amendment aligns the inconsistent physical submission dates. This is a curated three-file chain. Additional GeM notices 3.pdf and 4.pdf are outside the assessed packet.
- Independent [ICAR-CIRCOT public tender](https://circot.icar.gov.in/sites/default/files/E_TENDER_No_52026_27.pdf), stored as fixtures/circot.pdf. SHA-256 `321978146dd40c734c953d2516a8453a6a50dac5df7a12e3da580a3fa8bc61b3`. Annotated page 1 tender ID 2026_DARE_937190_1, fee INR 1,000 and EMD INR 40,300. Page 2 has a 150-day period, 22 December 2026 15:00 submission, 24 December 12:00 opening and the inviting director. Page 8 describes the offline EMD submission procedure. The first parse found an eighth item alongside seven initial annotations. Human inspection identified the instruction, so both the annotation and the classifier were corrected. The revised set measures regression on that sample.
- Synthetic data covers missing Corrigendum 3, scans represented by an empty text layer, malformed inputs, prompt injection, incompatible facts, explicit removal, addition and date reversal. Mismatched ICAR project identity is a negative test with real PDF bytes. Mock route IDs are confined to tests.

## Results

| Measure | Observed | Boundary |
|---|---|---|
| Amendment coverage | Both named amendments in the three-PDF packet, one withheld reference restored | Fixture queue, no internet discovery recall |
| Missing references | One withheld MEA reference recovered, one synthetic gap remained unresolved | Two targeted checks |
| Field precision and recall | Eight matches out of eight emitted and eight annotated ICAR tuples | Exact field, raw value and page. No whole-document accuracy claim |
| Citation validity | All eight ICAR quotes and all six MEA histories passed local checks | Text/page containment is separate from issuer authority and clause applicability |
| Correction detection | Two expected draft changes proposed, no extra corrections in MEA | Hand-reviewed rules, one company |
| Duplicate suppression | One duplicate ICAR upload reused its record. Concurrent mock calls used one fetch | Targeted regression |
| Investigation outcome | MEA completed. ICAR correctly partial and generated no proposals | One complete and one partial out of two cases, both reached a terminal state |
| Recovery | Mock schema mismatch selected a reviewed alternative. Timeout reached Groq and discarded an unsupported result | No measured real provider reliability |
| Local latency | MEA 617 ms and 542 ms in two tests. ICAR run 34 ms after ingestion, 1,766 ms including deliberate mismatch, ingestion and assertions | Samples, no service-level guarantee |
| External performance and cost | No authenticated operations or real reservations. Network latency and per-call charges unknown | No conversion between calls and credits |

Reproduce with `npm.cmd test -- --reporter=verbose` and `npm.cmd run e2e` after a production build. The test data shows two manual corrections worth reviewing. No time saving, financial gain, submission success, live retrieval accuracy or population-level reliability was measured.
