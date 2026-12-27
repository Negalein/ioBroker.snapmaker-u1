"use strict";
/*
 * Snapmaker U1 adapter for ioBroker.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const utils = __importStar(require("@iobroker/adapter-core"));
const spoolman_1 = require("./lib/spoolman");
const control_1 = require("./lib/control");
const config_1 = require("./lib/config");
const media_1 = require("./lib/media");
const help_1 = require("./lib/help");
const history_1 = require("./lib/history");
const temperature_cache_1 = require("./lib/temperature-cache");
const fans_1 = require("./lib/fans");
const light_1 = require("./lib/light");
const offline_1 = require("./lib/offline");
const moonraker_1 = require("./lib/moonraker");
const print_estimate_1 = require("./lib/print-estimate");
const status_1 = require("./lib/status");
const toolhead_1 = require("./lib/toolhead");
const extrusionDistanceId = "printer.control.extrusion.distance";
const extrusionSpeedId = "printer.control.extrusion.speed";
const controlStateDefinitions = [
    {
        id: light_1.cavityLightSetId,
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
        def: toolhead_1.DEFAULT_EXTRUSION_DISTANCE_MM,
        unit: "mm",
        min: toolhead_1.MIN_EXTRUSION_DISTANCE_MM,
        max: toolhead_1.MAX_EXTRUSION_DISTANCE_MM,
    },
    {
        id: extrusionSpeedId,
        name: "Manual extrusion speed",
        type: "number",
        role: "level",
        read: true,
        write: true,
        def: toolhead_1.DEFAULT_EXTRUSION_SPEED_MM_PER_SECOND,
        unit: "mm/s",
        min: toolhead_1.MIN_EXTRUSION_SPEED_MM_PER_SECOND,
        max: toolhead_1.MAX_EXTRUSION_SPEED_MM_PER_SECOND,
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
    spoolmanService;
    pollTimer;
    stopping = false;
    historyInFlight = false;
    historyNextRefresh = 0;
    historyGeneration = 0;
    temperatureCacheInFlight = false;
    temperatureCacheNextRefresh = 0;
    temperatureCacheTimer;
    temperatureCacheActive = false;
    connectionFailed = false;
    commandQueue = Promise.resolve();
    initializedMediaRoles = new Set();
    toolheadCapabilities = (0, toolhead_1.discoverToolheadCapabilities)([], {});
    toolheadCapabilitiesUpdatedAt = 0;
    discoveredTelemetryObjects = [];
    discoveredTelemetryObjectsUpdatedAt = 0;
    lightDetected = false;
    lightGeneration = 0;
    lightCommandActive = false;
    telemetryInvalidated = false;
    telemetryStatesReady = false;
    printMetadata;
    previousPrintState;
    latestPrintFilename;
    constructor(options = {}) {
        super({
            ...options,
            name: "snapmaker-u1",
        });
        this.on("ready", this.onReady.bind(this));
        this.on("message", async (obj) => {
            if (!obj.callback) {
                return;
            }
            if (obj.command === "help") {
                this.sendTo(obj.from, obj.command, (0, help_1.getHelpResponse)(), obj.callback);
                return;
            }
            if (obj.command !== "discoverCameras") {
                return;
            }
            try {
                const cameras = await (0, media_1.discoverCameras)(this.config.host, this.config.port, this.getRequestTimeoutMs());
                this.sendTo(obj.from, obj.command, (0, media_1.cameraOptions)(cameras, this.config.selectedCameras ?? []), obj.callback);
            }
            catch (error) {
                this.log.warn(`Camera discovery failed: ${String(error)}`);
                // Stored names keep selected cameras readable while Moonraker is unavailable.
                const options = [];
                for (const uid of this.config.selectedCameras ?? []) {
                    try {
                        const name = (await this.getStateAsync(`cameras.${(0, media_1.cameraObjectId)(uid)}.name`))?.val;
                        options.push({
                            label: typeof name === "string" && name.trim() ? name.trim() : `Camera ${options.length + 1}`,
                            value: uid,
                        });
                    }
                    catch {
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
            const controlAction = (0, control_1.getControlAction)(relativeId);
            const toolheadAction = (0, toolhead_1.getToolheadAction)(relativeId);
            const isExtrusionSetting = relativeId === extrusionDistanceId || relativeId === extrusionSpeedId;
            if (!fans_1.fanNames[relativeId] &&
                !controlAction &&
                !toolheadAction &&
                !isExtrusionSetting &&
                relativeId !== light_1.cavityLightSetId) {
                return;
            }
            this.commandQueue = this.commandQueue.then(async () => {
                if (this.stopping) {
                    return;
                }
                if (relativeId === light_1.cavityLightSetId) {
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
                    await (0, fans_1.setFanSpeed)(this.config.host, this.config.port, relativeId, state.val, this.getRequestTimeoutMs());
                    const status = await (0, status_1.readStatus)(this.config.host, this.config.port, this.getRequestTimeoutMs());
                    await this.updateStatusStates(status);
                    const value = (0, status_1.mapStatus)(status)[relativeId.replace("printer.", "")];
                    if (!this.stopping && value !== undefined) {
                        await this.setStateAsync(relativeId, value, true);
                    }
                }
                catch (error) {
                    this.log.warn(`Fan command failed: ${error instanceof Error ? error.message : String(error)}`);
                }
            });
        });
        this.on("unload", this.onUnload.bind(this));
    }
    /** Initializes the adapter after ioBroker has loaded the instance configuration. */
    async onReady() {
        if (this.config.spoolmanEnabled) {
            try {
                this.spoolmanService = new spoolman_1.SpoolmanService(this);
                await this.spoolmanService.initialize();
            }
            catch (error) {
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
        for (const [, , id, type, role, unit] of status_1.statusFields) {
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
        for (const [id, type, role, unit] of status_1.derivedStatusFields) {
            await this.setObjectNotExistsAsync(`printer.${id}`, {
                type: "state",
                common: { name: id, type, role, read: true, write: false, ...(unit ? { unit } : {}) },
                native: {},
            });
        }
        await this.setObjectNotExistsAsync(history_1.printHistoryId, {
            type: "state",
            common: { name: "Recent print history", type: "string", role: "json", read: true, write: false, def: "" },
            native: {},
        });
        await this.setStateAsync(history_1.printHistoryId, "", true);
        await this.setObjectNotExistsAsync(temperature_cache_1.temperatureCacheId, {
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
        await this.setStateAsync(temperature_cache_1.temperatureCacheId, "", true);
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
        for (const id of Object.keys(fans_1.fanNames)) {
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
    getRequestTimeoutMs() {
        return (0, config_1.requestTimeoutMs)(this.config.requestTimeout);
    }
    /** Returns a runtime-safe polling delay even if persisted configuration was edited outside Admin. */
    getPollIntervalMs() {
        return (0, config_1.pollIntervalMs)(this.config.pollInterval);
    }
    /** Discovers optional fans and temperature sources without enabling writes for them. */
    async refreshDiscoveredTelemetryObjects(force = false) {
        if (!force && Date.now() - this.discoveredTelemetryObjectsUpdatedAt < 60_000) {
            return;
        }
        const objects = await (0, moonraker_1.getPrinterObjects)({
            host: this.config.host,
            port: this.config.port,
            timeoutMs: this.getRequestTimeoutMs(),
        });
        this.discoveredTelemetryObjects = (0, status_1.discoverTelemetryObjects)(objects);
        this.lightDetected = objects.includes(light_1.cavityLightObject);
        this.discoveredTelemetryObjectsUpdatedAt = Date.now();
    }
    /** Retrieves static G-code metadata at most once a minute for the selected file. */
    async getCurrentPrintMetadata(filename) {
        if (!filename) {
            this.printMetadata = undefined;
            return undefined;
        }
        const now = Date.now();
        if (this.printMetadata?.filename === filename && now - this.printMetadata.fetchedAt < 60_000) {
            return this.printMetadata.metadata;
        }
        try {
            const metadata = await (0, media_1.getGcodeFileMetadata)(this.config.host, this.config.port, filename, this.getRequestTimeoutMs());
            this.printMetadata = { filename, fetchedAt: now, metadata };
            return metadata;
        }
        catch (error) {
            this.log.debug(`G-code metadata query failed: ${String(error)}`);
            this.printMetadata = { filename, fetchedAt: now };
            return undefined;
        }
    }
    /** Publishes file metadata and a live ETA independently of the preview setting. */
    async updatePrintMetadata(status) {
        const values = (0, status_1.mapStatus)(status);
        const filename = values["job.filename"];
        const metadata = await this.getCurrentPrintMetadata(typeof filename === "string" ? filename : "");
        const fileProgress = values["job.fileProgress"];
        const displayProgress = values["job.progress"];
        const progress = typeof fileProgress === "number" && fileProgress > 0
            ? fileProgress
            : typeof displayProgress === "number"
                ? displayProgress
                : undefined;
        const estimate = (0, print_estimate_1.calculatePrintEstimate)({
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
    async updateMedia(filename, metadata) {
        const write = async (id, value) => {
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
                    type: typeof value,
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
            const cameras = await (0, media_1.discoverCameras)(this.config.host, this.config.port, this.getRequestTimeoutMs());
            for (const [index, camera] of cameras.entries()) {
                if (!this.config.selectedCameras.includes(camera.uid)) {
                    continue;
                }
                const id = `cameras.${(0, media_1.cameraObjectId)(camera.uid)}`;
                const name = (0, media_1.cameraLabel)(camera, index);
                await this.setObjectNotExistsAsync(id, { type: "channel", common: { name }, native: {} });
                await this.extendObjectAsync(id, { common: { name } });
                for (const [key, value] of Object.entries({
                    name: camera.name,
                    enabled: camera.enabled,
                    streamUrl: (0, media_1.cameraUrl)(camera.stream_url, this.config.host),
                    snapshotUrl: (0, media_1.cameraUrl)(camera.snapshot_url, this.config.host),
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
        await write("printer.job.previewUrl", this.config.previewEnabled
            ? (0, media_1.previewUrlFromMetadata)(metadata, this.config.host, this.config.port, filename)
            : "");
    }
    /** Creates motion/control states and initializes values that are writable settings or buttons. */
    async initializeControlStates() {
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
            if (definition.write && definition.id !== light_1.cavityLightSetId && !(await this.getStateAsync(definition.id))) {
                await this.setStateAsync(definition.id, definition.def, true);
            }
        }
    }
    /** Cleans up adapter-owned axis objects left by older installs. No old command is subscribed. */
    async removeObsoleteAxisControls() {
        for (const [id, recursive] of [
            ["printer.control.home", true],
            ["printer.control.jog", true],
            ["printer.control.safety.homingAllowed", false],
            ["printer.control.safety.joggingAllowed", false],
            ["printer.control.safety.widgetMotionAllowed", false],
            ["printer.control.widgetMotionResult", false],
        ]) {
            try {
                if (await this.getObjectAsync(id)) {
                    await this.delObjectAsync(id, { recursive });
                }
            }
            catch (error) {
                this.log.warn(`Could not remove obsolete axis-control object ${id}: ${String(error)}`);
            }
        }
    }
    /** Reads persisted manual-extrusion settings and falls back to conservative defaults. */
    async getExtrusionSettings() {
        const [distanceState, speedState] = await Promise.all([
            this.getStateAsync(extrusionDistanceId),
            this.getStateAsync(extrusionSpeedId),
        ]);
        return {
            distance: (0, toolhead_1.validateExtrusionDistance)(distanceState?.val) ? distanceState.val : toolhead_1.DEFAULT_EXTRUSION_DISTANCE_MM,
            speed: (0, toolhead_1.validateExtrusionSpeed)(speedState?.val) ? speedState.val : toolhead_1.DEFAULT_EXTRUSION_SPEED_MM_PER_SECOND,
        };
    }
    /** Acknowledges safe extrusion settings and restores a known-safe value on invalid input. */
    async updateExtrusionSetting(id, value) {
        const isDistance = id === extrusionDistanceId;
        if ((isDistance && (0, toolhead_1.validateExtrusionDistance)(value)) || (!isDistance && (0, toolhead_1.validateExtrusionSpeed)(value))) {
            await this.setStateAsync(id, value, true);
            return;
        }
        const settings = await this.getExtrusionSettings();
        await this.setStateAsync(id, isDistance ? settings.distance : settings.speed, true);
        await this.setControlFailure(isDistance
            ? `Extrusion distance must be a number from ${toolhead_1.MIN_EXTRUSION_DISTANCE_MM} to ${toolhead_1.MAX_EXTRUSION_DISTANCE_MM} mm.`
            : `Extrusion speed must be a number from ${toolhead_1.MIN_EXTRUSION_SPEED_MM_PER_SECOND} to ${toolhead_1.MAX_EXTRUSION_SPEED_MM_PER_SECOND} mm/s.`);
    }
    /** Refreshes optional U1 capabilities from the connected Moonraker/Klipper instance. */
    async refreshToolheadCapabilities(force = false) {
        if (!force && Date.now() - this.toolheadCapabilitiesUpdatedAt < 60_000) {
            return;
        }
        const timeoutMs = this.getRequestTimeoutMs();
        const objects = await (0, moonraker_1.getPrinterObjects)({
            host: this.config.host,
            port: this.config.port,
            timeoutMs,
        });
        let settings = {};
        try {
            settings = await (0, moonraker_1.getPrinterConfiguration)({
                host: this.config.host,
                port: this.config.port,
                timeoutMs,
            });
        }
        catch (error) {
            this.log.debug(`Toolhead temperature limits are unavailable: ${String(error)}`);
        }
        this.toolheadCapabilities = (0, toolhead_1.discoverToolheadCapabilities)(objects, settings);
        this.toolheadCapabilitiesUpdatedAt = Date.now();
    }
    /** Validates, sends and acknowledges an optional capability-gated PAXX12 toolhead command. */
    async runToolheadAction(id, action, value) {
        const isTemperatureAction = action.type === "setTemperature";
        if (!isTemperatureAction && value !== true) {
            await this.setStateAsync(id, false, true);
            return;
        }
        let status;
        try {
            await this.refreshToolheadCapabilities(true);
            status = await (0, status_1.readStatus)(this.config.host, this.config.port, this.getRequestTimeoutMs(), false, true);
            const extrusion = action.type === "extrude" ? await this.getExtrusionSettings() : undefined;
            const safety = (0, toolhead_1.checkToolheadSafety)(action, status, this.config.firmware, this.toolheadCapabilities, value, extrusion);
            await this.updateToolheadSafety(status, extrusion);
            if (!safety.ok) {
                throw new Error(safety.reason ?? "Toolhead command was rejected by the safety check.");
            }
            await (0, moonraker_1.executeGcodeScript)({
                host: this.config.host,
                port: this.config.port,
                timeoutMs: this.getRequestTimeoutMs(),
                script: (0, toolhead_1.createToolheadCommand)(action, typeof value === "number" ? value : undefined, extrusion),
            });
            await this.setStateAsync("printer.control.lastCommand", id, true);
            await this.setStateAsync("printer.control.lastError", "", true);
            const updatedStatus = await (0, status_1.readStatus)(this.config.host, this.config.port, this.getRequestTimeoutMs(), false, true);
            await this.updateStatusStates(updatedStatus);
            status = updatedStatus;
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            this.log.warn(`Toolhead command ${id} rejected or failed: ${message}`);
            await this.setControlFailure(message);
        }
        finally {
            if (isTemperatureAction) {
                const observedTarget = this.getObservedToolTarget(status, action.tool);
                await this.setStateAsync(id, observedTarget ?? 0, true);
            }
            else {
                await this.setStateAsync(id, false, true);
            }
        }
    }
    /** Reads a target from a fresh status response for acknowledgement after a temperature request. */
    getObservedToolTarget(status, tool) {
        if (!status) {
            return undefined;
        }
        const object = tool === 0 ? "extruder" : `extruder${tool}`;
        const value = status[object]?.target;
        return typeof value === "number" && Number.isFinite(value) ? value : undefined;
    }
    /** Validates, sends and acknowledges a fixed printer-control command. */
    async runControlAction(id, action, value) {
        if (value !== true) {
            await this.setStateAsync(id, false, true);
            return;
        }
        try {
            const status = await (0, status_1.readStatus)(this.config.host, this.config.port, this.getRequestTimeoutMs(), false);
            const safety = (0, control_1.checkControlSafety)(action, status, this.config.firmware);
            await this.updateControlSafety(status);
            if (!safety.ok) {
                throw new Error(safety.reason ?? "Control command was rejected by the safety check.");
            }
            await (0, moonraker_1.executeGcodeScript)({
                host: this.config.host,
                port: this.config.port,
                timeoutMs: this.getRequestTimeoutMs(),
                script: (0, control_1.createControlCommand)(action),
            });
            await this.setStateAsync("printer.control.lastCommand", id, true);
            await this.setStateAsync("printer.control.lastError", "", true);
            const updatedStatus = await (0, status_1.readStatus)(this.config.host, this.config.port, this.getRequestTimeoutMs(), false);
            await this.updateStatusStates(updatedStatus);
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            this.log.warn(`Control command ${id} rejected or failed: ${message}`);
            await this.setControlFailure(message);
        }
        finally {
            await this.setStateAsync(id, false, true);
        }
    }
    /** Publishes centralized control availability from the latest Moonraker status. */
    async updateControlSafety(status) {
        const enabled = (0, control_1.supportsControl)(this.config.firmware);
        const jobControlAllowed = Object.values(control_1.controlActions).some(action => (0, control_1.checkControlSafety)(action, status, this.config.firmware).ok);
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
    async updateToolheadSafety(status, extrusion) {
        const settings = extrusion ?? (await this.getExtrusionSettings());
        const toolChangeAllowed = this.toolheadCapabilities.tools.some(tool => (0, toolhead_1.checkToolheadSafety)({ type: "changeTool", tool: tool.tool }, status, this.config.firmware, this.toolheadCapabilities).ok);
        const unloadAllowed = this.toolheadCapabilities.tools.some(tool => (0, toolhead_1.checkToolheadSafety)({ type: "unloadLane", tool: tool.tool }, status, this.config.firmware, this.toolheadCapabilities).ok);
        const temperatureControlAvailable = this.toolheadCapabilities.tools.some(tool => tool.temperatureControl);
        const extrusionAllowed = (0, toolhead_1.checkToolheadSafety)({ type: "extrude", direction: 1 }, status, this.config.firmware, this.toolheadCapabilities, undefined, settings).ok;
        const reason = this.getToolheadAvailabilityReason(status, toolChangeAllowed, unloadAllowed, temperatureControlAvailable);
        await Promise.all([
            this.setStateChangedAsync("printer.control.toolhead.capabilities.changeTool", this.toolheadCapabilities.tools.some(tool => tool.changeTool), true),
            this.setStateChangedAsync("printer.control.toolhead.capabilities.laneUnload", this.toolheadCapabilities.tools.some(tool => tool.unloadLane), true),
            this.setStateChangedAsync("printer.control.toolhead.capabilities.parkToolhead", this.toolheadCapabilities.parkToolhead, true),
            this.setStateChangedAsync("printer.control.toolhead.capabilities.detectedMacros", this.toolheadCapabilities.detectedMacros.join(", "), true),
            this.setStateChangedAsync("printer.control.toolhead.safety.toolChangeAllowed", toolChangeAllowed, true),
            this.setStateChangedAsync("printer.control.toolhead.safety.unloadAllowed", unloadAllowed, true),
            this.setStateChangedAsync("printer.control.toolhead.safety.temperatureControlAvailable", temperatureControlAvailable && (0, control_1.supportsControl)(this.config.firmware), true),
            this.setStateChangedAsync("printer.control.toolhead.safety.extrusionAllowed", extrusionAllowed, true),
            this.setStateChangedAsync("printer.control.toolhead.diagnostics.reason", reason, true),
        ]);
    }
    /** Explains whether a capability, printer state or AFC fault is holding back toolhead controls. */
    getToolheadAvailabilityReason(status, toolChangeAllowed, unloadAllowed, temperatureControlAvailable) {
        if (!(0, control_1.supportsControl)(this.config.firmware)) {
            return "Toolhead control is disabled until the firmware mode is explicitly set to PAXX12.";
        }
        const afcError = status.AFC?.error_state;
        if (afcError === true) {
            return "AFC reports an error. Resolve printer.afc.error before requesting a tool change or lane unload.";
        }
        const reportedPrintState = status.print_stats?.state;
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
    async setControlFailure(message) {
        await Promise.all([
            this.setStateAsync("printer.control.lastError", message, true),
            this.setStateAsync("printer.control.toolhead.diagnostics.lastFailure", message, true),
        ]);
    }
    /** Creates and updates optional read-only fan and temperature states discovered from Klipper. */
    async updateDiscoveredTelemetry(status) {
        for (const telemetry of (0, status_1.mapDiscoveredTelemetry)(status, this.discoveredTelemetryObjects)) {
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
    async updateLastCompletedFile(values) {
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
    async refreshCavityLight(ready) {
        if (this.lightCommandActive) {
            return;
        }
        const generation = this.lightGeneration;
        if (!ready || !this.lightDetected || !(0, control_1.supportsControl)(this.config.firmware)) {
            await this.setStateChangedAsync("printer.light.available", false, true);
            return;
        }
        try {
            const actual = await (0, light_1.readCavityLight)(this.config.host, this.config.port, this.getRequestTimeoutMs());
            if (this.stopping || this.lightCommandActive || generation !== this.lightGeneration) {
                return;
            }
            await this.setStateChangedAsync("printer.light.on", actual, true);
            if (!this.stopping && !this.lightCommandActive && generation === this.lightGeneration) {
                await this.setStateChangedAsync("printer.light.available", true, true);
            }
        }
        catch (error) {
            if (!this.stopping && !this.lightCommandActive && generation === this.lightGeneration) {
                await this.setStateChangedAsync("printer.light.available", false, true);
                this.log.debug(`Cavity light status unavailable: ${String(error)}`);
            }
        }
    }
    /** Sends a serialized light request and acknowledges only a verified printer response. */
    async runLightCommand(value) {
        const generation = ++this.lightGeneration;
        this.lightCommandActive = true;
        try {
            await this.setStateChangedAsync("printer.light.lastError", "", true);
            if (!(0, control_1.supportsControl)(this.config.firmware)) {
                throw new Error("Chamber light control requires PAXX12 firmware mode");
            }
            const actual = await (0, light_1.controlCavityLight)({ host: this.config.host, port: this.config.port, timeoutMs: this.getRequestTimeoutMs() }, value, () => !this.stopping && generation === this.lightGeneration);
            if (this.stopping || generation !== this.lightGeneration) {
                return;
            }
            await this.setStateChangedAsync("printer.light.on", actual, true);
            await this.setStateAsync(light_1.cavityLightSetId, actual, true);
            await this.setStateChangedAsync("printer.light.available", true, true);
        }
        catch (error) {
            if (!this.stopping && generation === this.lightGeneration) {
                const message = error instanceof Error ? error.message : String(error);
                await this.setStateChangedAsync("printer.light.available", false, true);
                await this.setStateAsync("printer.light.lastError", message, true);
                this.log.warn(`Chamber light command failed: ${message}`);
            }
        }
        finally {
            this.lightCommandActive = false;
        }
    }
    /** Maps polling or post-command Moonraker state into ioBroker states. */
    async updateStatusStates(status) {
        this.spoolmanService?.request(status);
        const values = (0, status_1.mapStatus)(status);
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
    async updatePrintHistory() {
        if (this.stopping || this.historyInFlight || Date.now() < this.historyNextRefresh) {
            return;
        }
        this.historyInFlight = true;
        this.historyNextRefresh = Date.now() + history_1.printHistoryIntervalMs;
        const generation = this.historyGeneration;
        try {
            const jobs = await (0, history_1.readPrintHistory)(this.config.host, this.config.port, this.getRequestTimeoutMs(), this.config.previewEnabled);
            if (!this.stopping && generation === this.historyGeneration) {
                await this.setStateChangedAsync(history_1.printHistoryId, JSON.stringify(jobs), true);
            }
        }
        catch (error) {
            if (!this.stopping && generation === this.historyGeneration) {
                this.log.debug(`Optional print history unavailable: ${String(error)}`);
                try {
                    await this.setStateChangedAsync(history_1.printHistoryId, "", true);
                }
                catch (stateError) {
                    this.log.debug(`Could not clear print history: ${String(stateError)}`);
                }
            }
        }
        finally {
            this.historyInFlight = false;
        }
    }
    /** Publishes a bounded snapshot of Moonraker's existing in-memory temperature cache. */
    async updateTemperatureCache() {
        if (this.stopping || this.temperatureCacheInFlight || Date.now() < this.temperatureCacheNextRefresh) {
            return;
        }
        this.temperatureCacheInFlight = true;
        this.temperatureCacheNextRefresh = Date.now() + temperature_cache_1.temperatureCacheIntervalMs;
        const generation = this.historyGeneration;
        try {
            const cache = await (0, temperature_cache_1.readTemperatureCache)(this.config.host, this.config.port, this.getRequestTimeoutMs());
            if (!this.stopping && generation === this.historyGeneration) {
                await this.setStateChangedAsync(temperature_cache_1.temperatureCacheId, JSON.stringify(cache), true);
            }
        }
        catch (error) {
            if (!this.stopping && generation === this.historyGeneration) {
                this.log.debug(`Optional temperature cache unavailable: ${String(error)}`);
                await this.setStateChangedAsync(temperature_cache_1.temperatureCacheId, "", true).catch(() => undefined);
            }
        }
        finally {
            this.temperatureCacheInFlight = false;
            if (this.temperatureCacheActive && !this.stopping && !this.temperatureCacheTimer) {
                this.temperatureCacheTimer = this.setTimeout(() => {
                    this.temperatureCacheTimer = undefined;
                    void this.updateTemperatureCache();
                }, Math.max(100, this.temperatureCacheNextRefresh - Date.now()));
            }
        }
    }
    /** Marks read-only live values unavailable without changing writable settings or historical data. */
    async invalidateLiveTelemetry() {
        if (!this.telemetryStatesReady || this.telemetryInvalidated) {
            return;
        }
        try {
            const states = await Promise.all(["printer.fans.*", "printer.sensors.*", "printer.job.previewUrl"].map(pattern => this.getStatesAsync(pattern)));
            const ids = (0, offline_1.offlineTelemetryIds)(this.namespace, states.flatMap(group => Object.keys(group ?? {})));
            await Promise.all(ids.map(id => this.setStateChangedAsync(id, { val: null, ack: true, q: 0x42 })));
            this.telemetryInvalidated = true;
        }
        catch (error) {
            this.log.warn(`Could not mark all offline printer values unavailable: ${String(error)}`);
        }
    }
    /** Retrieves printer metadata and schedules the next request. */
    async pollPrinter() {
        try {
            const printerInfo = await (0, moonraker_1.getPrinterInfo)({
                host: this.config.host,
                port: this.config.port,
                timeoutMs: this.getRequestTimeoutMs(),
            });
            try {
                await this.refreshDiscoveredTelemetryObjects();
            }
            catch (error) {
                this.lightDetected = false;
                this.discoveredTelemetryObjectsUpdatedAt = 0;
                this.log.debug(`Fan and sensor discovery failed: ${String(error)}`);
            }
            const status = await (0, status_1.readStatus)(this.config.host, this.config.port, this.getRequestTimeoutMs(), this.config.spoolmanEnabled, this.config.spoolmanEnabled || (0, control_1.supportsControl)(this.config.firmware), this.discoveredTelemetryObjects);
            this.telemetryInvalidated = false;
            if (this.stopping) {
                return;
            }
            try {
                await this.refreshToolheadCapabilities();
            }
            catch (error) {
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
            await this.setStateChangedAsync("printer.info.status", printerInfo.stateMessage ?? printerInfo.state ?? "unknown", true);
            await this.setStateChangedAsync("printer.info.klippyState", printerInfo.state ?? "", true);
            await this.setStateChangedAsync("printer.info.ready", printerInfo.state?.toLowerCase() === "ready", true);
            await this.refreshCavityLight(printerInfo.state?.toLowerCase() === "ready");
            await this.setStateChangedAsync("printer.info.lastError", "", true);
            await this.setStateChangedAsync("printer.info.lastUpdate", Date.now(), true);
            try {
                const filename = String((0, status_1.mapStatus)(status)["job.filename"] ?? "");
                const metadata = await this.updatePrintMetadata(status);
                await this.updateMedia(filename, metadata);
            }
            catch (error) {
                this.log.debug(`Media or print metadata update failed: ${String(error)}`);
            }
            if (this.connectionFailed) {
                this.log.info("Connection to Moonraker restored.");
            }
            this.connectionFailed = false;
        }
        catch (error) {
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
            await this.setStateChangedAsync(history_1.printHistoryId, "", true);
            await this.setStateChangedAsync(temperature_cache_1.temperatureCacheId, "", true);
            const message = `Could not reach Moonraker: ${error instanceof Error ? error.message : String(error)}`;
            await this.spoolmanService?.disconnect(message);
            await this.setStateChangedAsync("printer.info.ready", false, true);
            await this.setStateChangedAsync("printer.info.lastError", message, true);
            if (this.connectionFailed) {
                this.log.debug(message);
            }
            else {
                this.log.warn(message);
            }
            this.connectionFailed = true;
        }
        finally {
            this.schedulePoll();
        }
    }
    /**
     * Publishes the result of the Moonraker health check independently of Klipper readiness.
     *
     * @param connected Whether the health check succeeded.
     * @param force Write both states even when unchanged, at startup or shutdown.
     */
    async setPrinterConnection(connected, force = false) {
        if (force) {
            await this.setStateAsync("info.connection", connected, true);
            await this.setStateAsync("printer.info.unreachable", !connected, true);
        }
        else {
            await this.setStateChangedAsync("info.connection", connected, true);
            await this.setStateChangedAsync("printer.info.unreachable", !connected, true);
        }
    }
    /** Schedules the next health check with the ioBroker timer API. */
    schedulePoll() {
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
    async onUnload(callback) {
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
                this.setStateChangedAsync(history_1.printHistoryId, "", true),
                this.setStateChangedAsync(temperature_cache_1.temperatureCacheId, "", true),
                this.setStateChangedAsync("printer.light.available", false, true),
            ]);
        }
        catch (error) {
            this.log.error(`Error during unloading: ${error.message}`);
        }
        finally {
            callback();
        }
    }
}
if (require.main !== module) {
    module.exports = (options) => new SnapmakerU1(options);
}
else {
    (() => new SnapmakerU1())();
}
//# sourceMappingURL=main.js.map