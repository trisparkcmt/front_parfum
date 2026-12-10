import { ReelsSkeleton } from './ReelsSkeleton';

export default function ReelsLoading() {
  return (
    <div className="min-h-screen flex flex-col pt-24 pb-12 px-4 max-w-7xl mx-auto w-full">
      <div className="mb-10 text-center">
        <div className="h-10 md:h-12 w-56 mx-auto mb-4 rounded-lg bg-foreground/10 animate-pulse" />
        <div className="h-5 w-full max-w-xl mx-auto rounded bg-foreground/10 animate-pulse mb-2" />
        <div className="h-5 w-3/4 max-w-md mx-auto rounded bg-foreground/10 animate-pulse" />
      </div>
      <div className="flex-grow w-full">
        <ReelsSkeleton />
      </div>
    </div>
  );
}
