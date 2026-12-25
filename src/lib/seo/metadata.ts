import type { Metadata } from "next";
import { CURRENT_SEASON } from "@/lib/season";
import { socialImagePath, versionedImagePath } from "./social-url";

export const SITE_NAME = "F1lytics";
export const SITE_URL = "https://f1lytics.com";
export const SITE_LOCALE = "en_US";
export const ROOT_TITLE = `F1lytics · ${CURRENT_SEASON} Formula 1 Stats & Standings`;
export const ROOT_DESCRIPTION =
  `Standings, race results, driver and team stats, telemetry, and the full ${CURRENT_SEASON} Formula 1 calendar in one place, plus live timing when sessions are running.`;

export interface PageMetadataInput {
  title: string;
  description: string;
  path: "/" | `/${string}`;
  absoluteTitle?: boolean;
  noIndex?: boolean;
  imagePath?: `/${string}`;
  /** Eyebrow on the generated social card, e.g. "DRIVER PROFILE". */
  imageEyebrow?: string;
  /** Optional query context for a share variant; the page canonical stays unchanged. */
  imageContext?: `/${string}`;
}

export type RaceSeoState =
  | "upcoming"
  | "weekend"
  | "completed"
  | "cancelled";

export function absoluteUrl(path: PageMetadataInput["path"]): string {
  return new URL(path, `${SITE_URL}/`).toString();
}

export function createPageMetadata({
  title,
  description,
  path,
  absoluteTitle = false,
  noIndex = false,
  imagePath,
  imageEyebrow,
  imageContext,
}: PageMetadataInput): Metadata {
  const url = absoluteUrl(path);
  const generated = socialImagePath({ title, description, path: imageContext ?? path, eyebrow: imageEyebrow });
  const image = absoluteUrl(imagePath ? versionedImagePath(imagePath) : generated);

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      locale: SITE_LOCALE,
      siteName: SITE_NAME,
      type: "website",
      images: [{ url: image, width: 1200, height: 630, alt: `${title} social card` }],
    },
    twitter: {
      title,
      description,
      card: "summary_large_image",
      images: [image],
    },
    robots: noIndex
      ? {
          index: false,
          follow: true,
          googleBot: { index: false, follow: true },
        }
      : undefined,
  };
}
