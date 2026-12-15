import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./talent.css";

/**
 * Root layout for Rhevix Talent: HR, interviewer and candidate-portal screens
 * under /talent. It is a separate root layout from the marketing site, so its
 * Tailwind styles never load on the public pages (and vice versa).
 */
export const metadata: Metadata = {
  title: { default: "Rhevix Talent", template: "%s · Rhevix Talent" },
  description: "Rhevix hiring: HR, interviewer and candidate portal.",
  robots: { index: false, follow: false },
};

export default function TalentRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
