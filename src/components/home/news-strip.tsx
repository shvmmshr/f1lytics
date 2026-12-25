import Link from "next/link";
import { NewsImage } from "@/components/shared/news-image";
import { fetchAllNews, type NewsItem } from "@/lib/api/news";
import styles from "./home.module.css";

const STORIES = 3;

/** Top headlines. Renders nothing when every feed is down, so it never breaks the homepage. */
export async function NewsStrip() {
  let items: NewsItem[] = [];
  try {
    items = await fetchAllNews(STORIES);
  } catch (err) {
    console.error("[f1lytics] news strip fetch failed:", err);
    return null;
  }
  if (items.length === 0) return null;

  return (
    <section className={`${styles.news} ${styles.section}`} aria-labelledby="news-heading">
      <div className={styles.inner}>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h2 id="news-heading" className={styles.heading}>From the paddock</h2>
          <Link href="/news" className={styles.textLink}>All stories</Link>
        </div>
        <div className={styles.newsList}>
          {items.slice(0, STORIES).map((item) => (
            <a key={item.url} href={item.url} target="_blank" rel="noopener noreferrer" className={styles.newsItem}>
              {item.imageUrl && (
                <div className={`${styles.newsImage} relative`}><NewsImage src={item.imageUrl} sizes="(max-width: 639px) 100vw, 33vw" /></div>
              )}
              <p>{item.source}</p>
              <h3>{item.title}</h3>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
