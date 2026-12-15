import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/inter";
import "./(site)/globals.css";

// The app has two root layouts (the site and /talent), so URLs that match no
// route need their own complete page.
export const metadata: Metadata = { title: "Page not found | Rhevix", robots: { index: false } };

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body>
        <main id="main">
          <section className="page-hero">
            <div className="wrap">
              <span className="label">Page not found</span>
              <h1 className="h1-page" style={{ marginTop: 18 }}>We could not find that page.</h1>
              <p className="body-lg">It may have moved, or the link may be mistyped.</p>
              <div className="btn-row">
                <Link className="btn btn-brand btn-lg" href="/">Go to the homepage</Link>
                <Link className="btn btn-outline btn-lg" href="/careers">See open roles</Link>
              </div>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
