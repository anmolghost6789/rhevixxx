import type { MetadataRoute } from "next";
import { allRoutes } from "@/lib/routes";
import { site } from "@/content/site";
import { insights } from "@/content/insights";
import { getJobs } from "@/lib/talent/careers";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const built = new Date();
  const dates = new Map(insights.map((i) => [`/insights/${i.slug}`, new Date(i.date)]));
  const pages: MetadataRoute.Sitemap = allRoutes().flatMap((g) => g.links).map((l) => ({
    url: new URL(l.href, site.url).toString(),
    lastModified: dates.get(l.href) ?? built,
    changeFrequency: l.href.startsWith("/insights") ? "weekly" : "monthly",
    priority: l.href === "/" ? 1 : l.href.split("/").length > 2 ? 0.6 : 0.8,
  }));
  // Open roles come from Rhevix Talent; an empty list if it is not reachable.
  const { jobs } = await getJobs();
  const roles: MetadataRoute.Sitemap = jobs.map((j) => ({
    url: new URL(`/careers/${j.id}`, site.url).toString(),
    lastModified: new Date(j.createdAt),
    changeFrequency: "weekly",
    priority: 0.7,
  }));
  return [...pages, ...roles];
}
