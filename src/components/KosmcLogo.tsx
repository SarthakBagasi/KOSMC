import { cn } from "@/lib/utils";

interface KosmcLogoProps {
  compact?: boolean;
  className?: string;
}

/**
 * Minimal typographic KOSMC | STREAM wordmark.
 */
export function KosmcLogo({ compact = false, className }: KosmcLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2 leading-none", className)}>
      <span
        className={cn(
          "font-extrabold tracking-[0.22em] text-white",
          compact ? "text-[11px]" : "text-[15px]"
        )}
      >
        KOSMC
      </span>
      {!compact && (
        <>
          <span className="h-3.5 w-px bg-white/25" aria-hidden="true" />
          <span className="text-[11px] font-medium uppercase tracking-[0.26em] text-slate-400">
            Stream
          </span>
        </>
      )}
    </span>
  );
}
