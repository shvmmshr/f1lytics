import { PageHeader } from "@/components/shared/page-header";
import { NewsStories } from "@/components/news/news-stories";
import { fetchAllNews, scoreImportance, type NewsItem } from "@/lib/api/news";
import { PageTransition } from "@/components/layout/page-transition";
import { F1, Grid as BroadcastGrid } from "@/components/shared/broadcast";
import { NewsImage } from "@/components/shared/news-image";
import { JsonLd } from "@/components/shared/json-ld";
import { createPageMetadata } from "@/lib/seo/metadata";
import { collectionSchema } from "@/lib/seo/schema";

const description =
  "Latest Formula 1 news aggregated from BBC Sport, Motorsport.com, Autosport, The Race, and PlanetF1, with clear publisher attribution.";
export const metadata = createPageMetadata({
  title: "Latest Formula 1 News",
  description,
  path: "/news",
});

export const revalidate = 900;

function timeAgo(iso: string): string {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function SourceLine({ item }: { item: NewsItem }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span className="font-medium text-text-primary">{item.source}</span>
      <span className="text-text-secondary">{timeAgo(item.publishedAt)}</span>
      {(item.corroboration ?? 0) > 0 && (
        <span className="text-signal-amber">{(item.corroboration ?? 0) + 1} sources</span>
      )}
    </div>
  );
}

export default async function NewsPage() {
  let items: NewsItem[] = [];
  try {
    items = await fetchAllNews(36);
  } catch (err) {
    console.error("[f1lytics] news page fetch failed:", err);
  }

  // Top stories: rank by decision/announcement keywords + multi-source
  // corroboration + recency; the rest stay chronological.
  const ranked = [...items].sort(
    (a, b) =>
      scoreImportance(b, b.corroboration ?? 0) -
      scoreImportance(a, a.corroboration ?? 0),
  );
  const featured = ranked[0];
  const topSide = ranked.slice(1, 5);
  const topUrls = new Set([featured, ...topSide].filter(Boolean).map((i) => i!.url));
  const rest = items.filter((i) => !topUrls.has(i.url));

  return (
    <PageTransition>
      {items.length > 0 && (
        <JsonLd
          data={collectionSchema(
            "Latest Formula 1 news",
            description,
            "/news",
            items.map((item) => ({ name: item.title, url: item.url })),
          )}
        />
      )}
      <div style={{ background: F1.bg, color: F1.fg, position: "relative" }}>
        <BroadcastGrid color={F1.line} size={48} opacity={0.18} />

        {/* Header */}
        <PageHeader title="News" description="Formula 1 headlines from five newsrooms, refreshed every 15 minutes." />

        {items.length === 0 ? (
          <div className="relative" style={{ padding: "32px clamp(16px, 4vw, 32px)" }}>
            <p className="text-text-secondary">The news feeds are not responding. Try again in a few minutes.</p>
          </div>
        ) : (
          <>
            {/* TOP STORIES — featured + ranked headlines */}
            {featured && (
              <div
                className="relative"
                style={{ padding: "32px clamp(16px, 4vw, 32px) 40px", borderBottom: `1px solid ${F1.line}` }}
              >
                <h2 className="mb-5 font-display text-4xl font-bold">Top stories</h2>

                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6">
                  {/* Featured story */}
                  <a
                    href={featured.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative block"
                    style={{
                      border: `1px solid ${F1.line}`,
                      background: F1.bg2,
                      textDecoration: "none",
                      color: F1.fg,
                      overflow: "hidden",
                    }}
                  >
                    {featured.imageUrl && (
                      <div
                        className="relative"
                        style={{
                          aspectRatio: "16 / 8",
                          overflow: "hidden",
                          borderBottom: `1px solid ${F1.line}`,
                        }}
                      >
                        <NewsImage
                          src={featured.imageUrl}
                          eager
                          sizes="(max-width: 1024px) 100vw, 60vw"
                          className="transition-transform duration-500 group-hover:scale-[1.02]"
                        />
                      </div>
                    )}
                    <div style={{ padding: "20px 24px 24px" }}>
                      <SourceLine item={featured} />
                      <div
                        className="font-display"
                        style={{
                          marginTop: 10,
                          fontSize: "clamp(22px, 2.4vw, 30px)",
                          fontWeight: 700,
                          lineHeight: 1.12,
                          letterSpacing: "-0.02em",
                        }}
                      >
                        {featured.title}
                      </div>
                      {featured.description && (
                        <div
                          style={{
                            marginTop: 10,
                            fontSize: 14,
                            color: F1.fg2,
                            lineHeight: 1.55,
                            maxWidth: 640,
                          }}
                        >
                          {featured.description}
                        </div>
                      )}
                    </div>
                  </a>

                  {/* Ranked side headlines */}
                  <div className="flex flex-col" style={{ border: `1px solid ${F1.line}` }}>
                    {topSide.map((item, i) => (
                      <a
                        key={item.url}
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex gap-4 transition-colors hover:bg-white/[0.04]"
                        style={{
                          padding: "16px 18px",
                          borderBottom:
                            i < topSide.length - 1 ? `1px solid ${F1.line}` : "none",
                          textDecoration: "none",
                          color: F1.fg,
                          flex: 1,
                        }}
                      >
                        <div className="min-w-0">
                          <SourceLine item={item} />
                          <div
                            className="font-display"
                            style={{
                              marginTop: 6,
                              fontSize: 16,
                              fontWeight: 600,
                              lineHeight: 1.25,
                              letterSpacing: "-0.01em",
                            }}
                          >
                            {item.title}
                          </div>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ALL STORIES — chronological, breathing room */}
            <div className="relative" style={{ padding: "32px clamp(16px, 4vw, 32px)" }}>
              <h2 className="mb-1 font-display text-4xl font-bold">All stories</h2>
              <p className="mb-5 text-sm text-text-secondary">From BBC Sport, Motorsport.com, Autosport, The Race and PlanetF1, newest first.</p>
              <NewsStories items={rest.map((item) => ({ title: item.title, url: item.url, imageUrl: item.imageUrl, source: item.source, timeLabel: timeAgo(item.publishedAt), corroboration: item.corroboration ?? 0 }))} />
            </div>
          </>
        )}
      </div>
    </PageTransition>
  );
}
