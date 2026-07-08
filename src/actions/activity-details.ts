import { action, type KeyAction, type KeyDownEvent } from "@elgato/streamdeck";
import { StravaAction } from "./base";
import { strava } from "../strava/client";
import {
	formatDistance,
	formatDuration,
	formatElevation,
	formatPaceOrSpeed,
	matchesSport,
	sportLabel,
} from "../strava/format";
import type { KeySettings, SummaryActivity, Units, Sport } from "../strava/types";

type Metric = {
	label: string;
	value: (a: SummaryActivity, units: Units, sport: Sport) => string;
};

const METRICS: Metric[] = [
	{ label: "distance", value: (a, units) => formatDistance(a.distance, units) },
	{ label: "pace", value: (a, units, sport) => formatPaceOrSpeed(a.distance, a.moving_time, units, sport) },
	{ label: "time", value: (a) => formatDuration(a.moving_time) },
	{ label: "elev gain", value: (a, units) => formatElevation(a.total_elevation_gain, units) },
];

/** Details of the latest run/ride — press the key to cycle distance → pace → time → elevation. */
@action({ UUID: "com.lclontz.strava.activity-details" })
export class ActivityDetailsAction extends StravaAction<KeySettings> {
	private metricIndex = new Map<string, number>();

	override async onKeyDown(ev: KeyDownEvent<KeySettings>): Promise<void> {
		const next = (this.metricIndex.get(ev.action.id) ?? 0) + 1;
		this.metricIndex.set(ev.action.id, next % METRICS.length);
		// Cycling should feel instant; the ~5 min cache keeps this off the network.
		await this.safeRender(ev.action, false);
	}

	protected override async render(key: KeyAction<KeySettings>, fresh: boolean): Promise<void> {
		const { sport = "run", units = "mi" } = await key.getSettings();
		const activities = await strava.recentActivities(fresh);
		const latest = activities.find((a) => matchesSport(a.sport_type ?? a.type, sport));
		if (!latest) {
			await key.setTitle(`No recent\n${sportLabel(sport).toLowerCase()}s`);
			return;
		}
		const metric = METRICS[this.metricIndex.get(key.id) ?? 0];
		const label = metric.label === "pace" && sport === "ride" ? "speed" : metric.label;
		await key.setTitle(`Last ${sportLabel(sport)}\n${metric.value(latest, units, sport)}\n${label}`);
	}
}
