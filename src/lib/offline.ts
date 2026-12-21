import { fanNames } from "./fans";
import { derivedStatusFields, statusFields } from "./status";

/** Read-only live states to invalidate when the printer stops responding. */
export function offlineTelemetryIds(namespace: string, existingDynamicIds: readonly string[]): string[] {
	const fixed = [
		...statusFields.map(([, , id]) => `printer.${id}`),
		...derivedStatusFields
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
		.filter(
			id =>
				/^printer\.(?:fans|sensors)\.[^.]+\.(?:speed|rpm|temperature)$/.test(id) ||
				id === "printer.job.previewUrl",
		);
	return [...new Set([...fixed, ...dynamic])].filter(id => !Object.hasOwn(fanNames, id));
}
