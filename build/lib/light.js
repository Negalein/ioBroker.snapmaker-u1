"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cavityLightSetId = exports.cavityLightObject = void 0;
exports.parseCavityLight = parseCavityLight;
exports.readCavityLight = readCavityLight;
exports.controlCavityLight = controlCavityLight;
const moonraker_1 = require("./moonraker");
exports.cavityLightObject = "led cavity_led";
exports.cavityLightSetId = "printer.light.set";
/** Reads the white channel of the specifically named cavity LED without guessing missing values. */
function parseCavityLight(status) {
    if (!status || typeof status !== "object" || Array.isArray(status)) {
        return undefined;
    }
    const led = status[exports.cavityLightObject];
    if (!led || typeof led !== "object" || Array.isArray(led)) {
        return undefined;
    }
    const data = led.color_data;
    if (!Array.isArray(data) || !data.length) {
        return undefined;
    }
    const whites = [];
    for (const color of data) {
        if (!Array.isArray(color) ||
            color.length !== 4 ||
            !color.every(value => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1)) {
            return undefined;
        }
        whites.push(color[3]);
    }
    return whites.some(value => value > 0);
}
/** Queries only the cavity LED; it is optional and must not break normal printer polling. */
async function readCavityLight(host, port, timeoutMs) {
    const url = new URL("printer/objects/query", (0, moonraker_1.createMoonrakerBaseUrl)(host, port));
    url.searchParams.set(exports.cavityLightObject, "");
    const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) {
        throw new Error(`Light status query returned HTTP ${response.status}`);
    }
    const body = (await response.json());
    const light = parseCavityLight(body.result?.status);
    if (light === undefined) {
        throw new Error("Cavity light status is unavailable or invalid");
    }
    return light;
}
/** Validates the live printer and sends only the fixed cavity-light on/off commands. */
async function controlCavityLight(connection, value, stillActive, operations = {
    getInfo: moonraker_1.getPrinterInfo,
    getObjects: moonraker_1.getPrinterObjects,
    read: readCavityLight,
    send: moonraker_1.executeGcodeScript,
}) {
    if (typeof value !== "boolean") {
        throw new Error("Light command must be a boolean");
    }
    const info = await operations.getInfo(connection);
    if (info.state?.toLowerCase() !== "ready") {
        throw new Error("Printer is not ready");
    }
    const objects = await operations.getObjects(connection);
    if (!objects.includes(exports.cavityLightObject)) {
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
//# sourceMappingURL=light.js.map