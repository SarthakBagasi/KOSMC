export function VideoCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-[#14171C]">
      <div className="skeleton aspect-video w-full" />
      <div className="space-y-3 p-4">
        <div className="skeleton h-4 w-3/4 rounded-md" />
        <div className="skeleton h-3 w-full rounded-md" />
        <div className="skeleton h-3 w-2/3 rounded-md" />
        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-2">
            <div className="skeleton h-5 w-5 rounded-full" />
            <div className="skeleton h-3 w-20 rounded-md" />
          </div>
          <div className="skeleton h-3 w-10 rounded-md" />
        </div>
      </div>
    </div>
  );
}
