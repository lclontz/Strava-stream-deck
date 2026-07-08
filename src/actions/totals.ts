import { action, type KeyAction, type KeyDownEvent } from "@elgato/streamdeck";
import { StravaAction } from "./base";
import { strava } from "../strava/client";
import { formatDistance, sportLabel } from "../strava/format";
import type { ActivityTotals, AthleteStats, KeySettings, Sport } from "../strava/types";

type Period = { label: string; totals: (s: AthleteStats, sport: Sport) => ActivityTotals };

const PERIODS: Period[] = [
	{ label: "YTD", totals: (s, sport) => (sport === "ride" ? s.ytd_ride_totals : s.ytd_run_totals) },
	{ label: "All-Time", totals: (s, sport) => (sport === "ride" ? s.all_ride_totals : s.all_run_totals) },
	{ label: "4 Weeks", totals: (s, sport) => (sport === "ride" ? s.recent_ride_totals : s.recent_run_totals) },
];

/** YTD / all-time / recent totals from Strava's athlete stats — press to cycle. */
@action({ UUID: "com.lclontz.strava.totals" })
export class TotalsAction extends StravaAction<KeySettings> {
	private periodIndex = new Map<string, number>();

	override async onKeyDown(ev: KeyDownEvent<KeySettings>): Promise<void> {
		const next = (this.periodIndex.get(ev.action.id) ?? 0) + 1;
		this.periodIndex.set(ev.action.id, next % PERIODS.length);
		await this.safeRender(ev.action, false);
	}

	protected override async render(key: KeyAction<KeySettings>, fresh: boolean): Promise<void> {
		const { sport = "run", units = "mi" } = await key.getSettings();
		const stats = await strava.athleteStats(fresh);
		const period = PERIODS[this.periodIndex.get(key.id) ?? 0];
		const totals = period.totals(stats, sport);
		const count = `${totals.count.toLocaleString("en-US")} ${sportLabel(sport).toLowerCase()}${totals.count === 1 ? "" : "s"}`;
		await key.setTitle(`${period.label}\n${formatDistance(totals.distance, units)}\n${count}`);
	}
}
