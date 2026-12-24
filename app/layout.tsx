import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BijliPilot | Karachi Power-Aware Scheduler",
  description: "Plan your day around Karachi power outages automatically.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="antialiased bg-slate-950 text-slate-100 min-h-screen font-sans">
        {children}
      </body>
    </html>
  );
}
