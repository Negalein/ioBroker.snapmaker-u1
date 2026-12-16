import { expect } from "chai";
import { describe, it } from "mocha";
import { checkControlSafety, controlActions, createControlCommand, getControlAction } from "./control";

describe("printer control", () => {
	it("has no executable command for any legacy homing or jog button", () => {
		const obsolete = ["step", "speed"].map(setting => `printer.control.jog.${setting}`);
		for (const axis of ["all", "x", "y", "z"]) {
			obsolete.push(`printer.control.home.${axis}`);
			if (axis === "all") {
				continue;
			}
			for (const direction of ["Positive", "Negative"]) {
				obsolete.push(`printer.control.jog.${axis}${direction}`);
				for (const step of [1, 10, 100]) {
					obsolete.push(`printer.control.jog.widget.${axis}${direction}${step}`);
				}
			}
		}
		for (const id of [...obsolete, "__proto__", "constructor"]) {
			expect(getControlAction(id), id).to.be.undefined;
		}
		expect(Object.keys(controlActions)).to.deep.equal([
			"printer.control.job.pause",
			"printer.control.job.resume",
			"printer.control.job.cancel",
		]);
	});

	it("creates fixed job commands", () => {
		expect(createControlCommand({ type: "job", command: "pause" })).to.equal("PAUSE");
		expect(createControlCommand({ type: "job", command: "resume" })).to.equal("RESUME");
		expect(createControlCommand({ type: "job", command: "cancel" })).to.equal("CANCEL_PRINT");
	});

	it("retains the firmware and print-phase safety gates", () => {
		const checks = [
			["standby", false, [false, false, false]],
			["printing", false, [true, false, true]],
			["paused", true, [false, true, true]],
		] as const;
		for (const [state, is_paused, allowed] of checks) {
			const status = { print_stats: { state }, pause_resume: { is_paused } };
			for (const [index, command] of (["pause", "resume", "cancel"] as const).entries()) {
				const action = { type: "job", command } as const;
				expect(checkControlSafety(action, status, "paxx12").ok).to.equal(allowed[index]);
				for (const mode of ["auto", "original"] as const) {
					expect(checkControlSafety(action, status, mode).ok).to.be.false;
				}
			}
		}
	});
});
