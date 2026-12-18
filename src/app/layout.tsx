import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Spendtrail",
  description: "See which ads made money: ad spend, leads, calls and revenue in one place.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
