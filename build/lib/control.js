"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.controlActions = void 0;
exports.getControlAction = getControlAction;
exports.supportsControl = supportsControl;
exports.checkControlSafety = checkControlSafety;
exports.createControlCommand = createControlCommand;
/** The adapter exposes print-job commands only. Obsolete axis buttons are never dispatched. */
exports.controlActions = {
    "printer.control.job.pause": { type: "job", command: "pause" },
    "printer.control.job.resume": { type: "job", command: "resume" },
    "printer.control.job.cancel": { type: "job", command: "cancel" },
};
function getControlAction(id) {
    return Object.hasOwn(exports.controlActions, id) ? exports.controlActions[id] : undefined;
}
function supportsControl(firmware) {
    return firmware === "paxx12";
}
function checkControlSafety(action, status, firmware) {
    if (!supportsControl(firmware)) {
        return { ok: false, reason: "Printer control is enabled only when firmware mode is explicitly set to PAXX12." };
    }
    return checkJobSafety(action.command, getString(status, "print_stats", "state"), getBoolean(status, "pause_resume", "is_paused"));
}
function createControlCommand(action) {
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
function checkJobSafety(command, printState, isPaused) {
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
function getRecord(status, object) {
    const value = status[object];
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? value
        : undefined;
}
function getString(status, object, key) {
    const value = getRecord(status, object)?.[key];
    return typeof value === "string" ? value : undefined;
}
function getBoolean(status, object, key) {
    const value = getRecord(status, object)?.[key];
    return typeof value === "boolean" ? value : undefined;
}
//# sourceMappingURL=control.js.map