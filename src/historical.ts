import type {Field,Fact,DocumentData} from "./model";
import type {makeFact as factory} from "./analysis";
export function historical(d:DocumentData,makeFact:typeof factory){const out:Fact[]=[];
    const add = (
      field: Field,
      page: number,
      re: RegExp,
      rank: number,
      clause: string,
      idx = 0,
    ) => {
      const m = [...d.pages[page - 1].matchAll(new RegExp(re.source, "g"))][
        idx
      ];
      if (m)
        out.push(
          makeFact(d, field, m[1], page, m[0], rank, clause, "Reviewed clause"),
        );
    };
    if (d.version === "Original tender") {
      add(
        "deadline",
        1,
        /Bid End Date.{1,100}?(\d\d-\d\d-\d{4} \d\d:\d\d:00)/,
        0,
        "Bid details",
      );
    }
    if (d.version === "Corrigendum 1") {
      for (const i of [0, 1]) {
        add(
          "scope",
          14,
          /Implementation of (\d+ additional use cases) based on historical events requiring rapid response or new scenario suggested by MEA/,
          i,
          "6.1 · row 8",
          i,
        );
        add(
          "scope",
          15,
          /Implementation of (\d+ additional use cases) based on historical events requiring rapid response or new scenario suggested by MEA/,
          i,
          "11.0 · row 8",
          i,
        );
        add(
          "payment",
          15,
          /In 4 installments of 5% after completion of every set of (\d+ use cases) ?, totaling 20% of Phase A of financial quote/,
          i,
          "11.0 · row 8",
          i,
        );
        add(
          "emd",
          15,
          /Earnest Money Deposit \(amounting to (Rs [\d,]+\/-)/,
          i,
          "12.1 (i)",
          i,
        );
        add(
          "audit",
          14,
          /Carry IT security audit of the application before go-live by (STQC \(Standardisation Testing and Quality Certification\)(?: \/ Cert-IN certified agency)?)/,
          i,
          "2.0.8",
          i,
        );
        add(
          "deadline",
          14,
          /Bid submission end date ([\d.]+ till \d+ hours)/,
          i,
          "Important dates",
          i,
        );
        add(
          "deposit",
          14,
          /submission, in hardcopy ([\d.]+ till \d+ hours)/,
          i,
          "Important dates",
          i,
        );
        add(
          "deposit",
          15,
          /physically submitted by ([\d.]+ upto [\d:]+ (?:noon|hours))/,
          i,
          "12.1 (ii)",
          i,
        );
      }
    }
    if (d.version === "Corrigendum 2") {
      add(
        "deadline",
        1,
        /Bid submission end date ([\d.]+ till \d+ hours)/,
        2,
        "Important dates",
      );
      add(
        "deposit",
        1,
        /submission, in hardcopy ([\d.]+ till \d+ hours)/,
        2,
        "Important dates",
      );
    }
    return out;
  }
