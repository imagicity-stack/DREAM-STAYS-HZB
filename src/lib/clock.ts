/** "13:00" becomes "1 pm". */
export function formatClock(time: string): string {
  const [h, m] = time.split(":").map(Number);
  if (h === undefined || Number.isNaN(h)) return time;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}
