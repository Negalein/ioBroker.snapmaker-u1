const assert = require("node:assert/strict");
const { once } = require("node:events");
const { createServer } = require("node:http");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { tests } = require("@iobroker/testing");

tests.integration(path.join(__dirname, ".."), {
	defineAdditionalTests({ suite }) {
		suite("Printer reachability", getHarness => {
			it("tracks failed checks and recovery independently of Klipper readiness", async function () {
				this.timeout(30_000);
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
						"/printer/objects/list": { objects: [] },
						"/printer/objects/query": { status: {} },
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

					reachable = true;
					await waitFor("printer.info.unreachable", false);
					await waitFor("printer.info.ready", false);
					assert.equal((await read("info.connection")).val, true);

					reachable = false;
					await waitFor("printer.info.unreachable", true);
					assert.equal((await read("info.connection")).val, false);

					reachable = true;
					await waitFor("printer.info.unreachable", false);
					await harness.stopAdapter();
					assert.equal((await read("printer.info.unreachable")).val, true);
					assert.equal((await read("info.connection")).val, false);
				} finally {
					await new Promise(resolve => server.close(resolve));
				}
			});
		});
	},
});
