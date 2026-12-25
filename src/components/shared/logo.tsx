import Image from "next/image";
import Link from "next/link";

/*
 * The F1lytics wordmark: the display face with the "1" in a red position
 * square. Drawn by scripts/build-brand.mjs, which also makes the app icons,
 * so change the mark there and keep this ratio equal to its canvas.
 */
const WORDMARK_RATIO = 826 / 218;

export function Logo({
  size = "md",
  href = "/",
}: {
  /** md = navbar/footer, lg = splash / mobile menu */
  size?: "md" | "lg";
  /** Set null to render a non-link (e.g. inside another link). */
  href?: string | null;
}) {
  const height = size === "lg" ? 36 : 28;
  const width = Math.round(height * WORDMARK_RATIO);

  const mark = (
    <Image
      src="/brand/f1lytics-wordmark-dark.png"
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
