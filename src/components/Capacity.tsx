import { Badge, type Tone } from "./ui";

export function availability(seatsLeft: number, capacity: number): { label: string; tone: Tone } {
  if (seatsLeft <= 0) return { label: "Full · waitlist open", tone: "rose" };
  if (seatsLeft <= Math.max(1, Math.ceil(capacity * 0.2))) return { label: "Few seats left", tone: "amber" };
  return { label: "Available", tone: "green" };
}

export function AvailabilityBadge({ seatsLeft, capacity }: { seatsLeft: number; capacity: number }) {
  const { label, tone } = availability(seatsLeft, capacity);
  return <Badge tone={tone}>{label}</Badge>;
}

export function CapacityBar({ seatsLeft, capacity }: { seatsLeft: number; capacity: number }) {
  const taken = capacity - seatsLeft;
  const pct = Math.min(100, Math.round((taken / capacity) * 100));
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-slate-900">
          {seatsLeft > 0 ? `${seatsLeft} ${seatsLeft === 1 ? "seat" : "seats"} left` : "No seats left"}
        </span>
        <span className="text-slate-500">
          {taken} / {capacity} taken
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Seats taken"
        aria-valuemin={0}
        aria-valuemax={capacity}
        aria-valuenow={taken}
        className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
      >
        <div className={`h-full rounded-full ${seatsLeft > 0 ? "bg-indigo-600" : "bg-rose-500"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
