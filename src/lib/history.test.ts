import { expect } from "chai";
import { describe, it } from "mocha";
import { readPrintHistory } from "./history";

describe("print history", () => {
	it("reads only recent completed attempts, with bounded rows and safe optional previews", async () => {
		const originalFetch = globalThis.fetch;
		const calls: Array<{ url: string; method: string }> = [];
		const thumbnails = [{ width: 128, height: 128, relative_path: ".thumbs/part.png" }];
		const raw = [
			{ job_id: "active", filename: "active.gcode", status: "in_progress" },
			{
				job_id: "done",
				filename: "folder/part.gcode",
				status: "completed",
				total_duration: 23,
				exists: true,
				metadata: { thumbnails },
			},
			{ job_id: "deleted", filename: "gone.gcode", status: "cancelled", exists: false, metadata: { thumbnails } },
			{
				job_id: "invalid-path",
				filename: "../part.gcode",
				status: "error",
				exists: true,
				metadata: { thumbnails },
			},
			...Array.from({ length: 10 }, (_, n) => ({
				job_id: `test-${n}`,
				filename: "past.gcode",
				status: "completed",
			})),
		];
		try {
			globalThis.fetch = (input, options) => {
				calls.push({
					url: typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
					method: options?.method ?? "GET",
				});
				return Promise.resolve(Response.json({ result: { jobs: raw } }));
			};
			const rows = await readPrintHistory("printer.example", 7125, 800, true);
			expect(calls).to.deep.equal([
				{ url: "http://printer.example:7125/server/history/list?limit=11&order=desc", method: "GET" },
			]);
			expect(rows).to.have.length(10);
			expect(rows[0]).to.deep.equal({
				id: "done",
				filename: "folder/part.gcode",
				status: "completed",
				durationSeconds: 23,
				previewUrl: "http://printer.example:7125/server/files/gcodes/folder/.thumbs/part.png",
			});
			expect(rows[1]).to.deep.equal({
				id: "deleted",
				filename: "gone.gcode",
				status: "cancelled",
				durationSeconds: null,
			});
			expect(rows[2].previewUrl).to.be.undefined;
			expect((await readPrintHistory("printer.example", 7125, 800, false))[0].previewUrl).to.be.undefined;
		} finally {
			globalThis.fetch = originalFetch;
		}
	});
});
