import { mediaRequest, previewUrlFromMetadata, type GcodeFileMetadata } from "./media";

const maxHistoryJobs = 10;
export const printHistoryId = "printer.history.jobs";
export const printHistoryIntervalMs = 30_000;

export interface PrintHistoryJob {
	id: string;
	filename: string;
	status: string;
	durationSeconds: number | null;
	previewUrl?: string;
}

function safeRelativePath(value: string): boolean {
	return (
		!value.includes("\\") &&
		!value.includes("\0") &&
		!value.split("/").some(part => !part || part === "." || part === "..")
	);
}

function historyThumbnails(raw: unknown): GcodeFileMetadata["thumbnails"] {
	const metadata = raw as { thumbnails?: unknown } | null | undefined;
	if (!Array.isArray(metadata?.thumbnails)) {
		return [];
	}
	return metadata.thumbnails.flatMap(rawThumbnail => {
		const t = rawThumbnail as Record<string, unknown> | null;
		return t &&
			typeof t.width === "number" &&
			Number.isFinite(t.width) &&
			t.width > 0 &&
			typeof t.height === "number" &&
			Number.isFinite(t.height) &&
			t.height > 0 &&
			typeof t.relative_path === "string" &&
			safeRelativePath(t.relative_path)
			? [{ width: t.width, height: t.height, relativePath: t.relative_path }]
			: [];
	});
}

/** Reads the newest jobs from the optional, read-only Moonraker history endpoint. */
export async function readPrintHistory(
	host: string,
	port: number,
	timeoutMs: number,
	previewEnabled: boolean,
): Promise<PrintHistoryJob[]> {
	// Allow one extra entry in case Moonraker also returns the ongoing job.
	const result = await mediaRequest(
		host,
		port,
		`/server/history/list?limit=${maxHistoryJobs + 1}&order=desc`,
		timeoutMs,
	);
	if (!Array.isArray(result.jobs)) {
		throw new Error("Invalid Moonraker history response");
	}
	const jobs: PrintHistoryJob[] = [];
	const seen = new Set<string>();
	for (const job of result.jobs) {
		const data = job as Record<string, unknown> | null;
		if (
			!data ||
			typeof data.job_id !== "string" ||
			!data.job_id.trim() ||
			typeof data.filename !== "string" ||
			!data.filename.trim() ||
			typeof data.status !== "string" ||
			!data.status.trim() ||
			data.status.trim().toLowerCase() === "in_progress" ||
			seen.has(data.job_id)
		) {
			continue;
		}
		const duration = data.total_duration;
		const entry: PrintHistoryJob = {
			id: data.job_id,
			filename: data.filename,
			status: data.status.trim().toLowerCase(),
			durationSeconds:
				typeof duration === "number" && Number.isFinite(duration) && duration >= 0 ? duration : null,
		};
		if (previewEnabled && data.exists === true && safeRelativePath(data.filename)) {
			const thumbnail = previewUrlFromMetadata(
				{ thumbnails: historyThumbnails(data.metadata) },
				host,
				port,
				data.filename,
			);
			if (thumbnail) {
				entry.previewUrl = thumbnail;
			}
		}
		seen.add(entry.id);
		jobs.push(entry);
		if (jobs.length === maxHistoryJobs) {
			break;
		}
	}
	return jobs;
}
