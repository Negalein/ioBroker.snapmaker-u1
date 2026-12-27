"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.temperatureCacheIntervalMs = exports.temperatureCacheId = void 0;
exports.readTemperatureCache = readTemperatureCache;
const media_1 = require("./media");
exports.temperatureCacheId = "printer.history.temperatures";
exports.temperatureCacheIntervalMs = 10_000;
const sensorNames = ["extruder", "extruder1", "extruder2", "extruder3", "heater_bed", "temperature_sensor cavity"];
/** Fetch Moonraker's existing volatile cache; it is not a separate recording. */
async function readTemperatureCache(host, port, timeoutMs) {
    const result = await (0, media_1.mediaRequest)(host, port, "/server/temperature_store?include_monitors=true", timeoutMs);
    const at = Date.now();
    const sensors = sensorNames.map(name => {
        const sensor = result[name];
        const values = sensor && typeof sensor === "object" ? sensor.temperatures : undefined;
        return Array.isArray(values) ? values.slice(-3600) : [];
    });
    const length = Math.max(...sensors.map(values => values.length));
    const samples = [];
    for (let secondsAgo = Math.floor((length - 1) / 10) * 10; secondsAgo >= 0; secondsAgo -= 10) {
        samples.push(sensors.map(values => {
            const end = values.length - secondsAgo;
            if (end <= 0) {
                return null;
            }
            const recent = values.slice(Math.max(0, end - 10), end);
            if (recent.some(value => typeof value !== "number" || !Number.isFinite(value) || value < -50 || value > 500)) {
                return null;
            }
            return recent.at(-1) ?? null;
        }));
    }
    return { at, samples };
}
//# sourceMappingURL=temperature-cache.js.map