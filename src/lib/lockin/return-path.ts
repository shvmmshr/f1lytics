const HOME = "/lockin";
const ORIGIN = "https://return.invalid";

/**
 * Where to go after sign-in. Only same-site paths are honoured. The value is
 * resolved the way a browser would, because "/\host" and "//host" both leave the site.
 */
export function safeReturnPath(value: string | string[] | undefined): string {
  if (typeof value !== "string" || !value.startsWith("/") || !URL.canParse(value, ORIGIN)) return HOME;
  const url = new URL(value, ORIGIN);
  return url.origin === ORIGIN ? `${url.pathname}${url.search}${url.hash}` : HOME;
}
