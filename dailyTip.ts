import type { DailySafetyTipItem } from "../types/awareness";

export function getKolkataDateKey(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(date);
}

export function getDailySafetyTip(
  tips: DailySafetyTipItem[],
  date: Date = new Date()
): { tip: DailySafetyTipItem; dateKey: string; index: number } {
  const dateKey = getKolkataDateKey(date);
  if (tips.length === 0) {
    return {
      tip: {
        id: "tip-fallback",
        context: "General Safety",
        text: "Never share your OTP or UPI PIN with anyone.",
      },
      dateKey,
      index: 0,
    };
  }

  // Deterministic day number from YYYY-MM-DD in Asia/Kolkata
  const [yearStr, monthStr, dayStr] = dateKey.split("-");
  const utcDayNumber = Math.floor(
    Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr)) / 86_400_000
  );
  const index = Math.abs(utcDayNumber) % tips.length;

  return {
    tip: tips[index],
    dateKey,
    index,
  };
}
