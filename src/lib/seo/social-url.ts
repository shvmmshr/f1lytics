/** Bump when the social-card design changes, so crawlers request a fresh image. */
export const SOCIAL_IMAGE_VERSION = "2026-12-25.5";

/** The path picks the composition; the title is only drawn on pages the card does not know. */
export function socialImagePath({ title, path }: { title: string; path: string }): `/${string}` {
  const params = new URLSearchParams({ v: SOCIAL_IMAGE_VERSION, path, title });
  return `/api/og?${params}`;
}

export function versionedImagePath(path: `/${string}`): `/${string}` {
  const url = new URL(path, "https://f1lytics.com");
  url.searchParams.set("v", SOCIAL_IMAGE_VERSION);
  return `${url.pathname}${url.search}` as `/${string}`;
}
