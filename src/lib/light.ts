import { createMoonrakerBaseUrl, executeGcodeScript, getPrinterInfo, getPrinterObjects } from "./moonraker";

export const cavityLightObject = "led cavity_led";
export const cavityLightSetId = "printer.light.set";

/** Reads the white channel of the specifically named cavity LED without guessing missing values. */
export function parseCavityLight(status: unknown): boolean | undefined {
	if (!status || typeof status !== "object" || Array.isArray(status)) {
		return undefined;
	}
	const led = (status as Record<string, unknown>)[cavityLightObject];
	if (!led || typeof led !== "object" || Array.isArray(led)) {
		return undefined;
	}
	const data = (led as Record<string, unknown>).color_data;
	if (!Array.isArray(data) || !data.length) {
		return undefined;
	}
	const whites: number[] = [];
	for (const color of data) {
		if (
			!Array.isArray(color) ||
			color.length !== 4 ||
			!color.every(value => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1)
		) {
			return undefined;
		}
		whites.push(color[3] as number);
	}
	return whites.some(value => value > 0);
}

/** Queries only the cavity LED; it is optional and must not break normal printer polling. */
export async function readCavityLight(host: string, port: number, timeoutMs: number): Promise<boolean> {
	const url = new URL("printer/objects/query", createMoonrakerBaseUrl(host, port));
	url.searchParams.set(cavityLightObject, "");
	const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
	if (!response.ok) {
		throw new Error(`Light status query returned HTTP ${response.status}`);
	}
	const body = (await response.json()) as { result?: { status?: unknown } };
	const light = parseCavityLight(body.result?.status);
	if (light === undefined) {
		throw new Error("Cavity light status is unavailable or invalid");
	}
	return light;
}

interface LightConnection {
	host: string;
	port: number;
	timeoutMs: number;
}
interface LightOperations {
	getInfo: typeof getPrinterInfo;
	getObjects: typeof getPrinterObjects;
	read: typeof readCavityLight;
	send: typeof executeGcodeScript;
}

/** Validates the live printer and sends only the fixed cavity-light on/off commands. */
export async function controlCavityLight(
	connection: LightConnection,
	value: unknown,
	stillActive: () => boolean,
	operations: LightOperations = {
		getInfo: getPrinterInfo,
		getObjects: getPrinterObjects,
		read: readCavityLight,
		send: executeGcodeScript,
	},
): Promise<boolean> {
	if (typeof value !== "boolean") {
		throw new Error("Light command must be a boolean");
	}
	const info = await operations.getInfo(connection);
	if (info.state?.toLowerCase() !== "ready") {
		throw new Error("Printer is not ready");
	}
	const objects = await operations.getObjects(connection);
	if (!objects.includes(cavityLightObject)) {
		throw new Error("Cavity light is not available on this printer");
	}
	await operations.read(connection.host, connection.port, connection.timeoutMs);
	if (!stillActive()) {
		throw new Error("Adapter stopped before light command");
	}
	await operations.send({ ...connection, script: `SET_LED LED=cavity_led WHITE=${value ? 1 : 0} SYNC=0` });
	if (!stillActive()) {
		throw new Error("Adapter stopped while sending light command");
	}
	const actual = await operations.read(connection.host, connection.port, connection.timeoutMs);
	if (actual !== value) {
		throw new Error("Printer did not confirm the requested light state");
	}
	return actual;
}
