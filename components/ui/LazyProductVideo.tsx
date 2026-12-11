'use client';

import { useEffect, useRef, useState } from 'react';

interface LazyProductVideoProps {
  src: string;
  poster?: string;
  alt: string;
  className?: string;
}

export function LazyProductVideo({ src, poster, alt, className }: LazyProductVideoProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const [hasEnteredViewport, setHasEnteredViewport] = useState(false);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const Observer = window.IntersectionObserver;
    if (typeof Observer !== 'function') {
      const frameId = window.requestAnimationFrame(() => {
        setIsNearViewport(true);
        setHasEnteredViewport(true);
      });
      return () => window.cancelAnimationFrame(frameId);
    }

    const observer = new Observer(
      ([entry]) => {
        setIsNearViewport(entry.isIntersecting);
        if (entry.isIntersecting) setHasEnteredViewport(true);
      },
      { rootMargin: '120px' }
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !hasEnteredViewport) return;

    if (isNearViewport) {
      void video.play().catch((error: unknown) => {
        console.warn('[LazyProductVideo] Playback failed:', error);
      });
    } else {
      video.pause();
    }
  }, [hasEnteredViewport, isNearViewport]);

  return (
    <div ref={containerRef} className="absolute inset-0">
      <video
        ref={videoRef}
        src={hasEnteredViewport ? src : undefined}
        poster={poster}
        aria-label={alt}
        muted
        loop
        playsInline
        autoPlay
        preload={hasEnteredViewport ? 'auto' : 'none'}
        className={className}
      />
    </div>
  );
}
