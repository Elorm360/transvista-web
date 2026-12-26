/** Works out the day from driving times. Kept apart from Google so it can be tested. */
export type RouteStop = { name: string; hours: number | null; meet: string | null };
export type TimedStop = { name: string; hours: number; drive: number; arrive: string; leave: string; meet: string | null; late: boolean };

export const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const clock = (minutes: number) => {
  const m = ((Math.round(minutes / 5) * 5) % 1440 + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
/** "1 hour 20 minutes", to the nearest 5 minutes. */
export function duration(minutes: number) {
  const m = Math.max(5, Math.round(minutes / 5) * 5);
  const h = Math.floor(m / 60);
  return [h && `${h} ${h === 1 ? "hour" : "hours"}`, m % 60 && `${m % 60} minutes`].filter(Boolean).join(" ");
}

/** Stops the partner gave a time for go first, in that order. A time at or before the start means "at the pickup". */
export function orderStops<T extends RouteStop>(stops: T[], start: string) {
  const at = (s: T) => (s.meet && minutesOf(s.meet) > minutesOf(start) ? minutesOf(s.meet) : Infinity);
  const fixed = stops.some((s) => at(s) !== Infinity);
  return { fixed, stops: fixed ? [...stops].sort((a, b) => (at(a) === at(b) ? 0 : at(a) - at(b))) : stops };
}

/** Hours to add before the return. A tour usually includes the stops, so only its extra time counts. */
export const extraTime = (stays: (number | null)[], meals: number, tours: number) =>
  meals + Math.max(0, tours - stays.reduce<number>((total, h) => total + Number(h ?? 1), 0));

/** `drives` holds the minutes to each stop, then the minutes back. `extraHours` (lunch and so on) only moves the return. */
export function timeStops(start: string, stops: RouteStop[], drives: number[], extraHours = 0) {
  let now = minutesOf(start);
  const timed = stops.map((s, i): TimedStop => {
    const arrive = now + drives[i];
    const meet = s.meet && minutesOf(s.meet) > minutesOf(start) ? minutesOf(s.meet) : null;
    const hours = Number(s.hours ?? 1);
    const leave = Math.max(arrive, meet ?? 0) + hours * 60;
    now = leave;
    return { name: s.name, hours, drive: drives[i], arrive: clock(arrive), leave: clock(leave), meet: meet === null ? null : s.meet, late: meet !== null && arrive > meet + 5 };
  });
  const back = now + drives[stops.length] + extraHours * 60;
  return { stops: timed, back: clock(back), backNextDay: back >= 1440 };
}
