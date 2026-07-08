import { action, type KeyAction } from "@elgato/streamdeck";
import { StravaAction } from "./base";
import { strava } from "../strava/client";
import { formatDistance, matchesSport, parseLocalDate, sportLabel, startOfWeek } from "../strava/format";
import type { KeySettings } from "../strava/types";

/** Shows total distance (and activity count) for the current week. */
@action({ UUID: "com.lclontz.strava.weekly-distance" })
export class WeeklyDistanceAction extends StravaAction<KeySettings> {
	protected override async render(key: KeyAction<KeySettings>, fresh: boolean): Promise<void> {
		const { sport = "run", units = "mi", weekStart = "monday" } = await key.getSettings();
		const since = startOfWeek(weekStart);
		const activities = await strava.recentActivities(fresh);
		const thisWeek = activities.filter(
			(a) => matchesSport(a.sport_type ?? a.type, sport) && parseLocalDate(a.start_date_local) >= since,
		);
		const meters = thisWeek.reduce((sum, a) => sum + a.distance, 0);
		const label = `${thisWeek.length} ${sportLabel(sport).toLowerCase()}${thisWeek.length === 1 ? "" : "s"}`;
		await key.setTitle(`This Week\n${formatDistance(meters, units)}\n${label}`);
	}
}
