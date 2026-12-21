"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.offlineTelemetryIds = offlineTelemetryIds;
const fans_1 = require("./fans");
const status_1 = require("./status");
/** Read-only live states to invalidate when the printer stops responding. */
function offlineTelemetryIds(namespace, existingDynamicIds) {
    const fixed = [
        ...status_1.statusFields.map(([, , id]) => `printer.${id}`),
        ...status_1.derivedStatusFields
            .filter(([id]) => id.startsWith("job.") && id !== "job.lastCompletedFile")
            .map(([id]) => `printer.${id}`),
        "printer.motion.position.x",
        "printer.motion.position.y",
        "printer.motion.position.z",
        "printer.info.status",
        "printer.info.klippyState",
        "printer.light.on",
    ];
    const prefix = `${namespace}.`;
    const dynamic = existingDynamicIds
        .map(id => (id.startsWith(prefix) ? id.slice(prefix.length) : id))
        .filter(id => /^printer\.(?:fans|sensors)\.[^.]+\.(?:speed|rpm|temperature)$/.test(id) ||
        id === "printer.job.previewUrl");
    return [...new Set([...fixed, ...dynamic])].filter(id => !Object.hasOwn(fans_1.fanNames, id));
}
//# sourceMappingURL=offline.js.map