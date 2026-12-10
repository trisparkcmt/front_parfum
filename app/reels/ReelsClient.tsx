'use client';

import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import { useTranslation } from 'react-i18next';
import { RefreshCw } from 'lucide-react';
import { ReelsSkeleton } from './ReelsSkeleton';

const ELFSIGHT_WIDGET_CLASS = 'elfsight-app-a0e592ca-ab39-497f-b9de-40b8b75fd819';
const MIN_READY_HEIGHT_PX = 180;
const MEDIA_GRACE_MS = 2000;
const FALLBACK_TIMEOUT_MS = 15000;

export default function ReelsClient() {
  const { i18n } = useTranslation();
  const [mounted, setMounted] = useState(false);
  const [isReelsReady, setIsReelsReady] = useState(false);
  const [hasError, setHasError] = useState(false);

  const widgetRef = useRef<HTMLDivElement>(null);
  const readyRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isEn = mounted && i18n.language === 'en';

  useEffect(() => {
    const container = widgetRef.current;
    if (!container || readyRef.current) return;

    let graceTimer: ReturnType<typeof setTimeout> | null = null;
    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    const cleanups: Array<() => void> = [];

    const markReady = () => {
      if (readyRef.current) return;
      readyRef.current = true;
      if (graceTimer) clearTimeout(graceTimer);
      if (settleTimer) clearTimeout(settleTimer);
      setIsReelsReady(true);
    };

    const getSearchRoots = (el: HTMLElement): Array<HTMLElement | ShadowRoot> => {
      const roots: Array<HTMLElement | ShadowRoot> = [el];
      if (el.shadowRoot) roots.push(el.shadowRoot);
      return roots;
    };

    const queryAll = <T extends Element>(el: HTMLElement, selector: string): T[] => {
      const results: T[] = [];
      for (const root of getSearchRoots(el)) {
        results.push(...Array.from(root.querySelectorAll<T>(selector)));
      }
      return results;
    };

    const checkWidgetReady = () => {
      if (readyRef.current) return;

      const height = Math.max(container.offsetHeight, container.scrollHeight);
      const hasDom = container.childElementCount > 0 || Boolean(container.shadowRoot);
      if (!hasDom || height < MIN_READY_HEIGHT_PX) return;

      // 1. Check images (reel thumbnails / avatars)
      const images = queryAll<HTMLImageElement>(container, 'img');
      if (images.length > 0) {
        const sample = images.slice(0, 4);
        const allSampleLoaded = sample.every((img) => img.complete && img.naturalWidth > 0);
        if (allSampleLoaded) {
          markReady();
          return;
        }

        // Wait for initial thumbnails, with a grace timeout so one slow image doesn't block forever
        sample.forEach((img) => {
          if (!img.complete) {
            const onDone = () => checkWidgetReady();
            img.addEventListener('load', onDone, { once: true });
            img.addEventListener('error', onDone, { once: true });
            cleanups.push(() => {
              img.removeEventListener('load', onDone);
              img.removeEventListener('error', onDone);
            });
          }
        });

        if (!graceTimer) {
          graceTimer = setTimeout(markReady, MEDIA_GRACE_MS);
        }
        return;
      }

      // 2. Check iframes if Elfsight renders inside one
      const iframes = queryAll<HTMLIFrameElement>(container, 'iframe');
      if (iframes.length > 0) {
        const iframe = iframes[0];
        const onIframeLoad = () => markReady();
        iframe.addEventListener('load', onIframeLoad, { once: true });
        cleanups.push(() => iframe.removeEventListener('load', onIframeLoad));
        if (!graceTimer) {
          graceTimer = setTimeout(markReady, MEDIA_GRACE_MS);
        }
        return;
      }

      // 3. Fallback: DOM rendered with substantial height and no active internal loader
      const hasInternalLoader =
        queryAll(container, '[class*="loader"], [class*="spinner"], [class*="loading"]').length > 0;

      if (!hasInternalLoader && height > 220 && !settleTimer) {
        settleTimer = setTimeout(markReady, 400);
      }
    };

    const mutationObserver = new MutationObserver(() => {
      checkWidgetReady();
    });
    mutationObserver.observe(container, {
      childList: true,
      subtree: true,
      attributes: true,
    });

    const resizeObserver = new ResizeObserver(() => {
      checkWidgetReady();
    });
    resizeObserver.observe(container);

    // Run once immediately in case the widget already initialized from cached script
    checkWidgetReady();

    // Safety timeout so the user is never stuck on the loading state indefinitely
    const fallbackTimer = setTimeout(() => {
      if (readyRef.current) return;
      const height = Math.max(container.offsetHeight, container.scrollHeight);
      if (container.childElementCount > 0 && height > 100) {
        markReady();
      } else {
        setHasError(true);
      }
    }, FALLBACK_TIMEOUT_MS);

    return () => {
      mutationObserver.disconnect();
      resizeObserver.disconnect();
      clearTimeout(fallbackTimer);
      if (graceTimer) clearTimeout(graceTimer);
      if (settleTimer) clearTimeout(settleTimer);
      cleanups.forEach((fn) => fn());
    };
  }, []);

  return (
    <div className="relative flex-grow w-full rounded-2xl overflow-hidden bg-background">
      {/* Loading state kept visible until Elfsight reels are fully loaded */}
      {!isReelsReady && !hasError && (
        <ReelsSkeleton label={isEn ? 'Loading Reels…' : 'Chargement des Reels…'} />
      )}

      {/* Fallback state if script fails or times out */}
      {hasError && !isReelsReady && (
        <div className="flex flex-col items-center justify-center py-20 px-4 text-center border border-foreground/10 rounded-2xl bg-foreground/[0.02]">
          <p className="text-foreground/70 mb-4 max-w-md">
            {isEn
              ? 'Unable to load the Reels feed right now. Please check your connection and try again.'
              : 'Impossible de charger les Reels pour le moment. Veuillez vérifier votre connexion et réessayer.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gold text-black text-xs font-semibold uppercase tracking-wider hover:bg-gold/90 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {isEn ? 'Retry' : 'Réessayer'}
          </button>
        </div>
      )}

      {/* Elfsight TikTok Feed | Untitled TikTok Feed */}
      <div
        ref={widgetRef}
        data-elfsight-app-lazy
        className={`${ELFSIGHT_WIDGET_CLASS} ${
          isReelsReady
            ? 'relative opacity-100 pointer-events-auto transition-opacity duration-500'
            : 'absolute inset-x-0 top-0 min-h-[200px] opacity-0 pointer-events-none'
        }`}
      />

      {/* Load the Elfsight platform script */}
      <Script
        src="https://elfsightcdn.com/platform.js"
        strategy="afterInteractive"
        async
        onError={() => {
          if (!readyRef.current) setHasError(true);
        }}
      />
    </div>
  );
}
