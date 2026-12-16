export type ControlAction = { type: "job"; command: "pause" | "resume" | "cancel" };

export interface ControlSafetyResult {
	ok: boolean;
	reason?: string;
}

/** The adapter exposes print-job commands only. Obsolete axis buttons are never dispatched. */
export const controlActions: Readonly<Record<string, ControlAction>> = {
	"printer.control.job.pause": { type: "job", command: "pause" },
	"printer.control.job.resume": { type: "job", command: "resume" },
	"printer.control.job.cancel": { type: "job", command: "cancel" },
};

export function getControlAction(id: string): ControlAction | undefined {
	return Object.hasOwn(controlActions, id) ? controlActions[id] : undefined;
}

export function supportsControl(firmware: "auto" | "original" | "paxx12"): boolean {
	return firmware === "paxx12";
}

export function checkControlSafety(
	action: ControlAction,
	status: Record<string, unknown>,
	firmware: "auto" | "original" | "paxx12",
): ControlSafetyResult {
	if (!supportsControl(firmware)) {
		return { ok: false, reason: "Printer control is enabled only when firmware mode is explicitly set to PAXX12." };
	}
	return checkJobSafety(
		action.command,
		getString(status, "print_stats", "state"),
		getBoolean(status, "pause_resume", "is_paused"),
	);
}

export function createControlCommand(action: ControlAction): string {
	switch (action.command) {
		case "pause":
			return "PAUSE";
		case "resume":
			return "RESUME";
		case "cancel":
			return "CANCEL_PRINT";
		default:
			throw new Error("Unsupported print-control action");
	}
}

function checkJobSafety(
	command: ControlAction["command"],
	printState: string | undefined,
	isPaused: boolean | undefined,
): ControlSafetyResult {
	if (command === "pause" && printState === "printing" && !isPaused) {
		return { ok: true };
	}
	if (command === "resume" && (printState === "paused" || isPaused)) {
		return { ok: true };
	}
	if (command === "cancel" && (printState === "printing" || printState === "paused" || isPaused)) {
		return { ok: true };
	}
	return {
		ok: false,
		reason: `The ${command} command is not valid while Moonraker reports ${printState ?? "no print state"}.`,
	};
}

function getRecord(status: Record<string, unknown>, object: string): Record<string, unknown> | undefined {
	const value = status[object];
	return typeof value === "object" && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: undefined;
}

function getString(status: Record<string, unknown>, object: string, key: string): string | undefined {
	const value = getRecord(status, object)?.[key];
	return typeof value === "string" ? value : undefined;
}

function getBoolean(status: Record<string, unknown>, object: string, key: string): boolean | undefined {
	const value = getRecord(status, object)?.[key];
	return typeof value === "boolean" ? value : undefined;
}
