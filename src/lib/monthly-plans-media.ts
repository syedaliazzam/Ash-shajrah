export type MediaType = "image" | "video" | "pdf" | "document";

const MONTHLY_PLAN_VIDEO_REGEX = /\.(mp4|webm|ogg|mov|m4v|avi|mkv)(\?.*)?$/i;

export function isMonthlyPlanVideoUrl(pathOrUrl: string): boolean {
  const clean = pathOrUrl.trim().split("#")[0];
  return MONTHLY_PLAN_VIDEO_REGEX.test(clean);
}

export function withVideoPreviewFragment(url: string): string {
  const trimmed = url.trim();
  if (!trimmed || trimmed.includes("#")) return trimmed;
  return `${trimmed}#t=0.1`;
}

export function detectMediaType(pathOrUrl: string): MediaType {
  if (isMonthlyPlanVideoUrl(pathOrUrl)) {
    return "video";
  }
  const clean = pathOrUrl.toLowerCase().split(/[?#]/)[0];
  if (/\.pdf$/i.test(clean)) {
    return "pdf";
  }
  if (/\.(png|jpe?g|webp|gif|svg|avif)$/i.test(clean)) {
    return "image";
  }
  return "document";
}
