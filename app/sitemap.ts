import type { MetadataRoute } from "next";

import { getBookableServices } from "@/lib/data/public";
import { absoluteUrl } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const services = await getBookableServices();
  const staticRoutes = [
    { path: "/", priority: 1 },
    { path: "/tarifs", priority: 0.9 },
    { path: "/contact", priority: 0.6 },
    { path: "/a-propos", priority: 0.5 },
    { path: "/conditions", priority: 0.3 },
    { path: "/confidentialite", priority: 0.3 },
  ];
  return [
    ...staticRoutes.map((r) => ({ url: absoluteUrl(r.path), priority: r.priority })),
    ...services.map((s) => ({
      url: absoluteUrl(`/services/${s.slug}`),
      lastModified: s.updated_at,
      priority: 0.8,
    })),
  ];
}
