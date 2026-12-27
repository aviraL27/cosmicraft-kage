import type { Metadata } from "next";
import "@fontsource-variable/space-grotesk/index.css";
import "@fontsource-variable/geist/index.css";
import "@fontsource-variable/geist-mono/index.css";
import "./globals.css";
export const metadata: Metadata = {
  title: "DriftGuard · Webhook repair console",
  description:
    "Detect webhook contract drift, inspect verified repairs and replay quarantined events.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
