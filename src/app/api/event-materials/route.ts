import { NextResponse } from "next/server";
import { listEventMaterialsFromDb } from "@/lib/event-materials";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

function isTransientDatabaseError(error: unknown) {
  if (!error || typeof error !== "object") return false;

  const record = error as {
    code?: string;
    message?: string;
  };

  return (
    record.code === "ENOTFOUND" ||
    record.code === "ECONNREFUSED" ||
    record.code === "ETIMEDOUT" ||
    record.code === "EAI_AGAIN" ||
    (typeof record.message === "string" && record.message.includes("getaddrinfo"))
  );
}

export async function GET() {
  try {
    const materials = await listEventMaterialsFromDb();
    return NextResponse.json(
      { data: materials },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("Event materials lookup failed:", error);

    if (isTransientDatabaseError(error)) {
      return NextResponse.json(
        {
          data: [],
          warning: "Event materials are temporarily unavailable.",
        },
        {
          headers: {
            "Cache-Control": "no-store, max-age=0",
          },
        }
      );
    }

    return NextResponse.json(
      { error: "Unable to load event materials right now." },
      { status: 500 }
    );
  }
}
