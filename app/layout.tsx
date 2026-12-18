import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { isIndexable, siteUrl } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  robots: isIndexable() ? undefined : { index: false, follow: false },
  title: "AskHabib: ask about Syed Ahasan Habib",
  description:
    "Chat with the portfolio of Syed Ahasan Habib, senior .NET full-stack developer moving into AI engineering. Answers come only from his reviewed CV data.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme script sets the class on <html> before React hydrates.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
