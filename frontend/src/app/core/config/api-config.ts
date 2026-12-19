import { environment } from "../../../environments/environment";

const isLocalPreviewHost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.hostname.endsWith(".run.app"));

export const API_URL = isLocalPreviewHost ? "/api" : environment.API_URL;
export const API_AUTH_URL = isLocalPreviewHost
  ? "/api/auth"
  : environment.API_AUTH_URL;
export const IMAGE_BASE_URL = isLocalPreviewHost
  ? ""
  : environment.IMAGE_BASE_URL;

export function isApiRequest(url: string): boolean {
  return (
    url.startsWith("/api") ||
    url.startsWith(API_URL) ||
    url.startsWith(API_AUTH_URL)
  );
}

export function resolveImageUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }
  if (IMAGE_BASE_URL && url.startsWith("/")) {
    return `${IMAGE_BASE_URL}${url}`;
  }
  return url;
}
