/**
 * Generates a universal .ics calendar file for Apple Calendar, Google Calendar, and Outlook
 * reminding the customer 1 hour early (VIP Access) before Nasim's 48-hour Weekly Drop opens.
 */
export function downloadDropCalendarReminder(dropOpensAtIso: string, dropTitle: string) {
  const start = new Date(dropOpensAtIso);
  const targetStart =
    Number.isNaN(start.getTime()) || start.getTime() < Date.now()
      ? getNextWednesdayNoonMst()
      : start;

  const end = new Date(targetStart.getTime() + 30 * 60 * 1000);
  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Nasims Calgary//Weekly Drop Reminder//EN",
    "BEGIN:VEVENT",
    `UID:nasims-drop-${targetStart.getTime()}@nasims.ca`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(targetStart)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:Nasim's Calgary 48-Hr Weekly Drop Opens! (${dropTitle})`,
    "DESCRIPTION:48-hour ordering window opens at https://nasims.ca (VIP members get 1-hour early access at 11:00 AM MST) — shareable high-protein Saturday boxes!",
    "URL:https://nasims.ca",
    "BEGIN:VALARM",
    "TRIGGER:-PT60M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Nasim's VIP 1-Hour Early Access opens NOW at https://nasims.ca!",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "nasims-weekly-drop-reminder.ics";
  a.click();
  URL.revokeObjectURL(url);
}

export function getNextWednesdayNoonMst(): Date {
  const now = new Date();
  // Wednesday = 3, 12:00 PM MST = 19:00 UTC (48 hours prior to Friday 12:00 PM MST close)
  const candidate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 19, 0, 0)
  );
  const day = candidate.getUTCDay();
  let daysUntilWed = (3 - day + 7) % 7;
  if (daysUntilWed === 0 && candidate.getTime() <= now.getTime()) {
    daysUntilWed = 7;
  }
  candidate.setUTCDate(candidate.getUTCDate() + daysUntilWed);
  return candidate;
}

export function getNextFridayNoonMst(): Date {
  const now = new Date();
  const candidate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 19, 0, 0)
  );
  const day = candidate.getUTCDay();
  let daysUntilFri = (5 - day + 7) % 7;
  if (daysUntilFri === 0 && candidate.getTime() <= now.getTime()) {
    daysUntilFri = 7;
  }
  candidate.setUTCDate(candidate.getUTCDate() + daysUntilFri);
  return candidate;
}
