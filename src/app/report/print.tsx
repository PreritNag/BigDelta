"use client";
export default function Print() {
  return (
    <button className="btn primary" onClick={() => window.print()}>
      Print or save PDF
    </button>
  );
}
