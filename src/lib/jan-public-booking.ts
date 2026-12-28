import { JAN_LAUNCH_CAMPAIGN } from "@/lib/jan-launch";

export const JAN_PUBLIC_PATH = "/reserve/jan";

export function normalizeBookingName(value: string): string | null {
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > 80) return null;
  return name;
}

export function normalizeBookingEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  if (email.length > 200) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export function isMissingRelation(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const message = (error.message || "").toLowerCase();
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    message.includes("does not exist") ||
    message.includes("schema cache")
  );
}

export function uniqueBookingMessage(error: { code?: string; message?: string } | null): string | null {
  if (!error) return null;
  const message = error.message || "";
  const duplicate =
    error.code === "23505" || message.toLowerCase().includes("duplicate");
  if (!duplicate) return null;
  if (message.includes("one_email")) {
    return "このメールアドレスでは、すでに1枠予約が入っています。";
  }
  return "この日はすでに埋まりました。別の日を選んでください。";
}

export function publicBookingInstructorId(bookingId: string): string {
  return `jan-public:${bookingId}`;
}

export const JAN_PUBLIC_CAMPAIGN = JAN_LAUNCH_CAMPAIGN;
