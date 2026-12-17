import { Loader2, Play } from 'lucide-react';

interface ReelsSkeletonProps {
  label?: string;
}

export function ReelsSkeleton({ label = 'Chargement des Reels…' }: ReelsSkeletonProps) {
  return (
    <div className="w-full" role="status" aria-live="polite" aria-label={label}>
      {/* Subtle loading indicator */}
      <div className="flex items-center justify-center gap-2.5 mb-6 text-xs uppercase tracking-[0.2em] text-foreground/50">
        <Loader2 className="w-4 h-4 animate-spin text-gold" />
        <span>{label}</span>
      </div>

      {/* Match the feed: full-width vertical cards on phones, three columns on desktop. */}
      <div className="mx-auto grid w-full max-w-4xl grid-cols-1 gap-4 sm:grid-cols-2 md:gap-5 lg:grid-cols-3">
        {Array.from({ length: 8 }).map((_, index) => (
          <div
            key={index}
            className="relative aspect-[9/16] w-full rounded-2xl overflow-hidden bg-foreground/[0.06] border border-foreground/[0.08]"
          >
            {/* Shimmer sweep */}
            <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.8s_infinite] bg-gradient-to-r from-transparent via-foreground/[0.07] to-transparent" />

            {/* Centered play button placeholder */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-12 h-12 rounded-full border border-gold/25 bg-gold/10 flex items-center justify-center animate-pulse">
                <Play className="w-5 h-5 text-gold/60 fill-gold/30 translate-x-0.5" />
              </div>
            </div>

            {/* Bottom author & caption placeholders */}
            <div className="absolute inset-x-0 bottom-0 p-4 space-y-2 bg-gradient-to-t from-background/80 via-background/30 to-transparent">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-foreground/15 animate-pulse shrink-0" />
                <div className="h-3 w-20 rounded bg-foreground/15 animate-pulse" />
              </div>
              <div className="h-2.5 w-4/5 rounded bg-foreground/10 animate-pulse" />
              <div className="h-2.5 w-3/5 rounded bg-foreground/10 animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
