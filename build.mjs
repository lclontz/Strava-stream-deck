import * as esbuild from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";

const watch = process.argv.includes("--watch");

/** @type {import("esbuild").BuildOptions} */
const options = {
	entryPoints: ["src/plugin.ts"],
	bundle: true,
	platform: "node",
	format: "esm",
	target: "node20",
	outfile: "com.lclontz.strava.sdPlugin/bin/plugin.js",
	// Optional native deps of `ws` that we don't ship.
	external: ["bufferutil", "utf-8-validate"],
	banner: {
		js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
	},
	logLevel: "info",
};

mkdirSync("com.lclontz.strava.sdPlugin/bin", { recursive: true });
writeFileSync("com.lclontz.strava.sdPlugin/bin/package.json", JSON.stringify({ type: "module" }, null, "\t"));

if (watch) {
	const ctx = await esbuild.context(options);
	await ctx.watch();
} else {
	await esbuild.build(options);
}
