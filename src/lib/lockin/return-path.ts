const HOME = "/lockin";
const ORIGIN = "https://return.invalid";

/**
 * Where to go after sign-in. Only same-site paths are honoured. The value is
 * resolved the way a browser would, because "/\host" and "//host" both leave the site,
 * and the check runs on the resolved path: "/.//host" only becomes "//host" after parsing.
 */
export function safeReturnPath(value: string | string[] | undefined): string {
  if (typeof value !== "string" || !value.startsWith("/") || !URL.canParse(value, ORIGIN)) return HOME;
  const url = new URL(value, ORIGIN);
  if (url.origin !== ORIGIN || url.pathname.startsWith("//")) return HOME;
  return `${url.pathname}${url.search}${url.hash}`;
}
