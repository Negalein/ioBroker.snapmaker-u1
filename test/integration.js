const assert = require("node:assert/strict");
const { once } = require("node:events");
const { createServer } = require("node:http");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { tests } = require("@iobroker/testing");

tests.integration(path.join(__dirname, ".."), {
	defineAdditionalTests({ suite }) {
		suite("Printer reachability", getHarness => {
			it("clears offline telemetry, preserves controls and history, and restores fresh values", async function () {
				this.timeout(60_000);
				const harness = getHarness();
				const namespace = "snapmaker-u1.0";
				let reachable = false;
				const server = createServer((request, response) => {
					const endpoint = request.url?.split("?")[0];
					if (!reachable) {
						response.writeHead(503).end();
						return;
					}
					const results = {
						"/printer/info": { state: "startup" },
						"/printer/objects/list": { objects: ["temperature_sensor aux"] },
						"/printer/objects/query": { status: {
							heater_bed: { temperature: 30, target: 60 },
							extruder: { temperature: 31, target: 0 },
							"temperature_sensor cavity": { temperature: 32 },
							"temperature_sensor aux": { temperature: 40 },
							print_stats: { state: "standby", filename: "part.gcode", info: { current_layer: 76, total_layer: 100 } },
							toolhead: { position: [1, 2, 8.75] },
						} },
					};
					response.setHeader("Content-Type", "application/json");
					response.end(JSON.stringify({ result: results[endpoint] ?? {} }));
				});
				server.listen(0, "127.0.0.1");
				await once(server, "listening");

				const read = id => harness.states.getStateAsync(`${namespace}.${id}`);
				const waitFor = async (id, value) => {
					const deadline = Date.now() + 8_000;
					let state;
					do {
						state = await read(id);
						if (state?.val === value && state.ack) {
							return;
						}
						await delay(100);
					} while (Date.now() < deadline);
					assert.fail(`${id} did not become ${JSON.stringify(value)}; last state: ${JSON.stringify(state)}`);
				};

				try {
					await harness.changeAdapterConfig("snapmaker-u1", {
						native: { host: "127.0.0.1", port: server.address().port, pollInterval: 5 },
					});
					await harness.startAdapterAndWait();
					await waitFor("printer.info.unreachable", true);
					assert.equal((await read("info.connection")).val, false);
					await waitFor("printer.bed.temperature", null);
					assert.equal((await read("printer.bed.temperature")).q, 0x42);

					reachable = true;
					await waitFor("printer.info.unreachable", false);
					await waitFor("printer.info.ready", false);
					assert.equal((await read("info.connection")).val, true);
					for (const [id, value] of [["printer.bed.temperature", 30], ["printer.chamber.temperature", 32],
						["printer.tools.tool0.temperature", 31], ["printer.job.layer.current", 76],
						["printer.motion.position.z", 8.75], ["printer.sensors.temperature_sensor_aux.temperature", 40]]) {
						await waitFor(id, value);
					}
					assert.equal((await read("printer.bed.temperature")).q, 0);
					await harness.states.setStateAsync(`${namespace}.printer.control.extrusion.distance`, { val: 2.5, ack: true });
					await harness.states.setStateAsync(`${namespace}.printer.job.lastCompletedFile`, { val: "previous.gcode", ack: true });

					reachable = false;
					await waitFor("printer.info.unreachable", true);
					assert.equal((await read("info.connection")).val, false);
					for (const id of ["printer.bed.temperature", "printer.chamber.temperature", "printer.tools.tool0.temperature",
						"printer.job.layer.current", "printer.motion.position.z", "printer.sensors.temperature_sensor_aux.temperature"]) {
						await waitFor(id, null);
						assert.equal((await read(id)).q, 0x42);
					}
					assert.equal((await read("printer.control.extrusion.distance")).val, 2.5);
					assert.equal((await read("printer.job.lastCompletedFile")).val, "previous.gcode");

					reachable = true;
					await waitFor("printer.info.unreachable", false);
					await waitFor("printer.bed.temperature", 30);
					assert.equal((await read("printer.bed.temperature")).q, 0);
					await harness.stopAdapter();
					assert.equal((await read("printer.info.unreachable")).val, true);
					assert.equal((await read("info.connection")).val, false);
					await waitFor("printer.bed.temperature", null);
					assert.equal((await read("printer.bed.temperature")).q, 0x42);
				} finally {
					await new Promise(resolve => server.close(resolve));
				}
			});
		});
		suite("Chamber light", getHarness => {
			it("controls only a detected chamber light and verifies the reported result", async function () {
				this.timeout(30000);
				const harness = getHarness();
				const namespace = "snapmaker-u1.0";
				let on = false;
				let present = true;
				const commands = [];
				const server = createServer((request, response) => {
					const endpoint = request.url?.split("?")[0];
					response.setHeader("Content-Type", "application/json");
					if (endpoint === "/printer/gcode/script") {
						let body = "";
						request.on("data", chunk => { body += chunk; });
						request.on("end", () => {
							const { script } = JSON.parse(body);
							commands.push(script);
							on = script.includes("WHITE=1");
							response.end(JSON.stringify({ result: "ok" }));
						});
						return;
					}
					const results = {
						"/printer/info": { state: "ready" },
						"/printer/objects/list": { objects: present ? ["led cavity_led"] : [] },
						"/printer/objects/query": { status: present ? { "led cavity_led": { color_data: [[0, 0, 0, on ? 1 : 0]] } } : {} },
					};
					response.end(JSON.stringify({ result: results[endpoint] ?? {} }));
				});
				server.listen(0, "127.0.0.1");
				await once(server, "listening");
				const read = id => harness.states.getStateAsync(`${namespace}.${id}`);
				const waitFor = async (id, value) => {
					const deadline = Date.now() + 10000;
					let state;
					do {
						state = await read(id);
						if (state?.val === value && state.ack) return;
						await delay(100);
					} while (Date.now() < deadline);
					assert.fail(`${id} did not become ${JSON.stringify(value)}; last state: ${JSON.stringify(state)}`);
				};
				try {
					await harness.changeAdapterConfig("snapmaker-u1", {
						native: { host: "127.0.0.1", port: server.address().port, pollInterval: 5, firmware: "paxx12" },
					});
					await harness.startAdapterAndWait();
					await waitFor("printer.light.available", true);
					await waitFor("printer.light.on", false);
					await harness.states.setStateAsync(`${namespace}.printer.light.set`, { val: true, ack: false });
					await waitFor("printer.light.on", true);
					await waitFor("printer.light.set", true);
					assert.deepEqual(commands, ["SET_LED LED=cavity_led WHITE=1 SYNC=0"]);
					await harness.states.setStateAsync(`${namespace}.printer.light.set`, { val: false, ack: false });
					await waitFor("printer.light.on", false);
					await waitFor("printer.light.set", false);
					assert.deepEqual(commands, ["SET_LED LED=cavity_led WHITE=1 SYNC=0", "SET_LED LED=cavity_led WHITE=0 SYNC=0"]);
					present = false;
					await harness.states.setStateAsync(`${namespace}.printer.light.set`, { val: true, ack: false });
					await waitFor("printer.light.available", false);
					await waitFor("printer.light.lastError", "Cavity light is not available on this printer");
					assert.equal(commands.length, 2);
					assert.match((await read("printer.light.lastError")).val, /not available/);
					await harness.stopAdapter();
				} finally {
					await new Promise(resolve => server.close(resolve));
				}
			});
		});
	},
});
