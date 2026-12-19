import { expect } from "chai";
import { describe, it } from "mocha";
import { controlCavityLight, parseCavityLight } from "./light";

const connection = { host: "printer.local", port: 7125, timeoutMs: 1000 };

describe("chamber light", () => {
	it("reads white from a valid Klipper RGBW list and rejects missing or invalid values", () => {
		expect(parseCavityLight({ "led cavity_led": { color_data: [[0, 0, 0, 0]] } })).to.equal(false);
		expect(parseCavityLight({ "led cavity_led": { color_data: [[0, 0, 0, 0.6]] } })).to.equal(true);
		for (const status of [
			{},
			{ "led cavity_led": {} },
			{ "led cavity_led": { color_data: [] } },
			{ "led cavity_led": { color_data: [[0, 0, 0, 2]] } },
			{ "led cavity_led": { color_data: [[0, 0, 1]] } },
		]) {
			expect(parseCavityLight(status)).to.equal(undefined);
		}
	});

	it("detects a ready light, sends fixed commands, and requires a matching status", async () => {
		let on = false;
		const scripts: string[] = [];
		const operations = {
			getInfo: () => Promise.resolve({ state: "ready" }),
			getObjects: () => Promise.resolve(["led cavity_led"]),
			read: () => Promise.resolve(on),
			send: ({ script }: { script: string }) => {
				scripts.push(script);
				on = script.includes("WHITE=1");
				return Promise.resolve();
			},
		};
		expect(await controlCavityLight(connection, true, () => true, operations)).to.equal(true);
		expect(await controlCavityLight(connection, false, () => true, operations)).to.equal(false);
		expect(scripts).to.deep.equal([
			"SET_LED LED=cavity_led WHITE=1 SYNC=0",
			"SET_LED LED=cavity_led WHITE=0 SYNC=0",
		]);
	});

	it("never sends for invalid values, an unready or unsupported printer, or a stopped adapter", async () => {
		let sent = 0;
		const operations = {
			getInfo: () => Promise.resolve({ state: "ready" }),
			getObjects: () => Promise.resolve(["led cavity_led"]),
			read: () => Promise.resolve(false),
			send: () => {
				sent++;
				return Promise.resolve();
			},
		};
		for (const run of [
			() => controlCavityLight(connection, "true", () => true, operations),
			() => controlCavityLight(connection, true, () => false, operations),
			() =>
				controlCavityLight(connection, true, () => true, {
					...operations,
					getInfo: () => Promise.resolve({ state: "shutdown" }),
				}),
			() =>
				controlCavityLight(connection, true, () => true, {
					...operations,
					getObjects: () => Promise.resolve([]),
				}),
			() =>
				controlCavityLight(connection, true, () => true, {
					...operations,
					read: () => Promise.reject(new Error("no status")),
				}),
		]) {
			let rejected = false;
			try {
				await run();
			} catch (error) {
				rejected = error instanceof Error;
			}
			expect(rejected).to.equal(true);
		}
		expect(sent).to.equal(0);
	});

	it("rejects missing confirmation after a command", async () => {
		const operations = {
			getInfo: () => Promise.resolve({ state: "ready" }),
			getObjects: () => Promise.resolve(["led cavity_led"]),
			read: () => Promise.resolve(false),
			send: () => Promise.resolve(),
		};
		try {
			await controlCavityLight(connection, true, () => true, operations);
			expect.fail("Expected rejection");
		} catch (error) {
			expect((error as Error).message).to.contain("did not confirm");
		}
	});
});
