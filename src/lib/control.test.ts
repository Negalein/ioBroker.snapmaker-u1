import { expect } from "chai";
import { describe, it } from "mocha";
import {
	checkControlSafety,
	createControlCommand,
	getControlAction,
	widgetJogActions,
	DEFAULT_JOG_SPEED_MM_PER_SECOND,
	DEFAULT_JOG_STEP_MM,
	validateJogSpeed,
	validateJogStep,
} from "./control";

const safeStatus: Record<string, unknown> = {
	print_stats: { state: "standby" },
	pause_resume: { is_paused: false },
	toolhead: {
		homed_axes: "xyz",
		position: [100, 100, 100, 0],
		axis_minimum: [0, 0, 0, -10],
		axis_maximum: [200, 200, 200, 10],
	},
};

describe("printer control", () => {
	it("creates only fixed home, jog and print-control commands", () => {
		expect(createControlCommand({ type: "home" })).to.equal("G28");
		expect(createControlCommand({ type: "home", axis: "z" })).to.equal("G28 Z");
		expect(createControlCommand({ type: "job", command: "pause" })).to.equal("PAUSE");
		expect(createControlCommand({ type: "job", command: "resume" })).to.equal("RESUME");
		expect(createControlCommand({ type: "job", command: "cancel" })).to.equal("CANCEL_PRINT");
		expect(
			createControlCommand(
				{ type: "jog", axis: "x", direction: -1 },
				{ step: DEFAULT_JOG_STEP_MM, speed: DEFAULT_JOG_SPEED_MM_PER_SECOND },
			),
		).to.equal(
			[
				"SAVE_GCODE_STATE NAME=IOBROKER_JOG",
				"G91",
				"G1 X-1.000 F600",
				"M400",
				"RESTORE_GCODE_STATE NAME=IOBROKER_JOG",
			].join("\n"),
		);
	});

	it("rejects invalid jog settings", () => {
		for (const value of [0, 25.1, NaN, Infinity, "1"]) {
			expect(validateJogStep(value)).to.be.false;
		}
		for (const value of [0, 100.1, NaN, Infinity, "10"]) {
			expect(validateJogSpeed(value)).to.be.false;
		}
	});

	it("requires explicitly selected PAXX12 firmware for every control action", () => {
		for (const firmware of ["auto", "original"] as const) {
			const result = checkControlSafety({ type: "home" }, safeStatus, firmware);
			expect(result.ok).to.be.false;
			expect(result.reason).to.contain("PAXX12");
		}
	});

	it("rejects motion while a job is active and only permits matching job actions", () => {
		const printing = { ...safeStatus, print_stats: { state: "printing" } };
		expect(checkControlSafety({ type: "home" }, printing, "paxx12").ok).to.be.false;
		expect(checkControlSafety({ type: "job", command: "pause" }, printing, "paxx12").ok).to.be.true;
		expect(checkControlSafety({ type: "job", command: "resume" }, printing, "paxx12").ok).to.be.false;
		expect(checkControlSafety({ type: "job", command: "cancel" }, printing, "paxx12").ok).to.be.true;
	});

	it("permits only atomic widget distances, still enforcing homing, pause and live axis limits", () => {
		expect(widgetJogActions).to.have.length(18);
		const move = widgetJogActions.find(x => x.id.endsWith("xPositive100"))!.action;
		expect(getControlAction("printer.control.jog.widget.xPositive100")).to.deep.equal(move);
		expect(getControlAction("printer.control.jog.widget.xPositive99")).to.be.undefined;
		expect(validateJogStep(100)).to.be.false;
		expect(createControlCommand(move, { step: 1, speed: 100 })).to.contain("G1 X100.000 F600");
		expect(checkControlSafety(move, safeStatus, "paxx12").ok).to.be.true;
		expect(checkControlSafety(move, safeStatus, "original").ok).to.be.false;
		expect(checkControlSafety(move, { ...safeStatus, pause_resume: { is_paused: true } }, "paxx12").ok).to.be.false;
		expect(checkControlSafety(move, { ...safeStatus, pause_resume: undefined }, "paxx12").ok).to.be.false;
		const toolhead = safeStatus.toolhead as Record<string, unknown>;
		for (const axisStatus of [
			{ ...toolhead, position: [101, 100, 100] },
			{ ...toolhead, homed_axes: "yz" },
			{ ...toolhead, axis_maximum: undefined },
		]) {
			expect(checkControlSafety(move, { ...safeStatus, toolhead: axisStatus }, "paxx12").ok).to.be.false;
		}
	});

	it("blocks Z jogging (legacy and all widget distances) and any home action that includes Z", () => {
		const legacy = { type: "jog", axis: "z", direction: 1 } as const;
		const settings = { step: 1, speed: 10 };
		expect(checkControlSafety(legacy, safeStatus, "paxx12", settings).ok).to.be.false;
		for (const { action } of widgetJogActions.filter(({ action }) => action.axis === "z")) {
			expect(checkControlSafety(action, safeStatus, "paxx12").ok).to.be.false;
		}
		expect(checkControlSafety({ type: "home", axis: "z" }, safeStatus, "paxx12").ok).to.be.false;
		expect(checkControlSafety({ type: "home" }, safeStatus, "paxx12").ok).to.be.false;
		expect(checkControlSafety({ type: "home", axis: "x" }, safeStatus, "paxx12").ok).to.be.true;
		expect(checkControlSafety({ type: "jog", axis: "y", direction: -1 }, safeStatus, "paxx12", settings).ok).to.be
			.true;
	});

	it("requires homing and keeps jog targets within Moonraker-reported axis limits", () => {
		const jog = { step: 10, speed: 20 };
		expect(checkControlSafety({ type: "jog", axis: "x", direction: 1 }, safeStatus, "paxx12", jog).ok).to.be.true;

		const atLimit = {
			...safeStatus,
			toolhead: {
				...(safeStatus.toolhead as Record<string, unknown>),
				position: [195, 100, 100, 0],
			},
		};
		expect(checkControlSafety({ type: "jog", axis: "x", direction: 1 }, atLimit, "paxx12", jog).ok).to.be.false;

		const unhomed = {
			...safeStatus,
			toolhead: { ...(safeStatus.toolhead as Record<string, unknown>), homed_axes: "yz" },
		};
		expect(checkControlSafety({ type: "jog", axis: "x", direction: -1 }, unhomed, "paxx12", jog).ok).to.be.false;
	});
});
