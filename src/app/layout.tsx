import "@fontsource-variable/inter";
import "@xyflow/react/dist/style.css";
import "./style.css";
// Generate the document with its own script nonce on each request.
export const dynamic = "force-dynamic";
export const metadata = {
  title: "BidDelta · Tender workspace",
  description: "Review tender amendments and bid readiness",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
