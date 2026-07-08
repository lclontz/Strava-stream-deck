import streamDeck, { LogLevel } from "@elgato/streamdeck";
import { RecentActivityAction } from "./actions/recent-activity";
import { WeeklyDistanceAction } from "./actions/weekly-distance";
import { ActivityDetailsAction } from "./actions/activity-details";
import { TotalsAction } from "./actions/totals";

streamDeck.logger.setLevel(LogLevel.INFO);

streamDeck.actions.registerAction(new RecentActivityAction());
streamDeck.actions.registerAction(new WeeklyDistanceAction());
streamDeck.actions.registerAction(new ActivityDetailsAction());
streamDeck.actions.registerAction(new TotalsAction());

streamDeck.connect();
