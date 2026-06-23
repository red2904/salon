import { cn } from "@/lib/utils";

const Shimmer = ({ className, style }: { className?: string; style?: React.CSSProperties }) => (
  <div className={cn("animate-pulse rounded-xl bg-muted", className)} style={style} />
);

export const CardSkeleton = ({ count = 4 }: { count?: number }) => (
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="p-3 sm:p-5 rounded-xl border border-border/50 bg-card space-y-3">
        <Shimmer className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl" />
        <Shimmer className="h-6 w-20" />
        <Shimmer className="h-3 w-16" />
      </div>
    ))}
  </div>
);

export const ListSkeleton = ({ rows = 5 }: { rows?: number }) => (
  <div className="space-y-3">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex items-center gap-3 p-4 rounded-xl border border-border/50 bg-card">
        <Shimmer className="h-10 w-10 rounded-full shrink-0" />
        <div className="flex-1 space-y-2">
          <Shimmer className="h-4 w-32" />
          <Shimmer className="h-3 w-24" />
        </div>
        <Shimmer className="h-4 w-16" />
      </div>
    ))}
  </div>
);

export const TableSkeleton = ({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) => (
  <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
    <div className="flex gap-4 p-4 border-b border-border/30">
      {Array.from({ length: cols }).map((_, i) => (
        <Shimmer key={i} className="h-3 flex-1" />
      ))}
    </div>
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex items-center gap-4 p-4 border-b border-border/20 last:border-0">
        <Shimmer className="h-8 w-8 rounded-full shrink-0" />
        {Array.from({ length: cols - 1 }).map((_, j) => (
          <Shimmer key={j} className="h-4 flex-1" />
        ))}
      </div>
    ))}
  </div>
);

export const ChartSkeleton = ({ height = "h-[200px] sm:h-[300px]" }: { height?: string }) => (
  <div className="p-4 sm:p-6 rounded-xl border border-border/50 bg-card space-y-4">
    <div className="space-y-2">
      <Shimmer className="h-4 w-40" />
      <Shimmer className="h-3 w-24" />
    </div>
    <div className={cn("flex items-end gap-2", height)}>
      {Array.from({ length: 7 }).map((_, i) => (
        <Shimmer
          key={i}
          className="flex-1 rounded-t-md"
          style={{ height: `${30 + Math.random() * 60}%` }}
        />
      ))}
    </div>
  </div>
);

export const MasterCardSkeleton = ({ count = 4 }: { count?: number }) => (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:gap-6">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="rounded-xl border border-border/50 bg-card overflow-hidden">
        <Shimmer className="h-20 sm:h-24 rounded-none" />
        <div className="p-4 sm:p-5 space-y-3 flex flex-col items-center">
          <Shimmer className="h-4 w-28" />
          <Shimmer className="h-3 w-20" />
          <div className="flex gap-2 w-full">
            <Shimmer className="h-8 flex-1" />
            <Shimmer className="h-8 w-8" />
            <Shimmer className="h-8 w-8" />
          </div>
        </div>
      </div>
    ))}
  </div>
);

export const ServiceCardSkeleton = ({ count = 6 }: { count?: number }) => (
  <div className="space-y-6">
    <Shimmer className="h-3 w-32" />
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-4 sm:p-5 rounded-xl border border-border/50 bg-card space-y-3">
          <div className="flex justify-between">
            <div className="space-y-2 flex-1">
              <Shimmer className="h-4 w-28" />
              <Shimmer className="h-3 w-20" />
            </div>
            <div className="flex gap-1">
              <Shimmer className="h-7 w-7 rounded-md" />
              <Shimmer className="h-7 w-7 rounded-md" />
            </div>
          </div>
          <Shimmer className="h-6 w-20" />
        </div>
      ))}
    </div>
  </div>
);

export default Shimmer;
