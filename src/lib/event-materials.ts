import { getPgPool } from "@/lib/postgres";

export type EventMaterialLink = {
  label: string;
  url: string;
};

export type EventMaterial = {
  id: string;
  name: string;
  description: string;
  links: EventMaterialLink[];
};

function sanitizeExternalUrl(rawUrl: string | null | undefined): string {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return "";
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return "";
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/")) return trimmed;
  return `https://${trimmed}`;
}

function normalizeEventMaterialLinks(raw: unknown): EventMaterialLink[] {
  let source = raw;
  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      return [];
    }
  }

  if (!Array.isArray(source)) return [];

  const result: EventMaterialLink[] = [];

  for (const item of source) {
    if (typeof item === "string") {
      const url = sanitizeExternalUrl(item);
      if (url) {
        result.push({ label: item.trim() || url, url });
      }
      continue;
    }

    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    const rawUrl =
      (typeof record.url === "string" && record.url) ||
      (typeof record.href === "string" && record.href) ||
      (typeof record.link === "string" && record.link) ||
      "";
    const url = sanitizeExternalUrl(rawUrl);
    if (!url) continue;

    const rawLabel =
      (typeof record.label === "string" && record.label.trim()) ||
      (typeof record.title === "string" && record.title.trim()) ||
      (typeof record.name === "string" && record.name.trim()) ||
      url;

    result.push({ label: rawLabel, url });
  }

  return result;
}

/**
 * Fetches active event material rows from `public.event_materials` for display
 * at the end of the curriculum framework table.
 */
export async function listEventMaterialsFromDb(): Promise<EventMaterial[]> {
  const client = getPgPool();

  try {
    const result = await client.query<{
      id: string;
      name: string | null;
      description: string | null;
      links: unknown;
    }>(`
      select
        id,
        name,
        description,
        links
      from public.event_materials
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
          links: normalizeEventMaterialLinks(row.links),
        };
      })
      .filter((item): item is EventMaterial => Boolean(item));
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
