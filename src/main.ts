/*
 * Snapmaker U1 adapter for ioBroker.
 */

import * as utils from "@iobroker/adapter-core";
import { SpoolmanService } from "./lib/spoolman";
import {
	checkControlSafety,
	controlActions,
	createControlCommand,
	getControlAction,
	supportsControl,
	type ControlAction,
} from "./lib/control";
import { pollIntervalMs, requestTimeoutMs } from "./lib/config";
import {
	cameraObjectId,
	cameraLabel,
	cameraOptions,
	cameraUrl,
	discoverCameras,
	getGcodeFileMetadata,
	previewUrlFromMetadata,
	type GcodeFileMetadata,
} from "./lib/media";
import { getHelpResponse } from "./lib/help";
import { printHistoryId, printHistoryIntervalMs, readPrintHistory } from "./lib/history";
import { readTemperatureCache, temperatureCacheId, temperatureCacheIntervalMs } from "./lib/temperature-cache";
import { fanNames, setFanSpeed } from "./lib/fans";
import { cavityLightObject, cavityLightSetId, controlCavityLight, readCavityLight } from "./lib/light";
import { offlineTelemetryIds } from "./lib/offline";
import { executeGcodeScript, getPrinterConfiguration, getPrinterInfo, getPrinterObjects } from "./lib/moonraker";
import { calculatePrintEstimate } from "./lib/print-estimate";
import {
	derivedStatusFields,
	discoverTelemetryObjects,
	mapDiscoveredTelemetry,
	mapStatus,
	readStatus,
	statusFields,
} from "./lib/status";
import {
	checkToolheadSafety,
	createToolheadCommand,
	DEFAULT_EXTRUSION_DISTANCE_MM,
	DEFAULT_EXTRUSION_SPEED_MM_PER_SECOND,
	discoverToolheadCapabilities,
	getToolheadAction,
	MAX_EXTRUSION_DISTANCE_MM,
	MAX_EXTRUSION_SPEED_MM_PER_SECOND,
	MIN_EXTRUSION_DISTANCE_MM,
	MIN_EXTRUSION_SPEED_MM_PER_SECOND,
	type ExtrusionSettings,
	type ToolheadAction,
	type ToolheadCapabilities,
	validateExtrusionDistance,
	validateExtrusionSpeed,
} from "./lib/toolhead";

const extrusionDistanceId = "printer.control.extrusion.distance";
const extrusionSpeedId = "printer.control.extrusion.speed";

interface ControlStateDefinition {
	id: string;
	name: string;
	type: ioBroker.CommonType;
	role: string;
	read: boolean;
	write: boolean;
	def: string | number | boolean;
	unit?: string;
	min?: number;
	max?: number;
}

const controlStateDefinitions: readonly ControlStateDefinition[] = [
	{
		id: cavityLightSetId,
		name: "Set chamber light",
		type: "boolean",
		role: "switch.light",
		read: true,
		write: true,
		def: false,
	},
	{
		id: "printer.light.on",
		name: "Reported chamber light state",
		type: "boolean",
		role: "indicator",
		read: true,
		write: false,
		def: false,
	},
	{
		id: "printer.light.available",
		name: "Chamber light available",
		type: "boolean",
		role: "indicator.reachable",
		read: true,
		write: false,
		def: false,
	},
	{
		id: "printer.light.lastError",
		name: "Last chamber light error",
		type: "string",
		role: "text",
		read: true,
		write: false,
		def: "",
	},
	{
		id: "printer.motion.position.x",
		name: "X position",
		type: "number",
		role: "value",
		read: true,
		write: false,
		def: 0,
		unit: "mm",
	},
	{
		id: "printer.motion.position.y",
		name: "Y position",
		type: "number",
		role: "value",
		read: true,
		write: false,
		def: 0,
		unit: "mm",
	},
	{
		id: "printer.motion.position.z",
		name: "Z position",
		type: "number",
		role: "value",
		read: true,
		write: false,
		def: 0,
		unit: "mm",
	},
	{
		id: "printer.control.job.pause",
		name: "Pause print",
		type: "boolean",
		role: "button",
		read: true,
		write: true,
		def: false,
	},
	{
		id: "printer.control.job.resume",
		name: "Resume print",
		type: "boolean",
		role: "button",
		read: true,
		write: true,
		def: false,
	},
	{
		id: "printer.control.job.cancel",
		name: "Cancel print",
		type: "boolean",
		role: "button",
		read: true,
		write: true,
		def: false,
	},
	{
		id: "printer.control.safety.enabled",
		name: "Control enabled for selected firmware",
		type: "boolean",
		role: "indicator",
		read: true,
		write: false,
		def: false,
	},
	{
		id: "printer.control.safety.jobControlAllowed",
		name: "A print control command is currently allowed",
		type: "boolean",
		role: "indicator",
		read: true,
		write: false,
		def: false,
	},
	{
		id: "printer.control.safety.reason",
		name: "Current control safety status",
		type: "string",
		role: "text",
		read: true,
		write: false,
		def: "",
	},
	{
		id: "printer.control.lastCommand",
		name: "Last successful control command",
		type: "string",
		role: "text",
		read: true,
		write: false,
		def: "",
	},
	{
		id: "printer.control.lastError",
		name: "Last rejected or failed control command",
		type: "string",
		role: "text",
		read: true,
		write: false,
		def: "",
	},
	{
		id: "printer.control.tools.tool0.target",
		name: "Tool E0 target temperature",
		type: "number",
		role: "level.temperature",
		read: true,
		write: true,
		def: 0,
		unit: "°C",
	},
	{
		id: "printer.control.tools.tool1.target",
		name: "Tool E1 target temperature",
		type: "number",
		role: "level.temperature",
		read: true,
		write: true,
		def: 0,
		unit: "°C",
	},
	{
		id: "printer.control.tools.tool2.target",
		name: "Tool E2 target temperature",
		type: "number",
		role: "level.temperature",
		read: true,
		write: true,
		def: 0,
		unit: "°C",
	},
	{
		id: "printer.control.tools.tool3.target",
		name: "Tool E3 target temperature",
		type: "number",
		role: "level.temperature",
		read: true,
		write: true,
		def: 0,
		unit: "°C",
	},
	{
		id: "printer.control.toolhead.change.e0",
		name: "Change and load tool E0",
		type: "boolean",
		role: "button",
		read: true,
		write: true,
		def: false,
	},
	{
		id: "printer.control.toolhead.change.e1",
		name: "Change and load tool E1",
		type: "boolean",
		role: "button",
		read: true,
		write: true,
		def: false,
	},
	{
		id: "printer.control.toolhead.change.e2",
		name: "Change and load tool E2",
		type: "boolean",
		role: "button",
		read: true,
		write: true,
		def: false,
	},
	{
		id: "printer.control.toolhead.change.e3",
		name: "Change and load tool E3",
		type: "boolean",
		role: "button",
		read: true,
		write: true,
		def: false,
	},
	{
		id: "printer.control.toolhead.unload.e0",
		name: "Unload tool E0 lane",
		type: "boolean",
		role: "button",
		read: true,
		write: true,
		def: false,
	},
	{
		id: "printer.control.toolhead.unload.e1",
		name: "Unload tool E1 lane",
		type: "boolean",
		role: "button",
		read: true,
		write: true,
		def: false,
	},
	{
		id: "printer.control.toolhead.unload.e2",
		name: "Unload tool E2 lane",
		type: "boolean",
		role: "button",
		read: true,
		write: true,
		def: false,
	},
	{
		id: "printer.control.toolhead.unload.e3",
		name: "Unload tool E3 lane",
		type: "boolean",
		role: "button",
		read: true,
		write: true,
		def: false,
	},
	{
		id: extrusionDistanceId,
		name: "Manual extrusion distance",
		type: "number",
		role: "level",
		read: true,
		write: true,
		def: DEFAULT_EXTRUSION_DISTANCE_MM,
		unit: "mm",
		min: MIN_EXTRUSION_DISTANCE_MM,
		max: MAX_EXTRUSION_DISTANCE_MM,
	},
	{
		id: extrusionSpeedId,
		name: "Manual extrusion speed",
		type: "number",
		role: "level",
		read: true,
		write: true,
		def: DEFAULT_EXTRUSION_SPEED_MM_PER_SECOND,
		unit: "mm/s",
		min: MIN_EXTRUSION_SPEED_MM_PER_SECOND,
		max: MAX_EXTRUSION_SPEED_MM_PER_SECOND,
	},
	{
		id: "printer.control.extrusion.extrude",
		name: "Extrude with active tool",
		type: "boolean",
		role: "button",
		read: true,
		write: true,
		def: false,
	},
	{
		id: "printer.control.extrusion.retract",
		name: "Retract with active tool",
		type: "boolean",
		role: "button",
		read: true,
		write: true,
		def: false,
	},
	{
		id: "printer.control.toolhead.capabilities.changeTool",
		name: "CHANGE_TOOL macro detected",
		type: "boolean",
		role: "indicator",
		read: true,
		write: false,
		def: false,
	},
	{
		id: "printer.control.toolhead.capabilities.laneUnload",
		name: "LANE_UNLOAD macro detected",
		type: "boolean",
		role: "indicator",
		read: true,
		write: false,
		def: false,
	},
	{
		id: "printer.control.toolhead.capabilities.parkToolhead",
		name: "Verified park macro detected",
		type: "boolean",
		role: "indicator",
		read: true,
		write: false,
		def: false,
	},
	{
		id: "printer.control.toolhead.capabilities.detectedMacros",
		name: "Detected Klipper macros",
		type: "string",
		role: "text",
		read: true,
		write: false,
		def: "",
	},
	{
		id: "printer.control.toolhead.safety.toolChangeAllowed",
		name: "Tool change currently allowed",
		type: "boolean",
		role: "indicator",
		read: true,
		write: false,
		def: false,
	},
	{
		id: "printer.control.toolhead.safety.unloadAllowed",
		name: "Lane unload currently allowed",
		type: "boolean",
		role: "indicator",
		read: true,
		write: false,
		def: false,
	},
	{
		id: "printer.control.toolhead.safety.temperatureControlAvailable",
		name: "Tool temperature control available",
		type: "boolean",
		role: "indicator",
		read: true,
		write: false,
		def: false,
	},
	{
		id: "printer.control.toolhead.safety.extrusionAllowed",
		name: "Manual extrusion currently allowed",
		type: "boolean",
		role: "indicator",
		read: true,
		write: false,
		def: false,
	},
	{
		id: "printer.control.toolhead.diagnostics.reason",
		name: "Toolhead control availability reason",
		type: "string",
		role: "text",
		read: true,
		write: false,
		def: "",
	},
	{
		id: "printer.control.toolhead.diagnostics.lastFailure",
		name: "Latest toolhead control failure",
		type: "string",
		role: "text",
		read: true,
		write: false,
		def: "",
	},
];

class SnapmakerU1 extends utils.Adapter {
	private spoolmanService?: SpoolmanService;
	private pollTimer?: ioBroker.Timeout;
	private stopping = false;
	private historyInFlight = false;
	private historyNextRefresh = 0;
	private historyGeneration = 0;
	private temperatureCacheInFlight = false;
	private temperatureCacheNextRefresh = 0;
	private temperatureCacheTimer?: ioBroker.Timeout;
	private temperatureCacheActive = false;
	private connectionFailed = false;
	private commandQueue: Promise<void> = Promise.resolve();
	private readonly initializedMediaRoles = new Set<string>();
	private toolheadCapabilities: ToolheadCapabilities = discoverToolheadCapabilities([], {});
	private toolheadCapabilitiesUpdatedAt = 0;
	private discoveredTelemetryObjects: string[] = [];
	private discoveredTelemetryObjectsUpdatedAt = 0;
	private lightDetected = false;
	private lightGeneration = 0;
	private lightCommandActive = false;
	private telemetryInvalidated = false;
	private telemetryStatesReady = false;
	private printMetadata?: { filename: string; fetchedAt: number; metadata?: GcodeFileMetadata };
	private previousPrintState?: string;
	private latestPrintFilename?: string;

	public constructor(options: Partial<utils.AdapterOptions> = {}) {
		super({
			...options,
			name: "snapmaker-u1",
		});
		this.on("ready", this.onReady.bind(this));
		this.on("message", async obj => {
			if (!obj.callback) {
				return;
			}
			if (obj.command === "help") {
				this.sendTo(obj.from, obj.command, getHelpResponse(), obj.callback);
				return;
			}
			if (obj.command !== "discoverCameras") {
				return;
			}
			try {
				const cameras = await discoverCameras(this.config.host, this.config.port, this.getRequestTimeoutMs());
				this.sendTo(
					obj.from,
					obj.command,
					cameraOptions(cameras, this.config.selectedCameras ?? []),
					obj.callback,
				);
			} catch (error) {
				this.log.warn(`Camera discovery failed: ${String(error)}`);
				// Stored names keep selected cameras readable while Moonraker is unavailable.
				const options: Array<{ label: string; value: string }> = [];
				for (const uid of this.config.selectedCameras ?? []) {
					try {
						const name = (await this.getStateAsync(`cameras.${cameraObjectId(uid)}.name`))?.val;
						options.push({
							label:
								typeof name === "string" && name.trim() ? name.trim() : `Camera ${options.length + 1}`,
							value: uid,
						});
					} catch {
						options.push({ label: `Camera ${options.length + 1}`, value: uid });
					}
				}
				this.sendTo(obj.from, obj.command, options, obj.callback);
			}
		});
		this.on("stateChange", (id, state) => {
			if (!state || state.ack || this.stopping) {
				return;
			}
			const relativeId = id.slice(this.namespace.length + 1);
			const controlAction = getControlAction(relativeId);
			const toolheadAction = getToolheadAction(relativeId);
			const isExtrusionSetting = relativeId === extrusionDistanceId || relativeId === extrusionSpeedId;
			if (
				!fanNames[relativeId] &&
				!controlAction &&
				!toolheadAction &&
				!isExtrusionSetting &&
				relativeId !== cavityLightSetId
			) {
				return;
			}
			this.commandQueue = this.commandQueue.then(async () => {
				if (this.stopping) {
					return;
				}
				if (relativeId === cavityLightSetId) {
					await this.runLightCommand(state.val);
					return;
				}
				if (controlAction) {
					await this.runControlAction(relativeId, controlAction, state.val);
					return;
				}
				if (isExtrusionSetting) {
					await this.updateExtrusionSetting(relativeId, state.val);
					return;
				}
				if (toolheadAction) {
					await this.runToolheadAction(relativeId, toolheadAction, state.val);
					return;
				}
				try {
					await setFanSpeed(
						this.config.host,
						this.config.port,
						relativeId,
						state.val,
						this.getRequestTimeoutMs(),
					);
					const status = await readStatus(this.config.host, this.config.port, this.getRequestTimeoutMs());
					await this.updateStatusStates(status);
					const value = mapStatus(status)[relativeId.replace("printer.", "")];
					if (!this.stopping && value !== undefined) {
						await this.setStateAsync(relativeId, value, true);
					}
				} catch (error) {
					this.log.warn(`Fan command failed: ${error instanceof Error ? error.message : String(error)}`);
				}
			});
		});
		this.on("unload", this.onUnload.bind(this));
	}

	/** Initializes the adapter after ioBroker has loaded the instance configuration. */
	private async onReady(): Promise<void> {
		if (this.config.spoolmanEnabled) {
			try {
				this.spoolmanService = new SpoolmanService(this);
				await this.spoolmanService.initialize();
			} catch (error) {
				this.log.error(`Spoolman configuration: ${String(error)}`);
			}
		}
		await this.setPrinterConnection(false, true);
		for (const channel of [
			"afc",
			"afc.lane0",
			"afc.lane1",
			"afc.lane2",
			"afc.lane3",
			"spoolman",
			"cover",
			"cover.circulation",
			"cover.exhaust",
			"job",
			"job.layer",
			"history",
			"tools",
			"bed",
			"chamber",
			"light",
			"tools.tool0",
			"tools.tool1",
			"tools.tool2",
			"tools.tool3",
			"motion",
			"motion.position",
			"fans",
			"sensors",
			"control",
			"control.job",
			"control.safety",
			"control.tools",
			"control.tools.tool0",
			"control.tools.tool1",
			"control.tools.tool2",
			"control.tools.tool3",
			"control.toolhead",
			"control.toolhead.change",
			"control.toolhead.unload",
			"control.toolhead.capabilities",
			"control.toolhead.safety",
			"control.toolhead.diagnostics",
			"control.extrusion",
		]) {
			await this.setObjectNotExistsAsync(`printer.${channel}`, {
				type: "channel",
				common: { name: channel },
				native: {},
			});
		}
		for (const [, , id, type, role, unit] of statusFields) {
			await this.setObjectNotExistsAsync(`printer.${id}`, {
				type: "state",
				common: { name: id, type, role, read: true, write: false, ...(unit ? { unit } : {}) },
				native: {},
			});
		}
		// Versions through 0.0.10 used the non-existent role "value.acceleration".
		// setObjectNotExistsAsync preserves existing object metadata, so update the
		// affected state explicitly when an installation is upgraded.
		await this.extendObjectAsync("printer.motion.maxAcceleration", { common: { role: "value" } });
		for (const [id, type, role, unit] of derivedStatusFields) {
			await this.setObjectNotExistsAsync(`printer.${id}`, {
				type: "state",
				common: { name: id, type, role, read: true, write: false, ...(unit ? { unit } : {}) },
				native: {},
			});
		}
		await this.setObjectNotExistsAsync(printHistoryId, {
			type: "state",
			common: { name: "Recent print history", type: "string", role: "json", read: true, write: false, def: "" },
			native: {},
		});
		await this.setStateAsync(printHistoryId, "", true);
		await this.setObjectNotExistsAsync(temperatureCacheId, {
			type: "state",
			common: {
				name: "Moonraker temperature cache",
				type: "string",
				role: "json",
				read: true,
				write: false,
				def: "",
			},
			native: {},
		});
		await this.setStateAsync(temperatureCacheId, "", true);
		await this.initializeControlStates();
		this.telemetryStatesReady = true;
		await this.invalidateLiveTelemetry();
		await this.setStateAsync("printer.light.available", false, true);
		await this.setStateAsync("printer.light.lastError", "", true);
		await this.removeObsoleteAxisControls();

		if (!this.config.host.trim()) {
			this.log.warn("Moonraker host is not configured. Set it in the adapter settings to connect the printer.");
			return;
		}
		for (const id of Object.keys(fanNames)) {
			await this.extendObjectAsync(id, { common: { write: true, min: 0, max: 100, role: "level.speed" } });
			this.subscribeStates(id);
		}
		for (const { id, write } of controlStateDefinitions) {
			if (write) {
				this.subscribeStates(id);
			}
		}

		await this.pollPrinter();
	}

	/** Returns a runtime-safe request timeout even if persisted configuration was edited outside Admin. */
	private getRequestTimeoutMs(): number {
		return requestTimeoutMs(this.config.requestTimeout);
	}

	/** Returns a runtime-safe polling delay even if persisted configuration was edited outside Admin. */
	private getPollIntervalMs(): number {
		return pollIntervalMs(this.config.pollInterval);
	}

	/** Discovers optional fans and temperature sources without enabling writes for them. */
	private async refreshDiscoveredTelemetryObjects(force = false): Promise<void> {
		if (!force && Date.now() - this.discoveredTelemetryObjectsUpdatedAt < 60_000) {
			return;
		}
		const objects = await getPrinterObjects({
			host: this.config.host,
			port: this.config.port,
			timeoutMs: this.getRequestTimeoutMs(),
		});
		this.discoveredTelemetryObjects = discoverTelemetryObjects(objects);
		this.lightDetected = objects.includes(cavityLightObject);
		this.discoveredTelemetryObjectsUpdatedAt = Date.now();
	}

	/** Retrieves static G-code metadata at most once a minute for the selected file. */
	private async getCurrentPrintMetadata(filename: string): Promise<GcodeFileMetadata | undefined> {
		if (!filename) {
			this.printMetadata = undefined;
			return undefined;
		}
		const now = Date.now();
		if (this.printMetadata?.filename === filename && now - this.printMetadata.fetchedAt < 60_000) {
			return this.printMetadata.metadata;
		}
		try {
			const metadata = await getGcodeFileMetadata(
				this.config.host,
				this.config.port,
				filename,
				this.getRequestTimeoutMs(),
			);
			this.printMetadata = { filename, fetchedAt: now, metadata };
			return metadata;
		} catch (error) {
			this.log.debug(`G-code metadata query failed: ${String(error)}`);
			this.printMetadata = { filename, fetchedAt: now };
			return undefined;
		}
	}

	/** Publishes file metadata and a live ETA independently of the preview setting. */
	private async updatePrintMetadata(status: Record<string, unknown>): Promise<GcodeFileMetadata | undefined> {
		const values = mapStatus(status);
		const filename = values["job.filename"];
		const metadata = await this.getCurrentPrintMetadata(typeof filename === "string" ? filename : "");
		const fileProgress = values["job.fileProgress"];
		const displayProgress = values["job.progress"];
		const progress =
			typeof fileProgress === "number" && fileProgress > 0
				? fileProgress
				: typeof displayProgress === "number"
					? displayProgress
					: undefined;
		const estimate = calculatePrintEstimate({
			printState: values["job.state"],
			printDuration: values["job.duration"],
			progressPercent: progress,
			slicerEstimatedDuration: metadata?.estimatedTime,
		});
		await Promise.all([
			this.setStateChangedAsync("printer.job.slicer", metadata?.slicer ?? "", true),
			this.setStateChangedAsync("printer.job.slicerVersion", metadata?.slicerVersion ?? "", true),
			this.setStateChangedAsync("printer.job.slicerEstimatedDuration", metadata?.estimatedTime ?? 0, true),
			this.setStateChangedAsync("printer.job.slicerRemaining", estimate.slicerRemaining ?? 0, true),
			this.setStateChangedAsync("printer.job.remaining", estimate.remaining ?? 0, true),
			this.setStateChangedAsync("printer.job.estimatedEnd", estimate.estimatedEnd ?? 0, true),
			this.setStateChangedAsync("printer.job.estimateAvailable", estimate.remaining !== undefined, true),
		]);
		return metadata;
	}

	private async updateMedia(filename: string, metadata?: GcodeFileMetadata): Promise<void> {
		const write = async (id: string, value: string | number | boolean): Promise<void> => {
			const role = id.endsWith("streamUrl")
				? "url.cam"
				: id.endsWith("snapshotUrl")
					? "link.camera"
					: id.endsWith("previewUrl")
						? "url.icon"
						: typeof value === "boolean"
							? "indicator"
							: typeof value === "number"
								? "value"
								: "text";
			await this.setObjectNotExistsAsync(id, {
				type: "state",
				common: {
					name: id,
					type: typeof value as "string" | "number" | "boolean",
					role,
					read: true,
					write: false,
				},
				native: {},
			});
			if (!this.initializedMediaRoles.has(id)) {
				await this.extendObjectAsync(id, { common: { role } });
				this.initializedMediaRoles.add(id);
			}
			if (!this.stopping) {
				await this.setStateChangedAsync(id, value, true);
			}
		};
		await this.setObjectNotExistsAsync("cameras", {
			type: "channel",
			common: { name: "Selected cameras" },
			native: {},
		});
		if (this.config.selectedCameras?.length) {
			const cameras = await discoverCameras(this.config.host, this.config.port, this.getRequestTimeoutMs());
			for (const [index, camera] of cameras.entries()) {
				if (!this.config.selectedCameras.includes(camera.uid)) {
					continue;
				}
				const id = `cameras.${cameraObjectId(camera.uid)}`;
				const name = cameraLabel(camera, index);
				await this.setObjectNotExistsAsync(id, { type: "channel", common: { name }, native: {} });
				await this.extendObjectAsync(id, { common: { name } });
				for (const [key, value] of Object.entries({
					name: camera.name,
					enabled: camera.enabled,
					streamUrl: cameraUrl(camera.stream_url, this.config.host),
					snapshotUrl: cameraUrl(camera.snapshot_url, this.config.host),
					service: camera.service,
					rotation: camera.rotation,
					flipHorizontal: camera.flip_horizontal,
					flipVertical: camera.flip_vertical,
				})) {
					if (value !== undefined) {
						await write(`${id}.${key}`, value);
					}
				}
			}
		}
		await write(
			"printer.job.previewUrl",
			this.config.previewEnabled
				? previewUrlFromMetadata(metadata, this.config.host, this.config.port, filename)
				: "",
		);
	}

	/** Creates motion/control states and initializes values that are writable settings or buttons. */
	private async initializeControlStates(): Promise<void> {
		for (const definition of controlStateDefinitions) {
			const isButton = definition.role === "button";
			await this.setObjectNotExistsAsync(definition.id, {
				type: "state",
				common: {
					name: definition.name,
					type: definition.type,
					role: definition.role,
					read: isButton ? false : definition.read,
					write: definition.write,
					def: definition.def,
					...(definition.unit ? { unit: definition.unit } : {}),
					...(definition.min === undefined ? {} : { min: definition.min }),
					...(definition.max === undefined ? {} : { max: definition.max }),
				},
				native: {},
			});
			if (isButton) {
				// Update existing installations as well as fresh objects to the documented
				// write-only ioBroker button contract.
				await this.extendObjectAsync(definition.id, { common: { read: false, write: true } });
			}
			if (definition.write && definition.id !== cavityLightSetId && !(await this.getStateAsync(definition.id))) {
				await this.setStateAsync(definition.id, definition.def, true);
			}
		}
	}

	/** Cleans up adapter-owned axis objects left by older installs. No old command is subscribed. */
	private async removeObsoleteAxisControls(): Promise<void> {
		for (const [id, recursive] of [
			["printer.control.home", true],
			["printer.control.jog", true],
			["printer.control.safety.homingAllowed", false],
			["printer.control.safety.joggingAllowed", false],
			["printer.control.safety.widgetMotionAllowed", false],
			["printer.control.widgetMotionResult", false],
		] as const) {
			try {
				if (await this.getObjectAsync(id)) {
					await this.delObjectAsync(id, { recursive });
				}
			} catch (error) {
				this.log.warn(`Could not remove obsolete axis-control object ${id}: ${String(error)}`);
			}
		}
	}

	/** Reads persisted manual-extrusion settings and falls back to conservative defaults. */
	private async getExtrusionSettings(): Promise<ExtrusionSettings> {
		const [distanceState, speedState] = await Promise.all([
			this.getStateAsync(extrusionDistanceId),
			this.getStateAsync(extrusionSpeedId),
		]);
		return {
			distance: validateExtrusionDistance(distanceState?.val) ? distanceState.val : DEFAULT_EXTRUSION_DISTANCE_MM,
			speed: validateExtrusionSpeed(speedState?.val) ? speedState.val : DEFAULT_EXTRUSION_SPEED_MM_PER_SECOND,
		};
	}

	/** Acknowledges safe extrusion settings and restores a known-safe value on invalid input. */
	private async updateExtrusionSetting(id: string, value: unknown): Promise<void> {
		const isDistance = id === extrusionDistanceId;
		if ((isDistance && validateExtrusionDistance(value)) || (!isDistance && validateExtrusionSpeed(value))) {
			await this.setStateAsync(id, value, true);
			return;
		}
		const settings = await this.getExtrusionSettings();
		await this.setStateAsync(id, isDistance ? settings.distance : settings.speed, true);
		await this.setControlFailure(
			isDistance
				? `Extrusion distance must be a number from ${MIN_EXTRUSION_DISTANCE_MM} to ${MAX_EXTRUSION_DISTANCE_MM} mm.`
				: `Extrusion speed must be a number from ${MIN_EXTRUSION_SPEED_MM_PER_SECOND} to ${MAX_EXTRUSION_SPEED_MM_PER_SECOND} mm/s.`,
		);
	}

	/** Refreshes optional U1 capabilities from the connected Moonraker/Klipper instance. */
	private async refreshToolheadCapabilities(force = false): Promise<void> {
		if (!force && Date.now() - this.toolheadCapabilitiesUpdatedAt < 60_000) {
			return;
		}
		const timeoutMs = this.getRequestTimeoutMs();
		const objects = await getPrinterObjects({
			host: this.config.host,
			port: this.config.port,
			timeoutMs,
		});
		let settings: Record<string, Record<string, unknown>> = {};
		try {
			settings = await getPrinterConfiguration({
				host: this.config.host,
				port: this.config.port,
				timeoutMs,
			});
		} catch (error) {
			this.log.debug(`Toolhead temperature limits are unavailable: ${String(error)}`);
		}
		this.toolheadCapabilities = discoverToolheadCapabilities(objects, settings);
		this.toolheadCapabilitiesUpdatedAt = Date.now();
	}

	/** Validates, sends and acknowledges an optional capability-gated PAXX12 toolhead command. */
	private async runToolheadAction(id: string, action: ToolheadAction, value: unknown): Promise<void> {
		const isTemperatureAction = action.type === "setTemperature";
		if (!isTemperatureAction && value !== true) {
			await this.setStateAsync(id, false, true);
			return;
		}
		let status: Record<string, unknown> | undefined;
		try {
			await this.refreshToolheadCapabilities(true);
			status = await readStatus(this.config.host, this.config.port, this.getRequestTimeoutMs(), false, true);
			const extrusion = action.type === "extrude" ? await this.getExtrusionSettings() : undefined;
			const safety = checkToolheadSafety(
				action,
				status,
				this.config.firmware,
				this.toolheadCapabilities,
				value,
				extrusion,
			);
			await this.updateToolheadSafety(status, extrusion);
			if (!safety.ok) {
				throw new Error(safety.reason ?? "Toolhead command was rejected by the safety check.");
			}
			await executeGcodeScript({
				host: this.config.host,
				port: this.config.port,
				timeoutMs: this.getRequestTimeoutMs(),
				script: createToolheadCommand(action, typeof value === "number" ? value : undefined, extrusion),
			});
			await this.setStateAsync("printer.control.lastCommand", id, true);
			await this.setStateAsync("printer.control.lastError", "", true);
			const updatedStatus = await readStatus(
				this.config.host,
				this.config.port,
				this.getRequestTimeoutMs(),
				false,
				true,
			);
			await this.updateStatusStates(updatedStatus);
			status = updatedStatus;
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			this.log.warn(`Toolhead command ${id} rejected or failed: ${message}`);
			await this.setControlFailure(message);
		} finally {
			if (isTemperatureAction) {
				const observedTarget = this.getObservedToolTarget(status, action.tool);
				await this.setStateAsync(id, observedTarget ?? 0, true);
			} else {
				await this.setStateAsync(id, false, true);
			}
		}
	}

	/** Reads a target from a fresh status response for acknowledgement after a temperature request. */
	private getObservedToolTarget(
		status: Record<string, unknown> | undefined,
		tool: 0 | 1 | 2 | 3,
	): number | undefined {
		if (!status) {
			return undefined;
		}
		const object = tool === 0 ? "extruder" : `extruder${tool}`;
		const value = (status[object] as Record<string, unknown> | undefined)?.target;
		return typeof value === "number" && Number.isFinite(value) ? value : undefined;
	}

	/** Validates, sends and acknowledges a fixed printer-control command. */
	private async runControlAction(id: string, action: ControlAction, value: unknown): Promise<void> {
		if (value !== true) {
			await this.setStateAsync(id, false, true);
			return;
		}
		try {
			const status = await readStatus(this.config.host, this.config.port, this.getRequestTimeoutMs(), false);
			const safety = checkControlSafety(action, status, this.config.firmware);
			await this.updateControlSafety(status);
			if (!safety.ok) {
				throw new Error(safety.reason ?? "Control command was rejected by the safety check.");
			}
			await executeGcodeScript({
				host: this.config.host,
				port: this.config.port,
				timeoutMs: this.getRequestTimeoutMs(),
				script: createControlCommand(action),
			});
			await this.setStateAsync("printer.control.lastCommand", id, true);
			await this.setStateAsync("printer.control.lastError", "", true);
			const updatedStatus = await readStatus(
				this.config.host,
				this.config.port,
				this.getRequestTimeoutMs(),
				false,
			);
			await this.updateStatusStates(updatedStatus);
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			this.log.warn(`Control command ${id} rejected or failed: ${message}`);
			await this.setControlFailure(message);
		} finally {
			await this.setStateAsync(id, false, true);
		}
	}

	/** Publishes centralized control availability from the latest Moonraker status. */
	private async updateControlSafety(status: Record<string, unknown>): Promise<void> {
		const enabled = supportsControl(this.config.firmware);
		const jobControlAllowed = Object.values(controlActions).some(
			action => checkControlSafety(action, status, this.config.firmware).ok,
		);
		const reason = enabled
			? "PAXX12 print-job control is enabled; requests are checked again before execution."
			: "Printer control is enabled only when firmware mode is explicitly set to PAXX12.";
		await Promise.all([
			this.setStateChangedAsync("printer.control.safety.enabled", enabled, true),
			this.setStateChangedAsync("printer.control.safety.jobControlAllowed", jobControlAllowed, true),
			this.setStateChangedAsync("printer.control.safety.reason", reason, true),
		]);
	}

	/** Publishes live macro detection and safety diagnostics for the optional U1 toolhead controls. */
	private async updateToolheadSafety(status: Record<string, unknown>, extrusion?: ExtrusionSettings): Promise<void> {
		const settings = extrusion ?? (await this.getExtrusionSettings());
		const toolChangeAllowed = this.toolheadCapabilities.tools.some(
			tool =>
				checkToolheadSafety(
					{ type: "changeTool", tool: tool.tool },
					status,
					this.config.firmware,
					this.toolheadCapabilities,
				).ok,
		);
		const unloadAllowed = this.toolheadCapabilities.tools.some(
			tool =>
				checkToolheadSafety(
					{ type: "unloadLane", tool: tool.tool },
					status,
					this.config.firmware,
					this.toolheadCapabilities,
				).ok,
		);
		const temperatureControlAvailable = this.toolheadCapabilities.tools.some(tool => tool.temperatureControl);
		const extrusionAllowed = checkToolheadSafety(
			{ type: "extrude", direction: 1 },
			status,
			this.config.firmware,
			this.toolheadCapabilities,
			undefined,
			settings,
		).ok;
		const reason = this.getToolheadAvailabilityReason(
			status,
			toolChangeAllowed,
			unloadAllowed,
			temperatureControlAvailable,
		);
		await Promise.all([
			this.setStateChangedAsync(
				"printer.control.toolhead.capabilities.changeTool",
				this.toolheadCapabilities.tools.some(tool => tool.changeTool),
				true,
			),
			this.setStateChangedAsync(
				"printer.control.toolhead.capabilities.laneUnload",
				this.toolheadCapabilities.tools.some(tool => tool.unloadLane),
				true,
			),
			this.setStateChangedAsync(
				"printer.control.toolhead.capabilities.parkToolhead",
				this.toolheadCapabilities.parkToolhead,
				true,
			),
			this.setStateChangedAsync(
				"printer.control.toolhead.capabilities.detectedMacros",
				this.toolheadCapabilities.detectedMacros.join(", "),
				true,
			),
			this.setStateChangedAsync("printer.control.toolhead.safety.toolChangeAllowed", toolChangeAllowed, true),
			this.setStateChangedAsync("printer.control.toolhead.safety.unloadAllowed", unloadAllowed, true),
			this.setStateChangedAsync(
				"printer.control.toolhead.safety.temperatureControlAvailable",
				temperatureControlAvailable && supportsControl(this.config.firmware),
				true,
			),
			this.setStateChangedAsync("printer.control.toolhead.safety.extrusionAllowed", extrusionAllowed, true),
			this.setStateChangedAsync("printer.control.toolhead.diagnostics.reason", reason, true),
		]);
	}

	/** Explains whether a capability, printer state or AFC fault is holding back toolhead controls. */
	private getToolheadAvailabilityReason(
		status: Record<string, unknown>,
		toolChangeAllowed: boolean,
		unloadAllowed: boolean,
		temperatureControlAvailable: boolean,
	): string {
		if (!supportsControl(this.config.firmware)) {
			return "Toolhead control is disabled until the firmware mode is explicitly set to PAXX12.";
		}
		const afcError = (status.AFC as Record<string, unknown> | undefined)?.error_state;
		if (afcError === true) {
			return "AFC reports an error. Resolve printer.afc.error before requesting a tool change or lane unload.";
		}
		const reportedPrintState = (status.print_stats as Record<string, unknown> | undefined)?.state;
		const printState = typeof reportedPrintState === "string" ? reportedPrintState : undefined;
		if (printState !== "standby" && printState !== "complete" && printState !== "cancelled") {
			return `Toolhead commands require an idle printer; Moonraker reports ${printState ?? "no print state"}.`;
		}
		if (!toolChangeAllowed && !unloadAllowed) {
			return "No confirmed CHANGE_TOOL or LANE_UNLOAD macro is available for an AFC lane on this printer.";
		}
		if (!temperatureControlAvailable) {
			return "Tool-change macros are available, but Klipper temperature limits were not detected for an individual target.";
		}
		return "Detected PAXX12/AFC capabilities are ready. Parking remains disabled because no verified parking macro is supported.";
	}

	/** Stores a visible failure message for rejected commands and invalid settings. */
	private async setControlFailure(message: string): Promise<void> {
		await Promise.all([
			this.setStateAsync("printer.control.lastError", message, true),
			this.setStateAsync("printer.control.toolhead.diagnostics.lastFailure", message, true),
		]);
	}

	/** Creates and updates optional read-only fan and temperature states discovered from Klipper. */
	private async updateDiscoveredTelemetry(status: Record<string, unknown>): Promise<void> {
		for (const telemetry of mapDiscoveredTelemetry(status, this.discoveredTelemetryObjects)) {
			const [category, objectId] = telemetry.id.split(".");
			if (!category || !objectId) {
				continue;
			}
			await this.setObjectNotExistsAsync(`printer.${category}.${objectId}`, {
				type: "channel",
				common: { name: objectId },
				native: {},
			});
			await this.setObjectNotExistsAsync(`printer.${telemetry.id}`, {
				type: "state",
				common: {
					name: telemetry.name,
					type: telemetry.type,
					role: telemetry.role,
					read: true,
					write: false,
					...(telemetry.unit ? { unit: telemetry.unit } : {}),
				},
				native: {},
			});
			await this.setStateChangedAsync(`printer.${telemetry.id}`, telemetry.value, true);
		}
	}

	/** Persists the filename only when a live print transitions to complete. */
	private async updateLastCompletedFile(values: Record<string, string | number | boolean>): Promise<void> {
		const filename = values["job.filename"];
		if (typeof filename === "string" && filename) {
			this.latestPrintFilename = filename;
		}
		const printState = values["job.state"];
		if (typeof printState !== "string") {
			return;
		}
		if (printState === "complete" && this.previousPrintState && this.previousPrintState !== "complete") {
			await this.setStateChangedAsync("printer.job.lastCompletedFile", this.latestPrintFilename ?? "", true);
		}
		this.previousPrintState = printState;
	}

	/** Updates the optional light only from a fresh, valid Klipper response. */
	private async refreshCavityLight(ready: boolean): Promise<void> {
		if (this.lightCommandActive) {
			return;
		}
		const generation = this.lightGeneration;
		if (!ready || !this.lightDetected || !supportsControl(this.config.firmware)) {
			await this.setStateChangedAsync("printer.light.available", false, true);
			return;
		}
		try {
			const actual = await readCavityLight(this.config.host, this.config.port, this.getRequestTimeoutMs());
			if (this.stopping || this.lightCommandActive || generation !== this.lightGeneration) {
				return;
			}
			await this.setStateChangedAsync("printer.light.on", actual, true);
			if (!this.stopping && !this.lightCommandActive && generation === this.lightGeneration) {
				await this.setStateChangedAsync("printer.light.available", true, true);
			}
		} catch (error) {
			if (!this.stopping && !this.lightCommandActive && generation === this.lightGeneration) {
				await this.setStateChangedAsync("printer.light.available", false, true);
				this.log.debug(`Cavity light status unavailable: ${String(error)}`);
			}
		}
	}

	/** Sends a serialized light request and acknowledges only a verified printer response. */
	private async runLightCommand(value: unknown): Promise<void> {
		const generation = ++this.lightGeneration;
		this.lightCommandActive = true;
		try {
			await this.setStateChangedAsync("printer.light.lastError", "", true);
			if (!supportsControl(this.config.firmware)) {
				throw new Error("Chamber light control requires PAXX12 firmware mode");
			}
			const actual = await controlCavityLight(
				{ host: this.config.host, port: this.config.port, timeoutMs: this.getRequestTimeoutMs() },
				value,
				() => !this.stopping && generation === this.lightGeneration,
			);
			if (this.stopping || generation !== this.lightGeneration) {
				return;
			}
			await this.setStateChangedAsync("printer.light.on", actual, true);
			await this.setStateAsync(cavityLightSetId, actual, true);
			await this.setStateChangedAsync("printer.light.available", true, true);
		} catch (error) {
			if (!this.stopping && generation === this.lightGeneration) {
				const message = error instanceof Error ? error.message : String(error);
				await this.setStateChangedAsync("printer.light.available", false, true);
				await this.setStateAsync("printer.light.lastError", message, true);
				this.log.warn(`Chamber light command failed: ${message}`);
			}
		} finally {
			this.lightCommandActive = false;
		}
	}

	/** Maps polling or post-command Moonraker state into ioBroker states. */
	private async updateStatusStates(status: Record<string, unknown>): Promise<void> {
		this.spoolmanService?.request(status);
		const values = mapStatus(status);
		for (const [id, value] of Object.entries(values)) {
			await this.setStateChangedAsync(`printer.${id}`, value, true);
		}
		for (let tool = 0; tool < 4; tool++) {
			const target = values[`tools.tool${tool}.target`];
			if (typeof target === "number") {
				await this.setStateChangedAsync(`printer.control.tools.tool${tool}.target`, target, true);
			}
		}
		await this.updateLastCompletedFile(values);
		await this.updateDiscoveredTelemetry(status);
		await this.updateControlSafety(status);
		await this.updateToolheadSafety(status);
	}

	/** Refreshes optional history without blocking telemetry or the core poll. */
	private async updatePrintHistory(): Promise<void> {
		if (this.stopping || this.historyInFlight || Date.now() < this.historyNextRefresh) {
			return;
		}
		this.historyInFlight = true;
		this.historyNextRefresh = Date.now() + printHistoryIntervalMs;
		const generation = this.historyGeneration;
		try {
			const jobs = await readPrintHistory(
				this.config.host,
				this.config.port,
				this.getRequestTimeoutMs(),
				this.config.previewEnabled,
			);
			if (!this.stopping && generation === this.historyGeneration) {
				await this.setStateChangedAsync(printHistoryId, JSON.stringify(jobs), true);
			}
		} catch (error) {
			if (!this.stopping && generation === this.historyGeneration) {
				this.log.debug(`Optional print history unavailable: ${String(error)}`);
				try {
					await this.setStateChangedAsync(printHistoryId, "", true);
				} catch (stateError) {
					this.log.debug(`Could not clear print history: ${String(stateError)}`);
				}
			}
		} finally {
			this.historyInFlight = false;
		}
	}

	/** Publishes a bounded snapshot of Moonraker's existing in-memory temperature cache. */
	private async updateTemperatureCache(): Promise<void> {
		if (this.stopping || this.temperatureCacheInFlight || Date.now() < this.temperatureCacheNextRefresh) {
			return;
		}
		this.temperatureCacheInFlight = true;
		this.temperatureCacheNextRefresh = Date.now() + temperatureCacheIntervalMs;
		const generation = this.historyGeneration;
		try {
			const cache = await readTemperatureCache(this.config.host, this.config.port, this.getRequestTimeoutMs());
			if (!this.stopping && generation === this.historyGeneration) {
				await this.setStateChangedAsync(temperatureCacheId, JSON.stringify(cache), true);
			}
		} catch (error) {
			if (!this.stopping && generation === this.historyGeneration) {
				this.log.debug(`Optional temperature cache unavailable: ${String(error)}`);
				await this.setStateChangedAsync(temperatureCacheId, "", true).catch(() => undefined);
			}
		} finally {
			this.temperatureCacheInFlight = false;
			if (this.temperatureCacheActive && !this.stopping && !this.temperatureCacheTimer) {
				this.temperatureCacheTimer = this.setTimeout(
					() => {
						this.temperatureCacheTimer = undefined;
						void this.updateTemperatureCache();
					},
					Math.max(100, this.temperatureCacheNextRefresh - Date.now()),
				);
			}
		}
	}

	/** Marks read-only live values unavailable without changing writable settings or historical data. */
	private async invalidateLiveTelemetry(): Promise<void> {
		if (!this.telemetryStatesReady || this.telemetryInvalidated) {
			return;
		}
		try {
			const states = await Promise.all(
				["printer.fans.*", "printer.sensors.*", "printer.job.previewUrl"].map(pattern =>
					this.getStatesAsync(pattern),
				),
			);
			const ids = offlineTelemetryIds(
				this.namespace,
				states.flatMap(group => Object.keys(group ?? {})),
			);
			await Promise.all(ids.map(id => this.setStateChangedAsync(id, { val: null, ack: true, q: 0x42 })));
			this.telemetryInvalidated = true;
		} catch (error) {
			this.log.warn(`Could not mark all offline printer values unavailable: ${String(error)}`);
		}
	}

	/** Retrieves printer metadata and schedules the next request. */
	private async pollPrinter(): Promise<void> {
		try {
			const printerInfo = await getPrinterInfo({
				host: this.config.host,
				port: this.config.port,
				timeoutMs: this.getRequestTimeoutMs(),
			});
			try {
				await this.refreshDiscoveredTelemetryObjects();
			} catch (error) {
				this.lightDetected = false;
				this.discoveredTelemetryObjectsUpdatedAt = 0;
				this.log.debug(`Fan and sensor discovery failed: ${String(error)}`);
			}

			const status = await readStatus(
				this.config.host,
				this.config.port,
				this.getRequestTimeoutMs(),
				this.config.spoolmanEnabled,
				this.config.spoolmanEnabled || supportsControl(this.config.firmware),
				this.discoveredTelemetryObjects,
			);
			this.telemetryInvalidated = false;
			if (this.stopping) {
				return;
			}
			try {
				await this.refreshToolheadCapabilities();
			} catch (error) {
				this.log.debug(`Toolhead capability discovery failed: ${String(error)}`);
			}
			await this.updateStatusStates(status);
			if (this.stopping) {
				return;
			}
			await this.setPrinterConnection(true);
			void this.updatePrintHistory();
			this.temperatureCacheActive = true;
			void this.updateTemperatureCache();
			await this.setStateChangedAsync("printer.info.hostname", printerInfo.hostname ?? "", true);
			await this.setStateChangedAsync("printer.info.firmware", printerInfo.softwareVersion ?? "", true);
			await this.setStateChangedAsync(
				"printer.info.status",
				printerInfo.stateMessage ?? printerInfo.state ?? "unknown",
				true,
			);
			await this.setStateChangedAsync("printer.info.klippyState", printerInfo.state ?? "", true);
			await this.setStateChangedAsync("printer.info.ready", printerInfo.state?.toLowerCase() === "ready", true);
			await this.refreshCavityLight(printerInfo.state?.toLowerCase() === "ready");
			await this.setStateChangedAsync("printer.info.lastError", "", true);
			await this.setStateChangedAsync("printer.info.lastUpdate", Date.now(), true);
			try {
				const filename = String(mapStatus(status)["job.filename"] ?? "");
				const metadata = await this.updatePrintMetadata(status);
				await this.updateMedia(filename, metadata);
			} catch (error) {
				this.log.debug(`Media or print metadata update failed: ${String(error)}`);
			}
			if (this.connectionFailed) {
				this.log.info("Connection to Moonraker restored.");
			}
			this.connectionFailed = false;
		} catch (error) {
			if (this.stopping) {
				return;
			}
			this.historyGeneration++;
			this.lightGeneration++;
			this.lightDetected = false;
			this.discoveredTelemetryObjectsUpdatedAt = 0;
			await this.setStateChangedAsync("printer.light.available", false, true);
			this.historyNextRefresh = 0;
			this.temperatureCacheNextRefresh = 0;
			this.temperatureCacheActive = false;
			if (this.temperatureCacheTimer) {
				this.clearTimeout(this.temperatureCacheTimer);
				this.temperatureCacheTimer = undefined;
			}
			await this.setPrinterConnection(false);
			await this.invalidateLiveTelemetry();
			await this.setStateChangedAsync(printHistoryId, "", true);
			await this.setStateChangedAsync(temperatureCacheId, "", true);
			const message = `Could not reach Moonraker: ${error instanceof Error ? error.message : String(error)}`;
			await this.spoolmanService?.disconnect(message);
			await this.setStateChangedAsync("printer.info.ready", false, true);
			await this.setStateChangedAsync("printer.info.lastError", message, true);
			if (this.connectionFailed) {
				this.log.debug(message);
			} else {
				this.log.warn(message);
			}
			this.connectionFailed = true;
		} finally {
			this.schedulePoll();
		}
	}

	/**
	 * Publishes the result of the Moonraker health check independently of Klipper readiness.
	 *
	 * @param connected Whether the health check succeeded.
	 * @param force Write both states even when unchanged, at startup or shutdown.
	 */
	private async setPrinterConnection(connected: boolean, force = false): Promise<void> {
		if (force) {
			await this.setStateAsync("info.connection", connected, true);
			await this.setStateAsync("printer.info.unreachable", !connected, true);
		} else {
			await this.setStateChangedAsync("info.connection", connected, true);
			await this.setStateChangedAsync("printer.info.unreachable", !connected, true);
		}
	}

	/** Schedules the next health check with the ioBroker timer API. */
	private schedulePoll(): void {
		if (this.stopping) {
			return;
		}
		if (this.pollTimer) {
			this.clearTimeout(this.pollTimer);
		}

		const intervalMs = this.getPollIntervalMs();
		this.pollTimer = this.setTimeout(() => {
			this.pollTimer = undefined;
			void this.pollPrinter();
		}, intervalMs);
	}

	/**
	 * Clears pending timers and resets the connection indicator during shutdown.
	 *
	 * @param callback
	 */
	private async onUnload(callback: () => void): Promise<void> {
		this.stopping = true;
		this.lightGeneration++;
		if (this.temperatureCacheTimer) {
			this.clearTimeout(this.temperatureCacheTimer);
			this.temperatureCacheTimer = undefined;
		}
		try {
			const spoolmanStopped = this.spoolmanService?.stop();
			if (this.pollTimer) {
				this.clearTimeout(this.pollTimer);
				this.pollTimer = undefined;
			}
			await Promise.all([
				spoolmanStopped,
				this.setPrinterConnection(false, true),
				this.invalidateLiveTelemetry(),
				this.setStateChangedAsync(printHistoryId, "", true),
				this.setStateChangedAsync(temperatureCacheId, "", true),
				this.setStateChangedAsync("printer.light.available", false, true),
			]);
		} catch (error) {
			this.log.error(`Error during unloading: ${(error as Error).message}`);
		} finally {
			callback();
		}
	}
}

if (require.main !== module) {
	module.exports = (options: Partial<utils.AdapterOptions> | undefined) => new SnapmakerU1(options);
} else {
	(() => new SnapmakerU1())();
}
