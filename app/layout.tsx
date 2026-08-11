import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Travel Radar",
  description: "\uC5EC\uD589 \uB274\uC2A4\uB97C \uD0D0\uC9C0\uD558\uB294 \uB808\uC774\uB354",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={geist.className}>
      <body>{children}</body>
    </html>
  );
}
