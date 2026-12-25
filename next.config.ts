import type { NextConfig } from "next";

// Lock In is on only when the database and auth secrets exist. The navbar is a
// client component, so the decision is inlined at build time as a public flag.
const lockInEnabled = Boolean(
  process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET && process.env.BETTER_AUTH_URL,
);

const nextConfig: NextConfig = {
  // Two seasons of race pages share rate-limited feeds during a build; a slow retry must not fail the deploy.
  staticPageGenerationTimeout: 180,
  // Public timing feeds are rate-limited. Avoid a cold build issuing dozens
  // of page fetches together; this affects prerendering, not request serving.
  experimental: {
    staticGenerationMaxConcurrency: 2,
    staticGenerationMinPagesPerWorker: 1000,
  },
  env: { NEXT_PUBLIC_LOCKIN_ENABLED: lockInEnabled ? "true" : "false" },
  images: {
    // Serve modern formats; the optimizer resizes to device-appropriate widths
    // and emits a srcset.
    formats: ["image/avif", "image/webp"],
    // Half the default widths: every image tag carries the whole list, and each
    // width is another file for the optimizer to make.
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [32, 64, 128, 256, 384, 480],
    // News thumbnails come from the feeds' CDNs. Literal hosts only — a
    // wildcard like **.cloudfront.net would let a compromised feed point the
    // image optimizer at ANY CloudFront tenant (open-proxy surface). Keep in
    // sync with OPTIMIZED_IMAGE_HOSTS in src/components/shared/news-image.tsx —
    // unknown hosts fall back to a plain <img> there, so a feed switching
    // CDNs degrades gracefully instead of crashing.
    remotePatterns: [
      { protocol: "https", hostname: "cdn-*.motorsport.com" }, // motorsport.com + autosport
      { protocol: "https", hostname: "ichef.bbci.co.uk" }, // BBC Sport
      { protocol: "https", hostname: "d3cm515ijfiu6w.cloudfront.net" }, // PlanetF1
      { protocol: "https", hostname: "storage.ghost.io" }, // The Race
    ],
  },

  async redirects() {
    // Pages that left the current season keep their old links working. Temporary:
    // a venue or driver can come back in a later season.
    const only2026 = [
      ...["spanish-gp", "dutch-gp", "bahrain-gp-malaysia"].flatMap((slug) => [`/races/${slug}`, `/circuits/${slug}`]),
      "/drivers/esteban-ocon",
    ];
    return [
      { source: "/index", destination: "/", permanent: true },
      { source: "/2027", destination: "/", permanent: false },
      ...only2026.map((source) => ({ source, destination: `/2026${source}`, permanent: false })),
    ];
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          // No MIME sniffing, no hostile-iframe embedding, lean referrers,
          // and no powerful-feature access. (A full CSP needs an inline-style
          // audit first — this app styles heavily inline — so it's deferred.)
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
