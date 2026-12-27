import { expect } from "chai";
import { describe, it } from "mocha";
import { readTemperatureCache } from "./temperature-cache";

describe("Moonraker temperature cache", () => {
	it("reads the existing cache, aligns sensors and keeps unavailable measurements as gaps", async () => {
		const originalFetch = globalThis.fetch;
		let url = "";
		try {
			globalThis.fetch = input => {
				url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
				return Promise.resolve(
					Response.json({
						result: {
							extruder: { temperatures: Array.from({ length: 31 }, (_, i) => i + 20) },
							heater_bed: { temperatures: [...Array(20).fill(60), null] },
							"temperature_sensor cavity": { temperatures: [35] },
						},
					}),
				);
			};
			const cache = await readTemperatureCache("printer.example", 7125, 800);
			expect(url).to.equal("http://printer.example:7125/server/temperature_store?include_monitors=true");
			expect(cache.samples).to.have.length(4);
			expect(cache.samples[0]).to.deep.equal([20, null, null, null, null, null]);
			expect(cache.samples[1][4]).to.equal(60);
			expect(cache.samples[3]).to.deep.equal([50, null, null, null, null, 35]);
		} finally {
			globalThis.fetch = originalFetch;
		}
	});

	it("bounds data and accepts an empty cache", async () => {
		const originalFetch = globalThis.fetch;
		try {
			globalThis.fetch = () => Promise.resolve(Response.json({ result: {} }));
			expect((await readTemperatureCache("printer.example", 7125, 800)).samples).to.deep.equal([]);
			globalThis.fetch = () =>
				Promise.resolve(Response.json({ result: { extruder: { temperatures: Array(5000).fill(33) } } }));
			expect((await readTemperatureCache("printer.example", 7125, 800)).samples).to.have.length(360);
		} finally {
			globalThis.fetch = originalFetch;
		}
	});
});
