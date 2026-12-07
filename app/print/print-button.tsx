"use client";
export function PrintButton({ label }: { label: string }) {
  return (
    <button className="outline printbtn" onClick={() => window.print()}>
      {label}
    </button>
  );
}
