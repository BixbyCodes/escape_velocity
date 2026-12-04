import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Vinxa Web", description: "Live transcript and meeting notes in your browser." };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="noprint"><a href="/">Vinxa Web</a></header>
        <main>{children}</main>
      </body>
    </html>
  );
}
