import { getPgPool } from "@/lib/postgres";
import { isMonthlyPlanVideoUrl } from "@/lib/monthly-plans-media";

export type ActivityMediaType = "image" | "video" | "other";

export type ActivityMediaItem = {
  url: string;
  fileType: ActivityMediaType;
  originalName: string;
};

export type ActivityItem = {
  id: string;
  name: string;
  description: string;
  media: ActivityMediaItem[];
};

const IMAGE_EXTENSION_REGEX = /\.(png|jpe?g|webp|gif|svg|avif|bmp|tiff?)(\?.*)?$/i;

function deriveSupabaseUrl(): string {
  const envUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  if (envUrl) return envUrl.replace(/\/$/, "");

  const dbUrl = process.env.DATABASE_URL || process.env.DIRECT_URL || "";
  const hostMatch = dbUrl.match(/postgres\.([a-z0-9]+)\./i);
  if (hostMatch?.[1]) return `https://${hostMatch[1]}.supabase.co`;

  const userMatch = dbUrl.match(/postgresql:\/\/postgres\.([a-z0-9]+):/i);
  if (userMatch?.[1]) return `https://${userMatch[1]}.supabase.co`;

  return "";
}

function resolveActivityStorageUrl(
  rawPath: string,
  bucket = "ash-shajrah"
): string {
  const trimmed = rawPath.trim();
  if (!trimmed) return "";
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/") && !trimmed.startsWith("/storage/")) return trimmed;

  const supabaseUrl = deriveSupabaseUrl();
  if (!supabaseUrl) return trimmed;

  let path = trimmed.replace(/^\/+/, "");
  if (path.startsWith("storage/v1/object/public/")) {
    path = path.replace(/^storage\/v1\/object\/public\//, "");
  }
  if (path.startsWith(`${bucket}/`)) {
    path = path.slice(bucket.length + 1);
  }

  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${path}`;
}

function detectActivityMediaType(
  rawType: unknown,
  pathOrUrl: string,
  originalName: string
): ActivityMediaType {
  const norm = typeof rawType === "string" ? rawType.trim().toLowerCase() : "";
  if (norm === "video" || isMonthlyPlanVideoUrl(pathOrUrl) || isMonthlyPlanVideoUrl(originalName)) {
    return "video";
  }
  if (
    ["image", "img", "photo", "picture"].includes(norm) ||
    IMAGE_EXTENSION_REGEX.test(pathOrUrl.split("#")[0]) ||
    IMAGE_EXTENSION_REGEX.test(originalName.split("#")[0])
  ) {
    return "image";
  }
  return "other";
}

function normalizeActivityMedia(raw: unknown): ActivityMediaItem[] {
  let source = raw;
  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      return [];
    }
  }

  if (!Array.isArray(source)) return [];

  const result: ActivityMediaItem[] = [];

  for (const item of source) {
    if (typeof item === "string") {
      const url = resolveActivityStorageUrl(item);
      if (!url) continue;
      const originalName = item.split("/").pop() || "Activity file";
      result.push({
        url,
        fileType: detectActivityMediaType(null, url, originalName),
        originalName,
      });
      continue;
    }

    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    const rawPath =
      (typeof record.path === "string" && record.path) ||
      (typeof record.url === "string" && record.url) ||
      (typeof record.file_url === "string" && record.file_url) ||
      (typeof record.stored_path === "string" && record.stored_path) ||
      (typeof record.object_path === "string" && record.object_path) ||
      "";
    const bucket =
      (typeof record.bucket === "string" && record.bucket.trim()) || "ash-shajrah";
    const url = resolveActivityStorageUrl(rawPath, bucket);
    if (!url) continue;

    const rawOriginalName =
      (typeof record.originalName === "string" && record.originalName.trim()) ||
      (typeof record.original_name === "string" && record.original_name.trim()) ||
      (typeof record.name === "string" && record.name.trim()) ||
      (typeof record.title === "string" && record.title.trim()) ||
      rawPath.split("/").pop() ||
      "Activity media";

    result.push({
      url,
      fileType: detectActivityMediaType(
        record.fileType ?? record.file_type,
        url,
        rawOriginalName
      ),
      originalName: rawOriginalName,
    });
  }

  return result;
}

/**
 * Fetches active activities from `public.activities` for display at the bottom
 * of the curriculum framework table.
 */
export async function listActivitiesFromDb(): Promise<ActivityItem[]> {
  const client = getPgPool();

  try {
    const result = await client.query<{
      id: string;
      name: string | null;
      description: string | null;
      images: unknown;
    }>(`
      select
        id,
        name,
        description,
        images
      from public.activities
      where lower(trim(coalesce(status, 'active'))) = 'active'
      order by created_at desc
    `);

    return result.rows
      .map((row) => {
        const name = row.name?.trim() || "";
        if (!name) return null;
        return {
          id: row.id,
          name,
          description: row.description?.trim() || "",
          media: normalizeActivityMedia(row.images),
        };
      })
      .filter((item): item is ActivityItem => Boolean(item));
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: unknown }).code === "42P01"
    ) {
      return [];
    }
    throw error;
  }
}
