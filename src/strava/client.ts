import streamDeck from "@elgato/streamdeck";
import type { AthleteStats, GlobalSettings, SummaryActivity, TokenResponse } from "./types";

const API = "https://www.strava.com/api/v3";
const TOKEN_URL = "https://www.strava.com/oauth/token";

/** How long a cached API response is served before we hit Strava again. */
const CACHE_MS = 5 * 60 * 1000;

/** Thrown when the plugin has no Strava credentials/tokens yet. */
export class NotConnectedError extends Error {
	constructor() {
		super("Not connected to Strava");
	}
}

type CacheEntry = { at: number; promise: Promise<unknown> };

/**
 * Minimal Strava API client. Handles token refresh and caches responses for a
 * few minutes so several keys polling at once don't burn through Strava's
 * rate limit (200 requests / 15 min by default).
 */
class StravaClient {
	private cache = new Map<string, CacheEntry>();
	private refreshing?: Promise<string>;

	async getGlobalSettings(): Promise<GlobalSettings> {
		return streamDeck.settings.getGlobalSettings<GlobalSettings>();
	}

	async isConnected(): Promise<boolean> {
		const g = await this.getGlobalSettings();
		return Boolean(g.refreshToken && g.clientId && g.clientSecret);
	}

	/** Drop cached responses (e.g. after connecting a different account). */
	clearCache(): void {
		this.cache.clear();
	}

	/** Most recent activities, newest first. */
	recentActivities(fresh = false): Promise<SummaryActivity[]> {
		return this.get<SummaryActivity[]>("/athlete/activities?per_page=100", fresh);
	}

	async athleteStats(fresh = false): Promise<AthleteStats> {
		let g = await this.getGlobalSettings();
		if (!g.athleteId) {
			const me = await this.get<{ id: number }>("/athlete", fresh);
			g = { ...(await this.getGlobalSettings()), athleteId: me.id };
			await streamDeck.settings.setGlobalSettings(g);
		}
		return this.get<AthleteStats>(`/athletes/${g.athleteId}/stats`, fresh);
	}

	private get<T>(path: string, fresh: boolean): Promise<T> {
		const cached = this.cache.get(path);
		if (!fresh && cached && Date.now() - cached.at < CACHE_MS) {
			return cached.promise as Promise<T>;
		}
		const promise = this.fetchJson<T>(path);
		this.cache.set(path, { at: Date.now(), promise });
		// Don't serve a failed request from cache.
		promise.catch(() => {
			if (this.cache.get(path)?.promise === promise) {
				this.cache.delete(path);
			}
		});
		return promise;
	}

	private async fetchJson<T>(path: string): Promise<T> {
		const token = await this.accessToken();
		const res = await fetch(`${API}${path}`, {
			headers: { Authorization: `Bearer ${token}` },
		});
		if (!res.ok) {
			throw new Error(`Strava API ${path} failed: ${res.status} ${await res.text()}`);
		}
		return (await res.json()) as T;
	}

	/** Returns a valid access token, refreshing it if it expires within 2 minutes. */
	private async accessToken(): Promise<string> {
		const g = await this.getGlobalSettings();
		if (!g.refreshToken || !g.clientId || !g.clientSecret) {
			throw new NotConnectedError();
		}
		if (g.accessToken && g.expiresAt && g.expiresAt > Date.now() / 1000 + 120) {
			return g.accessToken;
		}
		// Single-flight: several keys can wake up at once.
		this.refreshing ??= this.refreshToken(g).finally(() => (this.refreshing = undefined));
		return this.refreshing;
	}

	private async refreshToken(g: GlobalSettings): Promise<string> {
		const res = await fetch(TOKEN_URL, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				client_id: g.clientId,
				client_secret: g.clientSecret,
				grant_type: "refresh_token",
				refresh_token: g.refreshToken,
			}),
		});
		if (!res.ok) {
			throw new Error(`Strava token refresh failed: ${res.status} ${await res.text()}`);
		}
		const tok = (await res.json()) as TokenResponse;
		await streamDeck.settings.setGlobalSettings({
			...(await this.getGlobalSettings()),
			accessToken: tok.access_token,
			refreshToken: tok.refresh_token,
			expiresAt: tok.expires_at,
		} satisfies GlobalSettings);
		return tok.access_token;
	}
}

export const strava = new StravaClient();
