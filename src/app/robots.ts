import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";

export const dynamic = "force-static";

/** Tout est ouvert aux moteurs et aux assistants, sauf la page des statistiques. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/stats" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
