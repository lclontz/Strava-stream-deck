import streamDeck, {
	SingletonAction,
	type DidReceiveSettingsEvent,
	type JsonValue,
	type KeyAction,
	type KeyDownEvent,
	type PropertyInspectorDidAppearEvent,
	type SendToPluginEvent,
	type WillAppearEvent,
	type WillDisappearEvent,
} from "@elgato/streamdeck";
import { NotConnectedError, strava } from "../strava/client";
import { connectToStrava, disconnectFromStrava } from "../strava/oauth";
import type { GlobalSettings, KeySettings } from "../strava/types";

/** How often visible keys re-poll Strava. Responses are cached ~5 min, so
 * several keys polling at this cadence still make very few API calls. */
const POLL_MS = 10 * 60 * 1000;

/** Every visible Strava key across all action types, so an OAuth connect can
 * refresh the whole deck at once. */
const visibleKeys = new Map<string, () => Promise<void>>();

async function refreshAllKeys(): Promise<void> {
	await Promise.allSettled([...visibleKeys.values()].map((render) => render()));
}

/**
 * Base class for all Strava keys: polls while visible, re-renders on settings
 * changes, refreshes on key press, and services the property inspector's
 * connect/disconnect/status commands.
 */
export abstract class StravaAction<S extends KeySettings> extends SingletonAction<S> {
	private timers = new Map<string, NodeJS.Timeout>();

	/** Draw the key. `fresh` bypasses the API cache. */
	protected abstract render(action: KeyAction<S>, fresh: boolean): Promise<void>;

	override async onWillAppear(ev: WillAppearEvent<S>): Promise<void> {
		if (!ev.action.isKey()) return;
		const key = ev.action;
		visibleKeys.set(key.id, () => this.safeRender(key, false));
		this.timers.set(key.id, setInterval(() => void this.safeRender(key, false), POLL_MS));
		await this.safeRender(key, false);
	}

	override onWillDisappear(ev: WillDisappearEvent<S>): void {
		const timer = this.timers.get(ev.action.id);
		if (timer) clearInterval(timer);
		this.timers.delete(ev.action.id);
		visibleKeys.delete(ev.action.id);
	}

	override async onKeyDown(ev: KeyDownEvent<S>): Promise<void> {
		await this.safeRender(ev.action, true);
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<S>): Promise<void> {
		if (ev.action.isKey()) await this.safeRender(ev.action, false);
	}

	override async onPropertyInspectorDidAppear(ev: PropertyInspectorDidAppearEvent<S>): Promise<void> {
		await this.sendAuthStatus();
	}

	override async onSendToPlugin(ev: SendToPluginEvent<JsonValue, S>): Promise<void> {
		const command = (ev.payload as { command?: string } | null)?.command;
		switch (command) {
			case "status":
				await this.sendAuthStatus();
				break;
			case "connect":
				try {
					const { name } = await connectToStrava();
					streamDeck.logger.info(`Connected to Strava as ${name}`);
				} catch (err) {
					streamDeck.logger.error(`Strava connect failed: ${err}`);
					await this.sendAuthStatus(err instanceof Error ? err.message : String(err));
					return;
				}
				await this.sendAuthStatus();
				await refreshAllKeys();
				break;
			case "disconnect":
				await disconnectFromStrava();
				await this.sendAuthStatus();
				await refreshAllKeys();
				break;
		}
	}

	protected async safeRender(action: KeyAction<S>, fresh: boolean): Promise<void> {
		try {
			await this.render(action, fresh);
		} catch (err) {
			if (err instanceof NotConnectedError) {
				await action.setTitle("Strava\n—\nset up in\nsettings");
			} else {
				streamDeck.logger.error(`Render failed: ${err}`);
				await action.setTitle("Strava\nerror");
				await action.showAlert();
			}
		}
	}

	private async sendAuthStatus(error?: string): Promise<void> {
		const g = await streamDeck.settings.getGlobalSettings<GlobalSettings>();
		await streamDeck.ui.current?.sendToPropertyInspector({
			event: "authStatus",
			connected: Boolean(g.refreshToken),
			name: g.athleteName ?? null,
			error: error ?? null,
		});
	}
}
