export type SignupStatus = "confirmed" | "waitlisted";

export interface EventSummary {
  id: number;
  title: string;
  startsAt: string;
  capacity: number;
  seatsLeft: number;
}

export interface EventSnapshot extends EventSummary {
  confirmedCount: number;
  confirmed: { id: number; name: string }[];
  waitlist: { id: number; name: string; position: number }[];
}

export interface SignupResult {
  signupId: number;
  status: SignupStatus;
  position: number | null;
  cancellationCode: string;
}

export interface CancelResult {
  cancelled: true;
  alreadyCancelled: boolean;
  promoted: boolean;
}
