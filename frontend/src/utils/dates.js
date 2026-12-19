export function todayISO() {
  return new Date().toLocaleDateString("en-CA"); // prints YYYY-MM-DD in local time
}

export function tomorrowISO() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toLocaleDateString("en-CA");
}

export function formatDay(iso) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

export function daysUntil(iso) {
  const today = new Date(`${todayISO()}T00:00:00`);
  return Math.round((new Date(`${iso}T00:00:00`) - today) / 86400000);
}

export function formatMinutes(total) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (!hours) return `${minutes} min`;
  return minutes ? `${hours} h ${minutes} min` : `${hours} h`;
}

export function examLabel(iso) {
  if (!iso) return "No exam date set";
  const days = daysUntil(iso);
  if (days < 0) return "Exam date has passed";
  if (days === 0) return "Exam is today";
  return days === 1 ? "Exam is tomorrow" : `${days} days to the exam`;
}