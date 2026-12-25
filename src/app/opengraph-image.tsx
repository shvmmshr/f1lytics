import { CURRENT_SEASON } from "@/lib/season";
import { renderSocialImage } from "@/lib/seo/social-image";

export const alt = `${CURRENT_SEASON} in large type beside an outline of the first race circuit, with cars on a lap`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 300;

/** The direct fallback uses the same design and season constants as page cards. */
export default async function OGImage() {
  return renderSocialImage({ path: "/" });
}
