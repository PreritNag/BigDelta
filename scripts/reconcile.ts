import { reconcile } from "../src/integrations/produck/ledger";
if (
  !/^\d+$/.test(process.argv[2] || "") ||
  process.argv[3] !== "--confirmed-settled"
)
  throw Error(
    "Confirm all prior charges settled and enter the current dashboard balance",
  );
await reconcile(Number(process.argv[2]));
console.info(
  "Reconciled locally. No provider contacted. Prior records retained.",
);
