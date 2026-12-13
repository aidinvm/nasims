/**
 * Generates a universal .ics calendar file for Apple Calendar, Google Calendar, and Outlook
 * reminding the customer 5 minutes before Nasim's Thursday 12:00 PM MST Weekly Drop.
 */
export function downloadDropCalendarReminder(dropOpensAtIso: string, dropTitle: string) {
  const start = new Date(dropOpensAtIso);
  // If configured date is already in the past, target the next upcoming Thursday 12:00 PM MST (19:00 UTC)
  const targetStart =
    Number.isNaN(start.getTime()) || start.getTime() < Date.now()
      ? getNextThursdayNoonMst()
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
    `SUMMARY:Nasim's Calgary Weekly Drop Opens! (${dropTitle})`,
    "DESCRIPTION:24-hour ordering window opens now at https://nasims.ca — high-protein 2-person Saturday boxes sell out fast!",
    "URL:https://nasims.ca",
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Nasim's VIP Early Access opens now at https://nasims.ca!",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "nasims-thursday-drop-reminder.ics";
  a.click();
  URL.revokeObjectURL(url);
}

export function getNextThursdayNoonMst(): Date {
  const now = new Date();
  // Thursday = 4, 12:00 PM MST = 19:00 UTC
  const candidate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 19, 0, 0)
  );
  const day = candidate.getUTCDay();
  let daysUntilThu = (4 - day + 7) % 7;
  if (daysUntilThu === 0 && candidate.getTime() <= now.getTime()) {
    daysUntilThu = 7;
  }
  candidate.setUTCDate(candidate.getUTCDate() + daysUntilThu);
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
