import "./style.css";
import { cookies } from "next/headers";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Commonform Attend",
  description: "Human-centred workforce attendance",
  robots: { index: false, follow: false },
};
export default async function Root({
  children,
}: {
  children: React.ReactNode;
}) {
  const jar = await cookies();
  return (
    <html lang={jar.get("cf_lang")?.value === "id" ? "id" : "en"}>
      <body>{children}</body>
    </html>
  );
}
