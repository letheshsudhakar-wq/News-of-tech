import { origin } from "@/lib/server-news";
import { demo } from "@/lib/integration/api";
export default function robots() {
  return {
    rules: {
      userAgent: "*",
      disallow:
        demo || !origin ? "/" : ["/account", "/my-feed", "/saved", "/api/"],
    },
    sitemap: origin && !demo ? origin + "/sitemap.xml" : undefined,
  };
}
