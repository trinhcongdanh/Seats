import { Badge, type Tone } from "./ui";

export function availability(seatsLeft: number, capacity: number): { label: string; tone: Tone } {
  if (seatsLeft <= 0) return { label: "Full · waitlist open", tone: "amber" };
  if (seatsLeft <= Math.max(1, Math.ceil(capacity * 0.2))) return { label: `Only ${seatsLeft} left`, tone: "sky" };
  return { label: "Seats available", tone: "green" };
}

export function AvailabilityBadge({ seatsLeft, capacity }: { seatsLeft: number; capacity: number }) {
  const { label, tone } = availability(seatsLeft, capacity);
  const dot = { green: "bg-emerald-500", sky: "bg-sky-500", amber: "bg-amber-500" }[tone as "green" | "sky" | "amber"];
  return (
    <Badge tone={tone}>
      <span aria-hidden className={`size-1.5 rounded-full ${dot}`} />
      {label}
    </Badge>
  );
}

export function CapacityBar({ seatsLeft, capacity, compact = false }: { seatsLeft: number; capacity: number; compact?: boolean }) {
  const taken = capacity - seatsLeft;
  const pct = Math.min(100, Math.round((taken / capacity) * 100));
  return (
    <div>
      <div className={`flex items-baseline justify-between ${compact ? "text-xs" : "text-sm"}`}>
        <span className="font-medium text-slate-700">
          {seatsLeft > 0 ? `${seatsLeft} ${seatsLeft === 1 ? "seat" : "seats"} left` : "No seats left"}
        </span>
        <span className="text-slate-500">
          <span className="tabular-nums">{taken}</span> of <span className="tabular-nums">{capacity}</span> taken
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Seats taken"
        aria-valuemin={0}
        aria-valuemax={capacity}
        aria-valuenow={taken}
        className={`mt-2 overflow-hidden rounded-full bg-slate-100 ${compact ? "h-1.5" : "h-2"}`}
      >
        <div className={`h-full rounded-full ${seatsLeft > 0 ? "bg-indigo-500" : "bg-amber-400"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
