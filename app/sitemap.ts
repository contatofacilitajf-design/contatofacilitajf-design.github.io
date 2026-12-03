import type { MetadataRoute } from "next";
import { site } from "@/lib/config";

export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/pedir", "/seja-prestador", "/privacidade", "/termos"].map((p) => ({ url: `${site.url}${p}/` }));
}
