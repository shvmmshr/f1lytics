import Link from "next/link";
import { NewsImage } from "@/components/shared/news-image";
import { fetchAllNews, type NewsItem } from "@/lib/api/news";
import { SectionHeader } from "@/components/shared/broadcast";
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
    <section className={styles.section} aria-label="From the paddock">
      <div className={styles.inner}>
        <SectionHeader label="From the paddock" right={<Link href="/news" className={styles.textLink}>All stories</Link>} />
        <div className={styles.newsList}>
          {items.slice(0, STORIES).map((item) => (
            <a key={item.url} href={item.url} target="_blank" rel="noopener noreferrer" className={styles.newsItem}>
              {item.imageUrl && (
                <div className={`${styles.newsImage} relative`}><NewsImage src={item.imageUrl} sizes="(max-width: 639px) 100vw, 33vw" /></div>
              )}
              <div className={styles.newsBody}>
                <p>{item.source}</p>
                <h3>{item.title}</h3>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
