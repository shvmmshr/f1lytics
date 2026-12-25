import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        // Social images live under /api/og; crawlers that obey robots.txt must be able to fetch them.
        allow: ["/", "/api/og"],
        disallow: ["/api/"],
      },
    ],
    sitemap: "https://f1lytics.com/sitemap.xml",
  };
}
