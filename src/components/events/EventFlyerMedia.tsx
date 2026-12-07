"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { getVideoPreviewUrl, isVideoFileUrl } from "@/lib/public-events";

type EventFlyerMediaProps = {
  src?: string | null;
  alt: string;
  imageClassName?: string;
  videoClassName?: string;
  draggable?: boolean;
  autoPlay?: boolean;
  isActive?: boolean;
  onVideoPlay?: () => void;
  onVideoPause?: () => void;
  fallback: ReactNode;
};

/**
 * Renders either an image or an inline HTML5 video player for an event flyer URL.
 * Auto-plays active videos with unmuted audio only when visible in the viewport,
 * pausing automatically when scrolled out of view or slid away.
 */
export function EventFlyerMedia({
  src,
  alt,
  imageClassName = "h-full w-full object-cover",
  videoClassName = "h-full w-full bg-[#fff8ea] object-contain",
  draggable,
  autoPlay = true,
  isActive = true,
  onVideoPlay,
  onVideoPause,
  fallback,
}: EventFlyerMediaProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [waitingForGesture, setWaitingForGesture] = useState(false);
  const [isInView, setIsInView] = useState(
    () => typeof IntersectionObserver === "undefined"
  );
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onVideoPlayRef = useRef(onVideoPlay);
  const onVideoPauseRef = useRef(onVideoPause);
  const isProgrammaticPauseRef = useRef(false);
  const userPausedRef = useRef(false);

  useEffect(() => {
    onVideoPlayRef.current = onVideoPlay;
    onVideoPauseRef.current = onVideoPause;
  }, [onVideoPlay, onVideoPause]);

  const trimmedSrc = src?.trim() || "";
  const isVideo = Boolean(trimmedSrc) && isVideoFileUrl(trimmedSrc) && failedSrc !== trimmedSrc;
  const shouldPlay = autoPlay && isActive && isInView;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isVideo || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsInView(entry.isIntersecting && entry.intersectionRatio >= 0.3);
      },
      { threshold: [0, 0.3, 0.6] }
    );

    observer.observe(video);
    return () => observer.disconnect();
  }, [isVideo, trimmedSrc]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isVideo) return;

    let cancelled = false;

    const startUnmutedPlayback = async () => {
      video.muted = false;
      try {
        await video.play();
        if (!cancelled) {
          setWaitingForGesture(false);
        }
      } catch {
        // Browser policy blocked autoplay before user interaction; keep sound unmuted and wait for gesture
        if (!cancelled) {
          setWaitingForGesture(true);
        }
      }
    };

    if (shouldPlay) {
      userPausedRef.current = false;
      video.muted = false;
      if (!video.paused && !video.ended) {
        onVideoPlayRef.current?.();
      } else {
        void startUnmutedPlayback();
      }
    } else {
      if (!video.paused) {
        isProgrammaticPauseRef.current = true;
        video.pause();
        isProgrammaticPauseRef.current = false;
      }
      onVideoPauseRef.current?.();
    }

    return () => {
      cancelled = true;
    };
  }, [shouldPlay, isVideo, trimmedSrc]);

  useEffect(() => {
    if (!waitingForGesture || !shouldPlay || !isVideo) return;

    const unlockAndPlay = (event: Event) => {
      const video = videoRef.current;
      if (!video || userPausedRef.current) return;
      if (event.target instanceof Node && video.contains(event.target)) return;
      video.muted = false;
      if (video.paused) {
        void video
          .play()
          .then(() => setWaitingForGesture(false))
          .catch(() => {});
      } else {
        setWaitingForGesture(false);
      }
    };

    window.addEventListener("pointerdown", unlockAndPlay, { capture: true });
    window.addEventListener("keydown", unlockAndPlay, { capture: true });
    window.addEventListener("touchstart", unlockAndPlay, { capture: true });

    return () => {
      window.removeEventListener("pointerdown", unlockAndPlay, { capture: true });
      window.removeEventListener("keydown", unlockAndPlay, { capture: true });
      window.removeEventListener("touchstart", unlockAndPlay, { capture: true });
    };
  }, [waitingForGesture, shouldPlay, isVideo]);

  if (!trimmedSrc || failedSrc === trimmedSrc) {
    return <>{fallback}</>;
  }

  if (isVideo) {
    return (
      <video
        ref={videoRef}
        src={getVideoPreviewUrl(trimmedSrc)}
        controls
        playsInline
        preload={shouldPlay ? "auto" : "metadata"}
        aria-label={alt}
        className={videoClassName}
        onPlay={() => {
          userPausedRef.current = false;
          setWaitingForGesture(false);
          onVideoPlayRef.current?.();
        }}
        onPause={() => {
          if (!isProgrammaticPauseRef.current && shouldPlay) {
            userPausedRef.current = true;
          }
          onVideoPauseRef.current?.();
        }}
        onEnded={() => onVideoPauseRef.current?.()}
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => event.stopPropagation()}
        onTouchStart={(event) => event.stopPropagation()}
        onError={() => {
          onVideoPauseRef.current?.();
          setFailedSrc(trimmedSrc);
        }}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={trimmedSrc}
      alt={alt}
      draggable={draggable}
      className={imageClassName}
      onError={() => setFailedSrc(trimmedSrc)}
    />
  );
}
