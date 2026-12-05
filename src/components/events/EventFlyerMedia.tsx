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
 * Renders either an image or an inline HTML5 video player for an event flyer URL,
 * auto-playing active videos (muted for browser compatibility) and notifying sliders.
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
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onVideoPlayRef = useRef(onVideoPlay);
  const onVideoPauseRef = useRef(onVideoPause);

  useEffect(() => {
    onVideoPlayRef.current = onVideoPlay;
    onVideoPauseRef.current = onVideoPause;
  }, [onVideoPlay, onVideoPause]);

  const trimmedSrc = src?.trim() || "";
  const isVideo = Boolean(trimmedSrc) && isVideoFileUrl(trimmedSrc) && failedSrc !== trimmedSrc;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isVideo) return;

    if (autoPlay && isActive) {
      if (!video.paused && !video.ended) {
        onVideoPlayRef.current?.();
      } else {
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {
            // Browser prevented autoplay without prior interaction
          });
        }
      }
    } else if (!isActive) {
      if (!video.paused) {
        video.pause();
      }
      onVideoPauseRef.current?.();
    }
  }, [autoPlay, isActive, isVideo, trimmedSrc]);

  if (!trimmedSrc || failedSrc === trimmedSrc) {
    return <>{fallback}</>;
  }

  if (isVideo) {
    return (
      <video
        ref={videoRef}
        src={getVideoPreviewUrl(trimmedSrc)}
        controls
        muted
        playsInline
        autoPlay={autoPlay && isActive}
        preload={isActive ? "auto" : "metadata"}
        aria-label={alt}
        className={videoClassName}
        onPlay={() => onVideoPlayRef.current?.()}
        onPause={() => onVideoPauseRef.current?.()}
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
