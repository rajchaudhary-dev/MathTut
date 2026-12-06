import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MathScribe AI - Whiteboard Math Tutor",
  description: "An ambient AI tutor that assists math problem-solving directly on your tablet canvas.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"
        />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/katex@0.16.21/dist/katex.min.css"
          crossOrigin="anonymous"
        />
      </head>
      <body className="antialiased bg-slate-900 text-slate-100 overflow-hidden">
        {children}
      </body>
    </html>
  );
}
