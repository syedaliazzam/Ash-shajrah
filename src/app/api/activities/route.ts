import { NextResponse } from "next/server";
import { listActivitiesFromDb } from "@/lib/activities";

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
    const activities = await listActivitiesFromDb();
    return NextResponse.json(
      { data: activities },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("Activities lookup failed:", error);

    if (isTransientDatabaseError(error)) {
      return NextResponse.json(
        {
          data: [],
          warning: "Activities are temporarily unavailable.",
        },
        {
          headers: {
            "Cache-Control": "no-store, max-age=0",
          },
        }
      );
    }

    return NextResponse.json(
      { error: "Unable to load activities right now." },
      { status: 500 }
    );
  }
}
