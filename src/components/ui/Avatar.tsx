import type { Member } from "@/lib/types";

const SIZES = {
  xs: "h-4 w-4 text-[8px]",
  sm: "h-5 w-5 text-[9px]",
  md: "h-6 w-6 text-[10px]",
  lg: "h-8 w-8 text-xs",
} as const;

type Size = keyof typeof SIZES;

export function Avatar({ member, size = "sm" }: { member: Member; size?: Size }) {
  return (
    <span
      title={member.name}
      aria-label={member.name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border-[1.5px] border-ink font-bold text-white ${SIZES[size]}`}
      style={{ backgroundColor: member.color }}
    >
      {member.short[0]?.toUpperCase()}
    </span>
  );
}

export function AvatarStack({
  members,
  size = "sm",
  max = 5,
}: {
  members: Member[];
  size?: Size;
  max?: number;
}) {
  if (members.length === 0) return null;
  const shown = members.slice(0, max);
  const extra = members.length - shown.length;
  return (
    <span className="inline-flex items-center">
      {shown.map((m, i) => (
        <span key={m.id} className={i === 0 ? "" : "-ml-1.5"}>
          <Avatar member={m} size={size} />
        </span>
      ))}
      {extra > 0 && (
        <span
          className={`-ml-1.5 inline-flex shrink-0 items-center justify-center rounded-full border-[1.5px] border-ink bg-white font-bold text-ink ${SIZES[size]}`}
        >
          +{extra}
        </span>
      )}
    </span>
  );
}
