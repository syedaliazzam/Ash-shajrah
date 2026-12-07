import { Metadata } from "next";
import { HomePageContent } from "@/components/pages/HomePageContent";
import { OrganizationJsonLd } from "@/components/seo/OrganizationJsonLd";
import { listPublicEventsFromDb } from "@/lib/public-events-db";
import { listMonthlyPlansFromDb } from "@/lib/monthly-plans";
import { listCurriculumEventsFromDb } from "@/lib/curriculum-events";
import { listActivitiesFromDb } from "@/lib/activities";
import { listEducationalDocumentsFromDb } from "@/lib/educational-documents";
import { listEventMaterialsFromDb } from "@/lib/event-materials";
import { listTrainingSessionVideosFromDb } from "@/lib/training-sessions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Ash-Shajrah Learning Hub (ALH) | Online Learning, Character & Leadership",
  description:
    "Ash-Shajrah Learning Hub (ALH) is an online early years learning hub focused on Play Group, Prep-I, Prep-II, parent partnership, Islamic values, character building, and home-based learning support.",
};

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

export default async function HomePage() {
  const [
    events,
    monthlyPlans,
    curriculumEvents,
    educationalDocuments,
    eventMaterials,
    activities,
    trainingSessions,
  ] =
    await Promise.all([
      withTimeout(
        listPublicEventsFromDb().catch(() => ({
          currentUpcoming: [],
          past: [],
        })),
        10000,
        { currentUpcoming: [], past: [] }
      ),
      withTimeout(
        listMonthlyPlansFromDb().catch((err) => {
          console.error("Monthly plans fetch error:", err);
          return null;
        }),
        10000,
        null
      ),
      withTimeout(
        listCurriculumEventsFromDb().catch((err) => {
          console.error("Curriculum events fetch error:", err);
          return [];
        }),
        10000,
        []
      ),
      withTimeout(
        listEducationalDocumentsFromDb().catch((err) => {
          console.error("Educational documents fetch error:", err);
          return [];
        }),
        10000,
        []
      ),
      withTimeout(
        listEventMaterialsFromDb().catch((err) => {
          console.error("Event materials fetch error:", err);
          return [];
        }),
        10000,
        []
      ),
      withTimeout(
        listActivitiesFromDb().catch((err) => {
          console.error("Activities fetch error:", err);
          return [];
        }),
        10000,
        []
      ),
      withTimeout(
        listTrainingSessionVideosFromDb().catch((err) => {
          console.error("Training sessions fetch error:", err);
          return [];
        }),
        10000,
        []
      ),
    ]);

  const nearestUpcoming =
    events.currentUpcoming.find((item) => item.lifecycle === "upcoming") || null;

  return (
    <>
      <OrganizationJsonLd />
      <HomePageContent
        initialUpcomingEvent={nearestUpcoming}
        initialPastEvents={events.past}
        initialMonthlyPlans={monthlyPlans}
        initialCurriculumEvents={curriculumEvents}
        initialEducationalDocuments={educationalDocuments}
        initialEventMaterials={eventMaterials}
        initialActivities={activities}
        initialTrainingSessions={trainingSessions}
      />
    </>
  );
}
