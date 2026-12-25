import Image from "next/image";
import Link from "next/link";

/*
 * The F1lytics wordmark: heavy italic lettering with the "1" knocked out of a
 * red slanted box. scripts/build-brand.mjs cuts it, the app icons and the
 * favicon from the artwork in design/brand/source; it prints the size to use here.
 */
const WORDMARK_RATIO = 1040 / 127;

export function Logo({
  size = "md",
  href = "/",
}: {
  /** md = navbar/footer, lg = splash / mobile menu */
  size?: "md" | "lg";
  /** Set null to render a non-link (e.g. inside another link). */
  href?: string | null;
}) {
  const height = size === "lg" ? 30 : 24;
  const width = Math.round(height * WORDMARK_RATIO);

  const mark = (
    <Image
      src="/brand/f1lytics-wordmark.png"
      alt="F1lytics"
      width={width}
      height={height}
      priority={size === "md"}
      style={{ display: "block", height, width }}
    />
  );

  if (!href) return mark;
  return (
    <Link href={href} aria-label="F1lytics home" className="inline-flex min-h-11 items-center" style={{ textDecoration: "none" }}>
      {mark}
    </Link>
  );
}
