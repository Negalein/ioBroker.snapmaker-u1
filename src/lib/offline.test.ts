import { expect } from "chai";
import { describe, it } from "mocha";
import { offlineTelemetryIds } from "./offline";

describe("offline telemetry", () => {
	it("selects read-only live values and existing discovered telemetry without touching controls or history", () => {
		const ids = offlineTelemetryIds("snapmaker-u1.0", [
			"snapmaker-u1.0.printer.fans.part_cooling.speed",
			"snapmaker-u1.0.printer.fans.part_cooling.rpm",
			"snapmaker-u1.0.printer.sensors.cavity.temperature",
			"snapmaker-u1.0.printer.job.previewUrl",
			"snapmaker-u1.1.printer.fans.other.speed",
			"snapmaker-u1.0.printer.control.job.pause",
		]);
		for (const id of [
			"printer.bed.temperature",
			"printer.chamber.temperature",
			"printer.tools.tool0.temperature",
			"printer.tools.tool3.target",
			"printer.job.layer.current",
			"printer.job.layer.total",
			"printer.motion.position.z",
			"printer.job.previewUrl",
			"printer.fans.part_cooling.rpm",
			"printer.sensors.cavity.temperature",
		]) {
			expect(ids).to.include(id);
		}
		for (const id of [
			"printer.cover.circulation.speed",
			"printer.cover.exhaust.speed",
			"printer.control.tools.tool0.target",
			"printer.control.job.pause",
			"printer.light.set",
			"printer.job.lastCompletedFile",
			"snapmaker-u1.1.printer.fans.other.speed",
		]) {
			expect(ids).not.to.include(id);
		}
		expect(new Set(ids).size).to.equal(ids.length);
	});
});
