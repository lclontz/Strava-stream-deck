/* Property inspector for all Strava Stats actions (plain Stream Deck PI protocol). */

let websocket = null;
let piUUID = null;
let actionUUID = null;
let globalSettings = {};
let keySettings = {};

const $ = (id) => document.getElementById(id);

window.connectElgatoStreamDeckSocket = function (inPort, inUUID, inRegisterEvent, inInfo, inActionInfo) {
	piUUID = inUUID;
	const actionInfo = JSON.parse(inActionInfo);
	actionUUID = actionInfo.action;
	keySettings = actionInfo.payload?.settings ?? {};

	// The week-start option only matters for the weekly key.
	$("weekStartRow").hidden = actionUUID !== "com.lclontz.strava.weekly-distance";
	applyKeySettings();

	websocket = new WebSocket("ws://127.0.0.1:" + inPort);

	websocket.onopen = () => {
		send({ event: inRegisterEvent, uuid: piUUID });
		send({ event: "getGlobalSettings", context: piUUID });
		sendToPlugin({ command: "status" });
	};

	websocket.onmessage = (msg) => {
		const data = JSON.parse(msg.data);
		switch (data.event) {
			case "didReceiveGlobalSettings":
				globalSettings = data.payload?.settings ?? {};
				applyGlobalSettings();
				break;
			case "didReceiveSettings":
				keySettings = data.payload?.settings ?? {};
				applyKeySettings();
				break;
			case "sendToPropertyInspector":
				if (data.payload?.event === "authStatus") showAuthStatus(data.payload);
				break;
		}
	};
};

function send(json) {
	if (websocket && websocket.readyState === WebSocket.OPEN) {
		websocket.send(JSON.stringify(json));
	}
}

function sendToPlugin(payload) {
	send({ event: "sendToPlugin", action: actionUUID, context: piUUID, payload });
}

function applyGlobalSettings() {
	if (document.activeElement !== $("clientId")) $("clientId").value = globalSettings.clientId ?? "";
	if (document.activeElement !== $("clientSecret")) $("clientSecret").value = globalSettings.clientSecret ?? "";
}

function applyKeySettings() {
	$("sport").value = keySettings.sport ?? "run";
	$("units").value = keySettings.units ?? "mi";
	$("weekStart").value = keySettings.weekStart ?? "monday";
}

function showAuthStatus({ connected, name, error }) {
	const status = $("status");
	status.classList.remove("ok", "err");
	if (error) {
		status.textContent = error;
		status.classList.add("err");
	} else if (connected) {
		status.textContent = "Connected" + (name ? " as " + name : "");
		status.classList.add("ok");
	} else {
		status.textContent = "Not connected";
	}
	$("disconnectRow").hidden = !connected;
	$("connect").disabled = false;
	$("connect").textContent = connected ? "Reconnect to Strava…" : "Connect to Strava…";
	// Tokens may have changed on the plugin side; stay in sync.
	send({ event: "getGlobalSettings", context: piUUID });
}

function saveKeySettings() {
	keySettings = {
		...keySettings,
		sport: $("sport").value,
		units: $("units").value,
		weekStart: $("weekStart").value,
	};
	send({ event: "setSettings", context: piUUID, payload: keySettings });
}

function saveCredentials() {
	globalSettings = {
		...globalSettings,
		clientId: $("clientId").value.trim(),
		clientSecret: $("clientSecret").value.trim(),
	};
	send({ event: "setGlobalSettings", context: piUUID, payload: globalSettings });
}

for (const id of ["sport", "units", "weekStart"]) {
	$(id).addEventListener("change", saveKeySettings);
}
for (const id of ["clientId", "clientSecret"]) {
	$(id).addEventListener("change", saveCredentials);
}

$("connect").addEventListener("click", () => {
	saveCredentials();
	$("connect").disabled = true;
	$("status").textContent = "Waiting for browser approval…";
	$("status").classList.remove("ok", "err");
	sendToPlugin({ command: "connect" });
});

$("disconnect").addEventListener("click", () => sendToPlugin({ command: "disconnect" }));

$("apiLink").addEventListener("click", (e) => {
	e.preventDefault();
	send({ event: "openUrl", payload: { url: "https://www.strava.com/settings/api" } });
});
