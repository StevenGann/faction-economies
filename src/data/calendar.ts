// Month names and day counts follow Skyrim's calendar. The seasons follow
// the Tamrielic calendar, where Last Seed is the first month of autumn.
// https://en.uesp.net/wiki/Skyrim:Calendar
// https://en.uesp.net/wiki/Lore:Calendar
export const weekdays = ["Sundas", "Morndas", "Tirdas", "Middas", "Turdas", "Fredas", "Loredas"];
export const months = [
  { name: "Morning Star", days: 31, season: "Winter" },
  { name: "Sun's Dawn", days: 28, season: "Spring" },
  { name: "First Seed", days: 31, season: "Spring" },
  { name: "Rain's Hand", days: 30, season: "Spring" },
  { name: "Second Seed", days: 31, season: "Summer" },
  { name: "Midyear", days: 30, season: "Summer" },
  { name: "Sun's Height", days: 31, season: "Summer" },
  { name: "Last Seed", days: 31, season: "Autumn" },
  { name: "Heartfire", days: 30, season: "Autumn" },
  { name: "Frostfall", days: 31, season: "Autumn" },
  { name: "Sun's Dusk", days: 30, season: "Winter" },
  { name: "Evening Star", days: 31, season: "Winter" },
] as const;
export type Season = (typeof months)[number]["season"];
export const yearLength = months.reduce((sum, m) => sum + m.days, 0);

// Day zero is Sundas, 17 Last Seed, 4E 201. Weekdays continue across New Year.
const start = months.slice(0, 7).reduce((sum, m) => sum + m.days, 0) + 16;
export function calendarDate(day: number) {
  const year = 201 + Math.floor((start + day) / yearLength);
  const weekday = weekdays[day % weekdays.length];
  let remaining = (start + day) % yearLength;
  for (const month of months) {
    if (remaining < month.days) {
      return { year, weekday, month: month.name, date: remaining + 1, season: month.season };
    }
    remaining -= month.days;
  }
  throw new RangeError("Invalid simulation day");
}

export function dateLabel(day: number) {
  const { date, month, year } = calendarDate(day);
  return `${date} ${month}, 4E ${year}`;
}

export function nextSeason(day: number) {
  const { season } = calendarDate(day);
  let next = day + 1;
  while (calendarDate(next).season === season) next++;
  return next;
}

// These are model parameters in prosperity points. Compile the calendar into
// one repeating target adjustment per day, shared by all nodes in the group.
function profile(label: string, bySeason: Record<Season, number>) {
  const offsets = Array.from({ length: yearLength }, (_, day) => bySeason[calendarDate(day).season]);
  return { label, bySeason, offsets };
}
export const harvest = profile("Farm harvests", { Spring: 18, Summer: -18, Autumn: 18, Winter: -18 });
export const alchemy = profile("Alchemy", { Spring: -6, Summer: -6, Autumn: -6, Winter: 18 });
export const general = profile("General activity", { Spring: 2, Summer: 3, Autumn: -2, Winter: -3 });
