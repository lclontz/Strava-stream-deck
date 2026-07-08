import http from "node:http";
import crypto from "node:crypto";
import streamDeck from "@elgato/streamdeck";
import { strava } from "./client";
import type { GlobalSettings, TokenResponse } from "./types";

/**
 * Port for the one-shot OAuth callback server. The Strava API application's
 * "Authorization Callback Domain" must be set to `localhost` for this to work.
 */
const CALLBACK_PORT = 8340;
const REDIRECT_URI = `http://localhost:${CALLBACK_PORT}/callback`;
const SCOPE = "read,activity:read_all,profile:read_all";
const TIMEOUT_MS = 5 * 60 * 1000;

const SUCCESS_HTML = `<!doctype html><meta charset="utf-8"><title>Strava connected</title>
<body style="font-family:sans-serif;background:#1e1e1e;color:#eee;display:grid;place-items:center;height:100vh;margin:0">
<div style="text-align:center"><h1 style="color:#fc4c02">Connected to Strava ✓</h1>
<p>You can close this tab and return to Stream Deck.</p></div>`;

const failureHtml = (reason: string) => `<!doctype html><meta charset="utf-8"><title>Strava connection failed</title>
<body style="font-family:sans-serif;background:#1e1e1e;color:#eee;display:grid;place-items:center;height:100vh;margin:0">
<div style="text-align:center"><h1>Connection failed</h1><p>${reason}</p></div>`;

let inFlight: Promise<{ name: string }> | undefined;

/**
 * Runs the full OAuth authorization-code flow: opens the browser, catches the
 * redirect on localhost, exchanges the code for tokens, and stores everything
 * in global settings. Resolves with the connected athlete's name.
 */
export function connectToStrava(): Promise<{ name: string }> {
	inFlight ??= doConnect().finally(() => (inFlight = undefined));
	return inFlight;
}

async function doConnect(): Promise<{ name: string }> {
	const g = await streamDeck.settings.getGlobalSettings<GlobalSettings>();
	if (!g.clientId || !g.clientSecret) {
		throw new Error("Enter your Strava Client ID and Client Secret first.");
	}

	const state = crypto.randomBytes(16).toString("hex");
	const code = await waitForAuthorizationCode(g.clientId, state);

	const res = await fetch("https://www.strava.com/oauth/token", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			client_id: g.clientId,
			client_secret: g.clientSecret,
			grant_type: "authorization_code",
			code,
		}),
	});
	if (!res.ok) {
		throw new Error(`Token exchange failed: ${res.status} ${await res.text()}`);
	}
	const tok = (await res.json()) as TokenResponse;
	const name = [tok.athlete?.firstname, tok.athlete?.lastname].filter(Boolean).join(" ") || "athlete";

	await streamDeck.settings.setGlobalSettings({
		...(await streamDeck.settings.getGlobalSettings<GlobalSettings>()),
		accessToken: tok.access_token,
		refreshToken: tok.refresh_token,
		expiresAt: tok.expires_at,
		athleteId: tok.athlete?.id,
		athleteName: name,
	} satisfies GlobalSettings);
	strava.clearCache();
	return { name };
}

/** Starts a one-shot local HTTP server, opens the browser, and waits for the redirect. */
function waitForAuthorizationCode(clientId: string, state: string): Promise<string> {
	return new Promise<string>((resolve, reject) => {
		const server = http.createServer((req, res) => {
			const url = new URL(req.url ?? "/", `http://localhost:${CALLBACK_PORT}`);
			if (url.pathname !== "/callback") {
				res.writeHead(404).end();
				return;
			}
			const finish = (body: string, err?: Error, code?: string) => {
				res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(body);
				clearTimeout(timeout);
				server.close();
				if (err) reject(err);
				else resolve(code!);
			};
			if (url.searchParams.get("state") !== state) {
				finish(failureHtml("State mismatch — please try again."), new Error("OAuth state mismatch"));
			} else if (url.searchParams.get("error")) {
				const why = url.searchParams.get("error")!;
				finish(failureHtml(`Strava said: ${why}`), new Error(`Authorization denied (${why})`));
			} else if (!url.searchParams.get("code")) {
				finish(failureHtml("No authorization code in the redirect."), new Error("No authorization code returned"));
			} else {
				finish(SUCCESS_HTML, undefined, url.searchParams.get("code")!);
			}
		});

		const timeout = setTimeout(() => {
			server.close();
			reject(new Error("Timed out waiting for Strava authorization (5 minutes)."));
		}, TIMEOUT_MS);

		server.on("error", (err) => {
			clearTimeout(timeout);
			reject(
				err && (err as NodeJS.ErrnoException).code === "EADDRINUSE"
					? new Error(`Port ${CALLBACK_PORT} is in use — close whatever is using it and try again.`)
					: err,
			);
		});

		server.listen(CALLBACK_PORT, "127.0.0.1", () => {
			const authorize = new URL("https://www.strava.com/oauth/authorize");
			authorize.searchParams.set("client_id", clientId);
			authorize.searchParams.set("response_type", "code");
			authorize.searchParams.set("redirect_uri", REDIRECT_URI);
			authorize.searchParams.set("scope", SCOPE);
			authorize.searchParams.set("approval_prompt", "auto");
			authorize.searchParams.set("state", state);
			streamDeck.system.openUrl(authorize.toString());
		});
	});
}

/** Forgets tokens and identity, keeping the client ID/secret for easy reconnects. */
export async function disconnectFromStrava(): Promise<void> {
	const g = await streamDeck.settings.getGlobalSettings<GlobalSettings>();
	await streamDeck.settings.setGlobalSettings({
		clientId: g.clientId,
		clientSecret: g.clientSecret,
	} satisfies GlobalSettings);
	strava.clearCache();
}
