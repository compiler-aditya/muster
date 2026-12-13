/**
 * Where the API is. Empty means "the same address as the pages", which is how
 * the deployed app runs. In development the pages and the API are on different
 * ports, so NEXT_PUBLIC_API_URL points at the API.
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

/** The WebSocket address for a path on the API. Only call this in the browser. */
export function socketUrl(path: string): string {
  const url = new URL(path, API_URL || window.location.origin);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}
