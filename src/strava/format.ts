import type { Sport, Units, WeekStart } from "./types";

const METERS_PER_MILE = 1609.344;
const METERS_PER_KM = 1000;
const FEET_PER_METER = 3.28084;

export function toUnits(meters: number, units: Units): number {
	return meters / (units === "mi" ? METERS_PER_MILE : METERS_PER_KM);
}

/** "5.21 mi" / "8.4 km"; whole numbers over 100 lose decimals ("1,024 mi"). */
export function formatDistance(meters: number, units: Units): string {
	const d = toUnits(meters, units);
	const digits = d >= 100 ? 0 : d >= 10 ? 1 : 2;
	return `${d.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${units}`;
}

/** "8:45 /mi" for runs, "17.2 mph" / "27.6 km/h" for rides. */
export function formatPaceOrSpeed(meters: number, movingSeconds: number, units: Units, sport: Sport): string {
	if (meters <= 0 || movingSeconds <= 0) return "—";
	if (sport === "ride") {
		const speed = toUnits(meters, units) / (movingSeconds / 3600);
		return `${speed.toFixed(1)} ${units === "mi" ? "mph" : "km/h"}`;
	}
	const secPerUnit = movingSeconds / toUnits(meters, units);
	const min = Math.floor(secPerUnit / 60);
	const sec = Math.round(secPerUnit % 60);
	return `${min}:${String(sec).padStart(2, "0")} /${units}`;
}

/** "42:10" under an hour, "1h 12m" over. */
export function formatDuration(seconds: number): string {
	const h = Math.floor(seconds / 3600);
	const m = Math.floor((seconds % 3600) / 60);
	const s = Math.round(seconds % 60);
	return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}:${String(s).padStart(2, "0")}`;
}

/** "312 ft" or "95 m". */
export function formatElevation(meters: number, units: Units): string {
	return units === "mi" ? `${Math.round(meters * FEET_PER_METER)} ft` : `${Math.round(meters)} m`;
}

/**
 * Parses Strava's `start_date_local` ("2026-07-07T06:01:00Z" — the "Z" is a
 * lie; it's wall-clock local time) as a Date in this machine's timezone.
 */
export function parseLocalDate(startDateLocal: string): Date {
	return new Date(startDateLocal.replace(/Z$/, ""));
}

/** Start of the current week (00:00 local) for weekly totals. */
export function startOfWeek(weekStart: WeekStart, now = new Date()): Date {
	const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	const day = d.getDay(); // 0 = Sunday
	const offset = weekStart === "sunday" ? day : (day + 6) % 7;
	d.setDate(d.getDate() - offset);
	return d;
}

/** "Today", "Yesterday", "Mon", or "7/1" for older dates. */
export function relativeDay(date: Date, now = new Date()): string {
	const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
	const days = Math.round((midnight(now) - midnight(date)) / 86_400_000);
	if (days <= 0) return "Today";
	if (days === 1) return "Yesterday";
	if (days < 7) return date.toLocaleDateString("en-US", { weekday: "short" });
	return `${date.getMonth() + 1}/${date.getDate()}`;
}

/** Whether an activity type matches the configured sport. */
export function matchesSport(activityType: string, sport: Sport): boolean {
	// Covers "Run"/"VirtualRun"/"TrailRun" and "Ride"/"VirtualRide"/"GravelRide" etc.
	return activityType.toLowerCase().includes(sport);
}

export function sportLabel(sport: Sport): string {
	return sport === "ride" ? "Ride" : "Run";
}
