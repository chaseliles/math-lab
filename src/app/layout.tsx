import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./transitions-dev.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
  title: "Math Lab",
  description:
    "Contest-style math practice for Number Sense, Calculator Applications, and Mathematics — topic training, mocks, shortcuts, AI coaching, and classroom tools for coaches.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  /** Avoid accidental double-tap zoom; users can still pinch-zoom. */
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
