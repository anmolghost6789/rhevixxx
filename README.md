# rhevix.com

The Rhevix website and its built-in hiring app. Next.js 16 (App Router), TypeScript. The website uses plain CSS; the hiring screens under `/talent` use Tailwind. Light mode.

## Brand

Colours are taken from the logo and defined once in `app/globals.css`:

| Token | Colour | Use |
|---|---|---|
| `--brand-ink` / `--night` | `#001030` navy | Headings, footer (the wordmark colour) |
| `--brand` | `#0060F0` electric blue | Buttons, links, labels (passes WCAG AA with white text) |
| `--cyan` | `#00C2FA` | Gradients and artwork only |
| `--violet` | `#6A20F0` | Gradients and artwork only |
| `--brand-gradient` | cyan → blue → violet | Label rules, progress bars, accents |

Logo files are in `public/brand/` (full colour, white-wordmark version for dark backgrounds, tagline versions, and the R mark).
Favicon and Apple icon are `app/icon.png` and `app/apple-icon.png`. The share image is `public/og.png`.
These were produced from a 400 px PNG; replace them with SVG or high-resolution files from your designer for the sharpest result on retina screens.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start   # production build
```

## Deploy (Vercel, recommended)

1. Push this folder to a GitHub repository.
2. In Vercel, **Add New → Project**, import the repository. Framework is detected automatically.
3. Add environment variables (Project → Settings → Environment Variables):

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Yes | Your live URL, e.g. `https://rhevix.com`. Used for sitemap, canonical and social links. |
| `RESEND_API_KEY` | For forms | API key from resend.com. Without it, form submissions are only logged. |
| `CONTACT_TO_EMAIL` | For forms | Inbox that receives enquiries and applications. |
| `CONTACT_FROM_EMAIL` | Optional | Sender, e.g. `Rhevix <website@rhevix.com>` (domain must be verified in Resend). |
| `SESSION_SECRET` | For hiring | Signs HR and interviewer sessions. Long random string. |
| `CRON_SECRET` | For hiring | Protects the daily interview-reminder job (`vercel.json`). |
| `GOOGLE_*`, `CV_SCREENING_*` | Optional | Gmail + Calendar for hiring emails and interview invites; CV scoring. See `.env.example`. |

Every variable, with comments, is in `.env.example`.

4. Add your domain under **Settings → Domains** and update DNS at your registrar as instructed.

Any Node host that runs `next start` also works (AWS Amplify, Netlify, Render, a container).

## Editing content (no CMS needed)

All copy lives in `content/`. Change a file, commit, and the site redeploys.

| File | What it controls |
|---|---|
| `content/site.ts` | Company name, email, social links, registered address, header, mega menus, footer, legal links |
| `content/home.ts` | Homepage carousel, trust strip, agenda themes, tiles, "Why Rhevix", technologies, life cards |
| `content/services.ts` | The nine service pages (`/services/...`) |
| `content/industries.ts` | The seven industry pages (`/industries/...`) |
| `content/insights.ts` | Articles. Add an object to publish a new article at `/insights/<slug>` |
| `content/assessments.ts` | Questions, scoring bands and recommendations for the self-assessments |
| `content/company.ts` | About page values, leadership, engagement models, vetting, expert roles, life pages |
| `content/legal.ts` | Terms, privacy, cookies, accessibility |

Things that appear automatically when filled in:
- **Social icons** in the footer: set URLs in `content/site.ts`.
- **Leadership** section on About: add people to `about.leadership`.

New pages are added to `/sitemap` and `/sitemap.xml` automatically.

## Careers and hiring (Rhevix Talent, built in)

Hiring runs inside this site. Open roles are not edited in `content/`: HR posts
them in the dashboard, and they appear on `/careers` as soon as they are published.

**Public pages (site design)**

| Page | What it does |
|---|---|
| `/careers` | Published roles with team filters, the four interview stages, and a general application form |
| `/careers/[id]` | Role page with responsibilities, requirements and JobPosting data for Google Jobs |
| `/careers/[id]/apply` | Application form with resume upload; posts to `/api/careers/[id]/apply` |

**Hiring app under `/talent` (its own layout and Tailwind styles, not indexed)**

| Page | Who | What it does |
|---|---|---|
| `/talent/login` | HR, interviewers | Staff sign-in (password reset at `/talent/forgot-password`) |
| `/talent/hr` | HR | Overview, job roles (create, publish, close, default interviewer per stage), applicants, **interview scheduling** (interviewer, date, time, length), overrides |
| `/talent/interviewer` | Interviewers | Interviews HR booked for them, candidate profile and resume, feedback (Pass / Fail / Hold) |
| `/careers/portal` | Candidates | Stage, the interview HR scheduled, every update. Opens automatically after applying. |
| `/talent/secret` | HR | Google connection and demo logins. 404 unless `HIDE_SECRET_PAGE=false`. |

Flow: candidate applies with the detailed form → CV screening and confirmation
email → HR gets a "schedule Stage 1" email → HR picks the interviewer, date,
time (IST) and length on the application page → Google Calendar invite with a
Meet link and emails to both → interviewer submits feedback → Pass moves the
candidate to the next stage, which HR schedules the same way. Double bookings
for an interviewer are refused. HR can override any step.

The store starts empty: no sample jobs or applicants. HR creates roles at
`/talent/hr/jobs/new`.

Starter staff accounts: `hr@rhevix.com` (HR), `maya@rhevix.com`, `ravi@rhevix.com`,
`lea@rhevix.com` (interviewers), password `DEMO_PASSWORD` (default `rhevix-demo`).
Change it before launch.

**Code layout**

```
app/(site)/            the website (Header, Footer, globals.css)
app/(talent)/talent/   hiring screens (talent.css = Tailwind, scanned only here)
app/api/               contact form, careers apply, Google OAuth, resume download, reminder cron
lib/talent/            store, pipeline, emails, Google, screening, server actions
components/talent/     hiring UI components
```

The two route groups are separate root layouts, so the site's CSS and the
Tailwind CSS never load on each other's pages.

**Data.** The demo keeps everything in `.data/store.json` and `.data/uploads`
(git-ignored). That does **not** survive on Vercel, where `/tmp` is wiped between
cold starts. Before real candidates apply, point `lib/talent/store.ts` at
Supabase; the schema is in `supabase/migrations/0001_init.sql`.

Resumes are limited to 4 MB, which stays under Vercel's 4.5 MB request body limit.
The reminder cron in `vercel.json` runs daily at 09:00 UTC (Hobby plan limit).

## Do you need a CMS?

Not to launch. Content is typed and separated from layout, so developers can edit it quickly and safely.
Add a CMS when non-developers need to publish regularly (weekly insights, job posts):

- **Keystatic**: free, Git-based, edits the same kind of files in a web editor. Smallest change.
- **Sanity** or **Payload**: hosted editing dashboard, scheduled publishing, roles and workflows.

To migrate, replace the arrays exported from `content/*.ts` with fetches from the CMS. The page components only depend on the exported shapes.

## SEO

Built in and verified on every page:
- Server-rendered HTML (content is in the page source, no JavaScript needed to read it)
- Unique `<title>` and meta description per page, one `<h1>` per page
- Canonical URL on every page (filtered views like `/insights?type=guide` point to `/insights`)
- Open Graph and Twitter cards with a share image (`public/og.png`)
- Structured data (JSON-LD): Organization and WebSite site-wide, BreadcrumbList on inner pages, Service on service pages, Article on insights
- `sitemap.xml` (every page, with last-modified dates) and `robots.txt`, both generated automatically
- Crawlable `<a href>` links throughout, including the mega menu

After launch:
1. Verify the domain in **Google Search Console** and submit `https://<your-domain>/sitemap.xml`.
2. Do the same in **Bing Webmaster Tools** (also feeds several AI search tools).
3. Use Search Console's **URL Inspection** on the homepage to request indexing.
4. Set `NEXT_PUBLIC_SITE_URL` to the exact live domain, or canonical URLs will point to the default.
5. Publish insights regularly; fresh, expert content is what grows search traffic over time.

## Before launch checklist

- [ ] Set `NEXT_PUBLIC_SITE_URL`, `RESEND_API_KEY`, `CONTACT_TO_EMAIL`
- [ ] Add registered company details and social links in `content/site.ts`
- [ ] Have `content/legal.ts` reviewed by your legal adviser
- [ ] Confirm the technology list in `content/home.ts` reflects real skills
- [ ] Confirm commitments in copy (NDA before first call, four-stage vetting, screening)
- [ ] Replace the logo PNGs in `public/brand/` with SVG or high-resolution versions (and an official reversed logo for dark backgrounds)

## Structure

```
app/(site)/     website pages and layout
app/(talent)/   hiring app under /talent (see "Careers and hiring")
app/api/        forms, careers apply, Google OAuth, resume download, reminder cron
components/     Header (mega menus), Footer, HeroCarousel, Agenda, forms, assessment, SilkArt; careers/ and talent/
content/        all editable copy
lib/            silk art engine, shared UI helpers, route list; talent/ = hiring logic
supabase/       production schema for the hiring data
public/story.html  the sixty-second animated story
```
