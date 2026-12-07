"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollTrigger, useGSAP } from "@/lib/gsap";
import { scrollReveal } from "@/lib/animations";
import { useLanguage } from "@/contexts/LanguageContext";
import { CurriculumEventsSlider } from "@/components/sections/CurriculumEventsSlider";
import { ASH_SHAJRAH_WHATSAPP_URL } from "@/lib/constants";
import { detectMediaType, withVideoPreviewFragment } from "@/lib/monthly-plans-media";
import type { ActivityItem, ActivityMediaItem } from "@/lib/activities";
import type { CurriculumEvent } from "@/lib/curriculum-events";
import type { EducationalDocument } from "@/lib/educational-documents";
import type { EventMaterial, EventMaterialLink } from "@/lib/event-materials";
import type { PublicEvent } from "@/lib/public-events";

function DocumentFileIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
      <polyline points="10 9 9 9 8 9" />
    </svg>
  );
}

function ArrowExternalIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

function LinkPillIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function ImagePillIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  );
}

function VideoPillIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <polygon points="23 7 16 12 23 17 23 7" />
      <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
    </svg>
  );
}

function CurriculumAttachmentPill({
  href,
  onClick,
  label,
  icon,
}: {
  href?: string;
  onClick?: () => void;
  label: string;
  icon: React.ReactNode;
}) {
  const className =
    "group/doc inline-flex items-center gap-2 rounded-xl border border-emerald/20 bg-emerald/5 px-3 py-1.5 text-xs font-semibold text-emerald-deep shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-gold hover:bg-gold/15 hover:text-emerald-deep hover:shadow-sm";

  const inner = (
    <>
      {icon}
      <span className="truncate max-w-[260px] sm:max-w-[340px]">{label}</span>
      <ArrowExternalIcon className="h-3 w-3 shrink-0 opacity-60 transition-transform group-hover/doc:translate-x-0.5" />
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={className} title={label}>
        {inner}
      </button>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      title={label}
    >
      {inner}
    </a>
  );
}

const normalizeCurriculumTitle = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

type TableRowItem = {
  id: string;
  area: string;
  description: string;
  documents: EducationalDocument[];
  links?: EventMaterialLink[];
  media?: ActivityMediaItem[];
  isCustom?: boolean;
};

const LMS_PORTAL_URL = "https://lms.ashshajrah.com/";
const MAX_VISIBLE_ROW_LINKS = 10;

type PreviewKind = "image" | "video" | "pdf" | "document";

type PreviewModalState = {
  title: string;
  url: string;
  kind: PreviewKind;
};

function inferPreviewKind(
  url: string,
  explicitType?: ActivityMediaItem["fileType"]
): PreviewKind {
  if (explicitType === "video") return "video";
  if (explicitType === "image") return "image";

  let target = url.trim();
  try {
    const queryIndex = target.indexOf("?");
    if (queryIndex >= 0) {
      const params = new URLSearchParams(target.slice(queryIndex + 1));
      const pathParam = params.get("path");
      if (pathParam) target = pathParam;
    }
  } catch {
    // ignore invalid query strings
  }

  let decoded = target;
  try {
    decoded = decodeURIComponent(target);
  } catch {
    // keep raw target
  }

  const detected = detectMediaType(decoded);
  if (detected === "video" || detected === "image" || detected === "pdf") {
    return detected;
  }
  return "document";
}

export function CurriculumSection({
  initialCurriculumEvents = [],
  initialEducationalDocuments = [],
  initialEventMaterials = [],
  initialActivities = [],
  initialPastEvents = [],
}: {
  initialCurriculumEvents?: CurriculumEvent[];
  initialEducationalDocuments?: EducationalDocument[];
  initialEventMaterials?: EventMaterial[];
  initialActivities?: ActivityItem[];
  initialPastEvents?: PublicEvent[];
} = {}) {
  const { t, language } = useLanguage();
  const isUrdu = language === "ur";
  const sectionRef = useRef<HTMLElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const [documents, setDocuments] = useState<EducationalDocument[]>(
    () => initialEducationalDocuments || []
  );
  const [eventMaterials, setEventMaterials] = useState<EventMaterial[]>(
    () => initialEventMaterials || []
  );
  const [activities, setActivities] = useState<ActivityItem[]>(
    () => initialActivities || []
  );
  const [previewModal, setPreviewModal] = useState<PreviewModalState | null>(
    null
  );
  const [expandedRowIds, setExpandedRowIds] = useState<Record<string, boolean>>(
    {}
  );

  useEffect(() => {
    if (initialEducationalDocuments && initialEducationalDocuments.length > 0) {
      setDocuments(initialEducationalDocuments);
      return;
    }

    let cancelled = false;

    const loadDocuments = async () => {
      try {
        const response = await fetch("/api/educational-documents", {
          method: "GET",
        });

        if (!response.ok) return;

        const payload = await response.json().catch(() => ({}));
        const rows = Array.isArray((payload as { data?: unknown })?.data)
          ? ((payload as { data?: EducationalDocument[] }).data ?? [])
          : [];

        if (!cancelled) {
          setDocuments(rows.filter((row) => row?.fileUrl && row?.title));
        }
      } catch {
        if (!cancelled) {
          setDocuments([]);
        }
      }
    };

    void loadDocuments();

    return () => {
      cancelled = true;
    };
  }, [initialEducationalDocuments]);

  useEffect(() => {
    if (initialEventMaterials && initialEventMaterials.length > 0) {
      setEventMaterials(initialEventMaterials);
      return;
    }

    let cancelled = false;

    const loadEventMaterials = async () => {
      try {
        const response = await fetch("/api/event-materials", {
          method: "GET",
        });

        if (!response.ok) return;

        const payload = await response.json().catch(() => ({}));
        const rows = Array.isArray((payload as { data?: unknown })?.data)
          ? ((payload as { data?: EventMaterial[] }).data ?? [])
          : [];

        if (!cancelled) {
          setEventMaterials(rows.filter((row) => row?.name));
        }
      } catch {
        if (!cancelled) {
          setEventMaterials([]);
        }
      }
    };

    void loadEventMaterials();

    return () => {
      cancelled = true;
    };
  }, [initialEventMaterials]);

  useEffect(() => {
    if (initialActivities && initialActivities.length > 0) {
      setActivities(initialActivities);
      return;
    }

    let cancelled = false;

    const loadActivities = async () => {
      try {
        const response = await fetch("/api/activities", {
          method: "GET",
        });

        if (!response.ok) return;

        const payload = await response.json().catch(() => ({}));
        const rows = Array.isArray((payload as { data?: unknown })?.data)
          ? ((payload as { data?: ActivityItem[] }).data ?? [])
          : [];

        if (!cancelled) {
          setActivities(rows.filter((row) => row?.name));
        }
      } catch {
        if (!cancelled) {
          setActivities([]);
        }
      }
    };

    void loadActivities();

    return () => {
      cancelled = true;
    };
  }, [initialActivities]);

  useEffect(() => {
    if (!previewModal) return;

    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPreviewModal(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [previewModal]);

  const tableRows = useMemo(() => {
    // 1. Initial core rows from translations with explicit Yearly Planning and Material List
    const baseRows = [...t.curriculumTable.rows];

    // Ensure Yearly Planning row exists in base rows if not already defined
    const hasYearlyPlanRow = baseRows.some((r) =>
      normalizeCurriculumTitle(r.area).includes("yearly") ||
      r.area.includes("سالانہ")
    );
    if (!hasYearlyPlanRow) {
      baseRows.splice(1, 0, {
        area: isUrdu ? "سالانہ منصوبہ بندی (Yearly Planning)" : "Yearly Planning",
        description: isUrdu
          ? "جامع تعلیمی خاکہ، نصابی پیش رفت، اصطلاحی سنگ میل اور ترقیاتی اہداف کا سالانہ فریم ورک۔"
          : "Comprehensive yearly plan, syllabus progression, term milestones, and developmental roadmap.",
      });
    }

    // Ensure Material List row exists in base rows if not already defined
    const hasMaterialListRow = baseRows.some((r) =>
      normalizeCurriculumTitle(r.area).includes("material") ||
      r.area.includes("سامان")
    );
    if (!hasMaterialListRow) {
      baseRows.splice(2, 0, {
        area: isUrdu ? "تعلیمی سامان اور وسائل (Material List)" : "Material List & Resources",
        description: isUrdu
          ? "کلاس کی سرگرمیوں، گھریلو مطالعہ اور عملی سیکھنے کے لیے درکار ضروری سامان اور وسائل کی فہرست۔"
          : "Recommended learning resources, activity materials, and home study supplies for each class level.",
      });
    }

    const staticRows: TableRowItem[] = baseRows.map((row, index) => ({
      id: `static-${index}`,
      area: row.area,
      description: row.description,
      documents: [],
    }));

    // Exclude parent_guide documents per requirement
    const isParentGuideDoc = (doc: EducationalDocument) => {
      const normType = (doc.documentType || "").toLowerCase().trim();
      const normTitle = (doc.title || "").toLowerCase().trim();
      return (
        normType === "parent_guide" ||
        normType === "parent-guide" ||
        normType === "parentguide" ||
        normType.includes("parent") ||
        normTitle.includes("parent guide") ||
        normTitle.includes("parent_guide") ||
        normTitle.includes("رہنمائی برائے والدین") ||
        normTitle.includes("والدین")
      );
    };

    const eligibleDocs = documents.filter((doc) => !isParentGuideDoc(doc));
    const claimedDocIds = new Set<string>();

    // 2. Attach matching documents to rows
    staticRows.forEach((row) => {
      const normArea = normalizeCurriculumTitle(row.area);

      eligibleDocs.forEach((doc) => {
        const normTitle = normalizeCurriculumTitle(doc.title);
        const normType = doc.documentType.toLowerCase().trim();
        const normClass = (doc.classLevel || "").toLowerCase().trim();

        let isMatch = false;

        // Yearly Planning match
        if (
          (normArea.includes("yearly") || row.area.includes("سالانہ")) &&
          (normType === "yearly_plan" || normTitle.includes("yearly") || doc.title.includes("سالانہ"))
        ) {
          isMatch = true;
        }
        // Material List match
        else if (
          (normArea.includes("material") || row.area.includes("سامان")) &&
          (normType === "material_list" || normTitle.includes("material") || doc.title.includes("سامان"))
        ) {
          isMatch = true;
        }
        // Curriculum Plan general match
        else if (
          (normArea === "curriculum" || normArea === "نصاب") &&
          (normType === "curriculum" || normTitle.includes("curriculum") || doc.title.includes("نصاب"))
        ) {
          isMatch = true;
        }
        // Direct title match or title containing area name
        else if (
          normTitle &&
          (normTitle === normArea ||
            normArea.includes(normTitle) ||
            normTitle.includes(normArea))
        ) {
          isMatch = true;
        }
        // Seerat un Nabi
        else if (
          normArea.includes("seerat") &&
          (normTitle.includes("seerat") || normType.includes("seerat"))
        ) {
          isMatch = true;
        }
        // Early Years Planning Prep
        else if (
          (normArea.includes("prep") || normArea.includes("پری")) &&
          (normArea.includes("planning") || normArea.includes("پلاسنگ")) &&
          (normTitle.includes("prep") ||
            normClass.includes("prep") ||
            normTitle.includes("planning"))
        ) {
          isMatch = true;
        }
        // Early Years Planning Play Group
        else if (
          (normArea.includes("play") || normArea.includes("پلے")) &&
          (normArea.includes("planning") || normArea.includes("پلاسنگ")) &&
          (normTitle.includes("play") ||
            normClass.includes("play") ||
            normTitle.includes("planning"))
        ) {
          isMatch = true;
        }
        // Fehm-e-Deen
        else if (
          normArea.includes("fehm") &&
          (normTitle.includes("fehm") ||
            normTitle.includes("deen") ||
            normType.includes("fehm"))
        ) {
          isMatch = true;
        }
        // Islamic Values
        else if (
          normArea.includes("islamic") &&
          (normTitle.includes("islamic") || normTitle.includes("akhlaq"))
        ) {
          isMatch = true;
        }

        if (isMatch) {
          row.documents.push(doc);
          claimedDocIds.add(doc.id);
        }
      });
    });

    // 3. For any remaining document types without an existing row:
    // Create new rows where Area = doc.title, and "What Students Will Learn" = document pills
    const unclaimedDocs = eligibleDocs.filter((doc) => !claimedDocIds.has(doc.id));
    const customGroups = new Map<
      string,
      { area: string; description: string; docs: EducationalDocument[] }
    >();

    unclaimedDocs.forEach((doc) => {
      const groupKey = normalizeCurriculumTitle(doc.title) || doc.id;
      const areaTitle = doc.title.trim();
      const areaDescription = isUrdu
        ? "طلبہ کی تدریس، رہنمائی اور تعلیمی مقاصد کے لیے فراہم کردہ دستاویزی مواد اور نصابی وسائل۔"
        : "Verified educational learning resources, syllabus materials, and supporting documentation.";

      if (!customGroups.has(groupKey)) {
        customGroups.set(groupKey, {
          area: areaTitle,
          description: areaDescription,
          docs: [],
        });
      }

      customGroups.get(groupKey)!.docs.push(doc);
    });

    const additionalRows: TableRowItem[] = Array.from(customGroups.entries()).map(
      ([key, group]) => ({
        id: `custom-${key}`,
        area: group.area,
        description: group.description,
        documents: group.docs,
        isCustom: true,
      })
    );

    const eventMaterialRows: TableRowItem[] = eventMaterials.map((item) => ({
      id: `event-material-${item.id}`,
      area: item.name,
      description: item.description,
      documents: [],
      links: item.links,
      isCustom: true,
    }));

    const activityRows: TableRowItem[] = activities.map((item) => ({
      id: `activity-${item.id}`,
      area: item.name,
      description: item.description,
      documents: [],
      media: item.media,
      isCustom: true,
    }));

    return [...staticRows, ...additionalRows, ...eventMaterialRows, ...activityRows];
  }, [t.curriculumTable.rows, documents, eventMaterials, activities, isUrdu]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => window.cancelAnimationFrame(id);
  }, [expandedRowIds]);

  useGSAP(
    () => {
      if (!sectionRef.current || !tableRef.current) return;

      scrollReveal("[data-curriculum-row]", {
        trigger: sectionRef.current,
        start: "top 75%",
        stagger: 0.08,
        y: 20,
      });
    },
    { scope: sectionRef }
  );

  return (
    <section
      ref={sectionRef}
      id="curriculum"
      className="relative overflow-hidden bg-gradient-to-b from-white via-cream/30 to-emerald/[0.02] px-6 py-24 lg:px-8 lg:py-32"
    >
      <div className="relative mx-auto max-w-5xl">
        <div className={`mb-12 sm:mb-16 text-center ${isUrdu ? "font-urdu" : ""}`}>
          <span
            className={`mb-5 inline-block rounded-full border border-emerald/20 bg-emerald/10 px-5 py-2 font-semibold uppercase text-emerald ${
              isUrdu ? "font-urdu text-sm tracking-widest" : "text-sm tracking-[0.2em]"
            }`}
          >
            {t.nav.curriculum}
          </span>

          <div className="mx-auto max-w-3xl text-center">
            <h2
              className={`${
                isUrdu ? "leading-[1.7]" : "font-display leading-tight"
              } text-3xl font-bold sm:text-4xl lg:text-[2.6rem] text-emerald-deep`}
            >
              {t.curriculumTable.title}
            </h2>
            <p
              className={`mt-4 text-emerald/70 ${
                isUrdu
                  ? "leading-[2] sm:text-lg sm:leading-[2.1]"
                  : "text-base leading-relaxed sm:text-lg"
              }`}
            >
              {t.curriculumTable.subtitle}
            </p>
          </div>
        </div>

        <div
          ref={tableRef}
          className="overflow-hidden rounded-2xl border border-emerald/15 bg-white/70 shadow-lg shadow-emerald-deep/5 backdrop-blur-md"
        >
          {/* Desktop / tablet table header */}
          <div
            className={`hidden border-b border-emerald/15 bg-emerald/5 px-6 py-4 md:grid md:grid-cols-[1fr_2fr] sm:px-8 ${
              isUrdu ? "text-right font-urdu" : "text-left font-display"
            }`}
          >
            <div className="text-lg font-semibold text-emerald-deep">
              {t.curriculumTable.headers.area}
            </div>
            <div className="text-lg font-semibold text-emerald-deep">
              {t.curriculumTable.headers.description}
            </div>
          </div>

          <div className="divide-y divide-emerald/10">
            {tableRows.map((row) => {
              const rowAttachments: Array<{
                key: string;
                label: string;
                href?: string;
                onClick?: () => void;
                icon: React.ReactNode;
              }> = [
                ...row.documents.map((doc) => ({
                  key: `doc-${doc.id}`,
                  label: doc.title,
                  onClick: () =>
                    setPreviewModal({
                      title: doc.title,
                      url: doc.fileUrl,
                      kind: inferPreviewKind(doc.fileUrl),
                    }),
                  icon: (
                    <DocumentFileIcon className="h-4 w-4 shrink-0 text-emerald transition-colors group-hover/doc:text-gold" />
                  ),
                })),
                ...(row.links ?? []).map((link, linkIndex) => ({
                  key: `link-${linkIndex}`,
                  label: link.label,
                  href: link.url,
                  icon: (
                    <LinkPillIcon className="h-4 w-4 shrink-0 text-emerald transition-colors group-hover/doc:text-gold" />
                  ),
                })),
                ...(row.media ?? []).map((mediaItem, itemIndex) => ({
                  key: `media-${itemIndex}`,
                  label: mediaItem.originalName,
                  onClick: () =>
                    setPreviewModal({
                      title: mediaItem.originalName,
                      url: mediaItem.url,
                      kind: inferPreviewKind(mediaItem.url, mediaItem.fileType),
                    }),
                  icon:
                    mediaItem.fileType === "video" ? (
                      <VideoPillIcon className="h-4 w-4 shrink-0 text-emerald transition-colors group-hover/doc:text-gold" />
                    ) : mediaItem.fileType === "image" ? (
                      <ImagePillIcon className="h-4 w-4 shrink-0 text-emerald transition-colors group-hover/doc:text-gold" />
                    ) : (
                      <DocumentFileIcon className="h-4 w-4 shrink-0 text-emerald transition-colors group-hover/doc:text-gold" />
                    ),
                })),
              ];

              const isExpanded = Boolean(expandedRowIds[row.id]);
              const hasMoreLinks = rowAttachments.length > MAX_VISIBLE_ROW_LINKS;
              const visibleAttachments =
                isExpanded || !hasMoreLinks
                  ? rowAttachments
                  : rowAttachments.slice(0, MAX_VISIBLE_ROW_LINKS);

              return (
                <article
                  key={row.id}
                  data-curriculum-row
                  className={`px-5 py-5 transition-colors hover:bg-emerald/5 sm:px-8 md:grid md:grid-cols-[1fr_2fr] md:gap-6 ${
                    isUrdu ? "text-right font-urdu" : "text-left"
                  }`}
                >
                  <div className="flex flex-col gap-1.5">
                    <div
                      className={`font-semibold text-emerald-deep ${
                        isUrdu ? "text-lg leading-[1.8]" : "text-base"
                      }`}
                    >
                      {row.area}
                    </div>
                  </div>

                  <div className="mt-2 md:mt-0">
                    <p
                      className={`mb-1 text-[11px] font-semibold uppercase tracking-wider text-emerald/50 md:hidden ${
                        isUrdu ? "font-urdu normal-case tracking-normal" : ""
                      }`}
                    >
                      {t.curriculumTable.headers.description}
                    </p>
                    {row.description ? (
                      <div
                        className={`text-emerald-deep/80 ${
                          isUrdu ? "text-base leading-[2.1]" : "text-sm leading-relaxed sm:text-base"
                        }`}
                      >
                        {row.description}
                      </div>
                    ) : null}

                    {/* Attached Documents, Event Material Links & Activity Media */}
                    {visibleAttachments.length > 0 && (
                      <div className={`${row.description ? "mt-3.5" : ""} flex flex-wrap gap-2.5`}>
                        {visibleAttachments.map((attachment) => (
                          <CurriculumAttachmentPill
                            key={attachment.key}
                            href={attachment.href}
                            onClick={attachment.onClick}
                            label={attachment.label}
                            icon={attachment.icon}
                          />
                        ))}

                        {hasMoreLinks && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedRowIds((prev) => ({
                                ...prev,
                                [row.id]: !prev[row.id],
                              }))
                            }
                            className={`inline-flex items-center gap-1.5 rounded-xl border border-gold/40 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-emerald-deep shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-gold hover:bg-gold/20 hover:shadow-sm ${
                              isUrdu ? "font-urdu" : ""
                            }`}
                          >
                            <span>
                              {isExpanded
                                ? isUrdu
                                  ? "کم دکھائیں"
                                  : "Show Less"
                                : isUrdu
                                  ? `مزید دیکھیں (${rowAttachments.length - MAX_VISIBLE_ROW_LINKS}+)`
                                  : `Show More (${rowAttachments.length - MAX_VISIBLE_ROW_LINKS}+)`}
                            </span>
                            <svg
                              viewBox="0 0 24 24"
                              className={`h-3.5 w-3.5 transition-transform duration-200 ${
                                isExpanded ? "rotate-180" : ""
                              }`}
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              aria-hidden
                            >
                              <path
                                d="M6 9l6 6 6-6"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <CurriculumEventsSlider
          language={language}
          initialEvents={initialCurriculumEvents}
          initialPastEvents={initialPastEvents}
        />
      </div>

      {previewModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6">
          <div
            className="absolute inset-0 bg-emerald-deep/60 backdrop-blur-sm"
            onClick={() => setPreviewModal(null)}
            aria-hidden
          />
          <div
            role="dialog"
            aria-modal="true"
            dir={isUrdu ? "rtl" : "ltr"}
            lang={isUrdu ? "ur" : "en"}
            className={`relative z-10 flex max-h-[92vh] w-[94vw] max-w-4xl flex-col overflow-hidden rounded-2xl border border-emerald/20 bg-[#fffdf7] shadow-2xl sm:rounded-3xl ${
              isUrdu ? "font-urdu text-right" : "text-left"
            }`}
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-emerald/15 bg-white/85 px-4 py-3 sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold/15 text-emerald-deep">
                  <DocumentFileIcon className="h-4 w-4" />
                </span>
                <span className="truncate text-sm font-bold text-emerald-deep sm:text-base">
                  {previewModal.title}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald/10 text-emerald-deep transition hover:bg-emerald/20"
                aria-label={isUrdu ? "بند کریں" : "Close"}
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                  <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>

            <div className="relative flex min-h-[460px] flex-1 items-center justify-center overflow-y-auto bg-[#fff8ea] p-4 sm:min-h-[540px] sm:p-8">
              {/* Blurred Background Preview */}
              <div
                className="pointer-events-none absolute inset-0 flex select-none items-center justify-center overflow-hidden p-3 sm:p-5"
                aria-hidden
              >
                {previewModal.kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewModal.url}
                    alt=""
                    className="h-full w-full scale-[1.02] rounded-xl object-contain opacity-95 blur-[5px]"
                  />
                ) : previewModal.kind === "video" ? (
                  <video
                    src={withVideoPreviewFragment(previewModal.url)}
                    preload="metadata"
                    muted
                    playsInline
                    className="h-full w-full scale-[1.02] rounded-xl object-contain opacity-95 blur-[5px]"
                  />
                ) : previewModal.kind === "pdf" ? (
                  <iframe
                    src={`${previewModal.url}#toolbar=0&navpanes=0&scrollbar=0`}
                    title={previewModal.title}
                    className="h-full w-full scale-[1.02] rounded-xl border-0 bg-white opacity-95 blur-[4.5px]"
                  />
                ) : (
                  <div className="mx-auto flex h-[88%] w-[86%] max-w-2xl flex-col gap-4 rounded-2xl border border-emerald/15 bg-white p-8 opacity-95 shadow-lg blur-[4.5px]">
                    <div className="h-6 w-2/3 rounded-full bg-emerald-deep/20" />
                    <div className="h-3 w-1/3 rounded-full bg-gold/30" />
                    <div className="mt-4 space-y-3">
                      <div className="h-3 w-full rounded-full bg-emerald/15" />
                      <div className="h-3 w-11/12 rounded-full bg-emerald/15" />
                      <div className="h-3 w-5/6 rounded-full bg-emerald/15" />
                      <div className="h-3 w-full rounded-full bg-emerald/15" />
                      <div className="h-3 w-4/5 rounded-full bg-emerald/15" />
                    </div>
                    <div className="mt-4 space-y-3">
                      <div className="h-3 w-full rounded-full bg-emerald/12" />
                      <div className="h-3 w-10/12 rounded-full bg-emerald/12" />
                      <div className="h-3 w-3/4 rounded-full bg-emerald/12" />
                    </div>
                  </div>
                )}
              </div>

              {/* Light Protective Tint (keeps background preview clearly recognizable) */}
              <div
                className="pointer-events-none absolute inset-0 bg-cream/20"
                aria-hidden
              />

              {/* Compact LMS Access & Contact Overlay Card */}
              <div className="relative z-10 w-full max-w-sm rounded-2xl border border-emerald/15 bg-white/92 p-4 text-center shadow-2xl backdrop-blur-xs sm:p-5">
                <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full border border-gold/35 bg-gold/10 text-emerald-deep">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4.5 w-4.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </div>

                <h3
                  className={`text-base font-bold text-emerald-deep sm:text-lg ${
                    isUrdu ? "leading-[1.7]" : "font-display"
                  }`}
                >
                  {isUrdu ? "مکمل دستاویز کے لیے LMS پورٹل" : "LMS Portal Access"}
                </h3>

                <p
                  className={`mt-1.5 text-xs text-emerald-deep/85 sm:text-sm ${
                    isUrdu ? "leading-[1.9]" : "leading-relaxed"
                  }`}
                >
                  {isUrdu
                    ? "مکمل دستاویز دیکھنے کے لیے براہِ کرم LMS پورٹل وزٹ کریں۔ اگر آپ کے پاس LMS پورٹل تک رسائی نہیں ہے تو براہِ کرم ہم سے رابطہ کریں۔"
                    : "To view the full document, kindly visit the LMS Portal. If you don't have access to the LMS Portal, kindly contact us."}
                </p>

                <div className="mt-3.5">
                  <a
                    href={LMS_PORTAL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-emerald px-5 py-2 text-xs font-semibold text-cream shadow-md shadow-emerald/20 transition hover:bg-emerald-light sm:text-sm"
                  >
                    <span>{isUrdu ? "LMS پورٹل کھولیں" : "Visit LMS Portal"}</span>
                    <ArrowExternalIcon className="h-3 w-3" />
                  </a>
                </div>

                <div
                  className={`mt-3.5 rounded-xl border border-emerald/15 bg-cream/80 p-3 text-[11px] text-emerald-deep sm:text-xs ${
                    isUrdu ? "text-right" : "text-left"
                  }`}
                >
                  <p className="font-bold text-emerald-deep">
                    {isUrdu ? "رابطہ کی معلومات:" : "Contact Information:"}
                  </p>
                  <div className="mt-1.5 space-y-1">
                    <div>
                      <span className="font-semibold">{t.footer.contact.whatsapp}: </span>
                      <a
                        href={ASH_SHAJRAH_WHATSAPP_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        dir="ltr"
                        className="inline-block font-medium text-emerald hover:text-gold hover:underline [unicode-bidi:isolate]"
                      >
                        {t.footer.contact.whatsappValue}
                      </a>
                      <span className="mx-1 text-emerald-deep/40">/</span>
                      <span dir="ltr" className="inline-block font-medium [unicode-bidi:isolate]">
                        {t.footer.contact.whatsappValueSecondary}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold">{t.footer.contact.email}: </span>
                      <a
                        href={`mailto:${t.footer.contact.emailValue}`}
                        dir="ltr"
                        className="inline-block font-medium text-emerald hover:text-gold hover:underline [unicode-bidi:isolate]"
                      >
                        {t.footer.contact.emailValue}
                      </a>
                    </div>
                    <div>
                      <span className="font-semibold">{t.footer.contact.office}: </span>
                      <span className="text-emerald-deep/85">{t.footer.contact.officeValue}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
