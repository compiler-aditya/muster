import { BRAND } from "@/lib/brand";

/** The mark: a small megaphone, calling the group together. */
export function LogoMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M3 10.2v3.6c0 .7.5 1.2 1.2 1.2H7l8.6 4.3c.8.4 1.7-.2 1.7-1.1V5.8c0-.9-.9-1.5-1.7-1.1L7 9H4.2C3.500 9 3 9.5 3 10.200Z"
        className="fill-cobalt stroke-ink"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M7 15.200 8.200 20h2.6l-.9-4" className="fill-highlight stroke-ink" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M20 9.500c.9.700.9 4.300 0 5" className="stroke-ink" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** `compact` drops the name on phones, where the bar needs the room for the group. */
export function Logo({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <LogoMark className={compact ? "h-6 w-6 sm:h-5 sm:w-5" : undefined} />
      <span className={`font-display text-xl font-extrabold tracking-tight ${compact ? "hidden sm:inline" : ""}`}>
        {BRAND.wordmark}
      </span>
    </span>
  );
}
