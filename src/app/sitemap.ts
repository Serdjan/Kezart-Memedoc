import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";

export const dynamic = "force-static";

/** Les pages publiques du site. L'app installée et les statistiques n'y sont pas. */
export const PAGES_PUBLIQUES = ["/", "/faq", "/conseils", "/medicaments", "/a-propos", "/confidentialite", "/mentions-legales"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES_PUBLIQUES.map((chemin) => ({ url: `${SITE_URL}${chemin === "/" ? "" : chemin}`, changeFrequency: "monthly", priority: chemin === "/" ? 1 : 0.6 }));
}
