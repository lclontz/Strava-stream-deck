/** Settings shared by every action instance, stored in Stream Deck global settings. */
export type GlobalSettings = {
	clientId?: string;
	clientSecret?: string;
	accessToken?: string;
	refreshToken?: string;
	/** Epoch seconds at which the access token expires. */
	expiresAt?: number;
	athleteId?: number;
	athleteName?: string;
};

export type Sport = "run" | "ride";
export type Units = "mi" | "km";
export type WeekStart = "monday" | "sunday";

/** Per-key settings, configured in the property inspector. */
export type KeySettings = {
	sport?: Sport;
	units?: Units;
	weekStart?: WeekStart;
};

/** Subset of Strava's SummaryActivity that we use. */
export type SummaryActivity = {
	id: number;
	name: string;
	type: string;
	sport_type?: string;
	/** Meters. */
	distance: number;
	/** Seconds. */
	moving_time: number;
	/** Seconds. */
	elapsed_time: number;
	/** Meters. */
	total_elevation_gain: number;
	/** UTC instant, e.g. "2026-07-07T12:01:00Z". */
	start_date: string;
	/** Wall-clock local time with a misleading "Z" suffix, e.g. "2026-07-07T06:01:00Z". */
	start_date_local: string;
};

export type ActivityTotals = {
	count: number;
	/** Meters. */
	distance: number;
	/** Seconds. */
	moving_time: number;
	elapsed_time: number;
	elevation_gain: number;
};

/** Subset of Strava's ActivityStats. */
export type AthleteStats = {
	ytd_run_totals: ActivityTotals;
	all_run_totals: ActivityTotals;
	recent_run_totals: ActivityTotals;
	ytd_ride_totals: ActivityTotals;
	all_ride_totals: ActivityTotals;
	recent_ride_totals: ActivityTotals;
};

export type TokenResponse = {
	access_token: string;
	refresh_token: string;
	expires_at: number;
	athlete?: { id: number; firstname?: string; lastname?: string };
};
