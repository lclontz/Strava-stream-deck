import { action, type KeyAction } from "@elgato/streamdeck";
import { StravaAction } from "./base";
import { strava } from "../strava/client";
import { formatDistance, matchesSport, parseLocalDate, relativeDay, sportLabel } from "../strava/format";
import type { KeySettings } from "../strava/types";

/** Shows the distance (and day) of the most recent run or ride. */
@action({ UUID: "com.lclontz.strava.recent-activity" })
export class RecentActivityAction extends StravaAction<KeySettings> {
	protected override async render(key: KeyAction<KeySettings>, fresh: boolean): Promise<void> {
		const { sport = "run", units = "mi" } = await key.getSettings();
		const activities = await strava.recentActivities(fresh);
		const latest = activities.find((a) => matchesSport(a.sport_type ?? a.type, sport));
		if (!latest) {
			await key.setTitle(`No recent\n${sportLabel(sport).toLowerCase()}s`);
			return;
		}
		await key.setTitle(
			`Last ${sportLabel(sport)}\n${formatDistance(latest.distance, units)}\n${relativeDay(parseLocalDate(latest.start_date_local))}`,
		);
	}
}
