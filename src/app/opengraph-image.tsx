import { CURRENT_SEASON } from "@/lib/season";
import { renderSocialImage } from "@/lib/seo/social-image";

export const alt = `The F1lytics logo over red and white racing graphics: Formula 1 stats, standings and live timing for ${CURRENT_SEASON}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 300;

/** The direct fallback uses the same design and season constants as page cards. */
export default async function OGImage() {
  return renderSocialImage({ path: "/" });
}
