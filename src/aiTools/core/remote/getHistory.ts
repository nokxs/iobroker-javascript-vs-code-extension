import { ensureRemoteConnected } from "./helpers";
import { failure, GetHistoryDto, GetHistoryInput, RemoteToolDeps, success, ToolOutcome } from "./types";

const DEFAULT_DURATION_MS = 24 * 60 * 60 * 1000;
const DEFAULT_COUNT = 200;
const MAX_COUNT = 5000;
const MIN_COUNT = 1;

const AGGREGATES = ["none", "onchange", "average", "min", "max", "total", "count"] as const;
type Aggregate = typeof AGGREGATES[number];

interface HistoryPointRaw {
    ts?: unknown;
    val?: unknown;
    value?: unknown;
    ack?: unknown;
}

interface HistoryAnswer {
    result?: unknown;
    error?: unknown;
}

/** Queries historical values of an ioBroker state via a history adapter (read-only). */
export async function getHistory(deps: RemoteToolDeps, input: GetHistoryInput): Promise<ToolOutcome<GetHistoryDto>> {
    const stateId = typeof input?.stateId === "string" ? input.stateId.trim() : "";
    if (stateId.length === 0 || /\s/.test(stateId)) {
        return failure(
            "invalid_input",
            "'stateId' must be a non empty ioBroker state id without whitespace.",
            "Use a full id like 'mqtt.1.socki.sensor.soil-moisture.31.moistureRaw'."
        );
    }

    const instance = normalizeInstance(input?.instance);
    if (!instance) {
        return failure(
            "invalid_input",
            "'instance' must be a non empty adapter instance id like 'influxdb.0' or 'history.0'.",
            "Use the history adapter instance that stores the state, for example 'influxdb.0'."
        );
    }

    const aggregate = normalizeAggregate(input?.aggregate);
    if (!aggregate) {
        return failure(
            "invalid_input",
            `'aggregate' must be one of ${AGGREGATES.join(", ")}.`,
            "Use 'none' for raw points or an aggregate like 'average' with a 'step'."
        );
    }

    const end = parseTime(input?.end, Date.now());
    if (end === undefined) {
        return failure("invalid_input", "'end' must be a Unix timestamp in milliseconds or an ISO-8601 string.", "Example: '2026-05-13T10:00:00Z' or 1760000000000.");
    }

    let start: number | undefined;
    if (input?.durationMs !== undefined && input?.start !== undefined) {
        return failure("invalid_input", "Provide either 'start' or 'durationMs', not both.", "Use 'start'/'end' for an absolute range, or 'end'+'durationMs' for a relative range.");
    }
    if (input?.durationMs !== undefined) {
        const durationMs = toFiniteNumber(input.durationMs);
        if (durationMs === undefined || durationMs < 0) {
            return failure("invalid_input", "'durationMs' must be a non-negative number of milliseconds.", "Example: 3600000 for the last hour.");
        }
        start = end - durationMs;
    } else if (input?.start !== undefined) {
        start = parseTime(input.start, NaN);
        if (start === undefined) {
            return failure("invalid_input", "'start' must be a Unix timestamp in milliseconds or an ISO-8601 string.", "Example: '2026-05-12T10:00:00Z' or 1759913600000.");
        }
    } else {
        start = end - DEFAULT_DURATION_MS;
    }

    if (start > end) {
        return failure("invalid_input", `'start' (${start}) must be less than or equal to 'end' (${end}).`, "Swap the values or adjust 'durationMs'.");
    }

    const count = clampCount(input?.count);
    const step = toOptionalNonNegativeNumber(input?.step);
    if (input?.step !== undefined && step === undefined) {
        return failure("invalid_input", "'step' must be a non-negative number of milliseconds.", "Example: 60000 for one-minute aggregation.");
    }

    const round = toOptionalInteger(input?.round);
    if (input?.round !== undefined && round === undefined) {
        return failure("invalid_input", "'round' must be an integer number of decimal places.", "Example: 2.");
    }

    const addId = input?.addId === true;

    const connectionError = ensureRemoteConnected(deps);
    if (connectionError) {
        return { ok: false, error: connectionError };
    }

    const options: Record<string, unknown> = {
        start: start,
        end: end,
        count: count,
        aggregate: aggregate,
        addId: addId
    };
    if (step !== undefined) {
        options.step = step;
    }
    if (round !== undefined) {
        options.round = round;
    }

    try {
        const raw = await deps.states.getHistory(instance, { id: stateId, options: options });
        const answer = normalizeAnswer(raw);
        if (answer.error) {
            return failure(
                "server_error",
                `Could not read history for '${stateId}' from '${instance}': ${answer.error}`,
                "Check that the state id exists, the history adapter instance is running, and that it stores this state."
            );
        }

        const points = normalizePoints(answer.result, addId);
        const limited = points.slice(0, count);
        const truncated = points.length > limited.length || limited.length === count;

        return success({
            stateId: stateId,
            instance: instance,
            start: start,
            end: end,
            aggregate: aggregate,
            countReturned: limited.length,
            truncated: truncated,
            points: limited
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return failure(
            "server_error",
            `Could not read history for '${stateId}' from '${instance}': ${message}`,
            "Check that the history adapter instance is running, that it stores this state, and that the ioBroker connection allows sendTo."
        );
    }
}

function normalizeInstance(value: unknown): string | undefined {
    if (value === undefined) {
        return "influxdb.0";
    }
    if (typeof value !== "string") {
        return undefined;
    }
    const trimmed = value.trim();
    if (trimmed.length === 0) {
        return undefined;
    }
    // Adapter instance ids look like "influxdb.0" / "history.0" / "sql.1"
    if (!/^[A-Za-z0-9_-]+\.\d+$/.test(trimmed)) {
        return undefined;
    }
    return trimmed;
}

function normalizeAggregate(value: unknown): Aggregate | undefined {
    if (value === undefined || value === null || value === "") {
        return "none";
    }
    if (typeof value !== "string") {
        return undefined;
    }
    const normalized = value.trim().toLowerCase();
    return (AGGREGATES as readonly string[]).includes(normalized) ? normalized as Aggregate : undefined;
}

function parseTime(value: unknown, fallback: number): number | undefined {
    if (value === undefined || value === null) {
        return Number.isNaN(fallback) ? undefined : fallback;
    }
    if (typeof value === "number") {
        return Number.isFinite(value) ? Math.trunc(value) : undefined;
    }
    if (typeof value === "string") {
        const trimmed = value.trim();
        if (trimmed.length === 0) {
            return undefined;
        }
        // Accept numeric strings as unix ms.
        if (/^-?\d+$/.test(trimmed)) {
            const parsed = Number(trimmed);
            return Number.isFinite(parsed) ? Math.trunc(parsed) : undefined;
        }
        const parsed = Date.parse(trimmed);
        return Number.isNaN(parsed) ? undefined : parsed;
    }
    return undefined;
}

function toFiniteNumber(value: unknown): number | undefined {
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function toOptionalNonNegativeNumber(value: unknown): number | undefined {
    const n = toFiniteNumber(value);
    if (n === undefined || n < 0) {
        return undefined;
    }
    return n;
}

function toOptionalInteger(value: unknown): number | undefined {
    const n = toFiniteNumber(value);
    if (n === undefined || !Number.isInteger(n)) {
        return undefined;
    }
    return n;
}

function clampCount(value: unknown): number {
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return DEFAULT_COUNT;
    }
    const rounded = Math.trunc(value);
    if (rounded < MIN_COUNT) {
        return MIN_COUNT;
    }
    if (rounded > MAX_COUNT) {
        return MAX_COUNT;
    }
    return rounded;
}

function normalizeAnswer(raw: unknown): { result: unknown; error?: string } {
    if (raw === null || raw === undefined) {
        return { result: [] };
    }
    if (Array.isArray(raw)) {
        return { result: raw };
    }
    if (typeof raw === "object") {
        const answer = raw as HistoryAnswer;
        if (typeof answer.error === "string" && answer.error.length > 0) {
            return { result: [], error: answer.error };
        }
        if (answer.error) {
            return { result: [], error: String(answer.error) };
        }
        // Common shape: { result: [...], step, ... } but some adapters return { result: "error" }.
        if (typeof answer.result === "string") {
            return { result: [], error: answer.result };
        }
        return { result: answer.result ?? [] };
    }
    if (typeof raw === "string") {
        return { result: [], error: raw };
    }
    return { result: [] };
}

function normalizePoints(result: unknown, addId: boolean): Array<{ ts: number; val: unknown; ack?: boolean; id?: string }> {
    if (!Array.isArray(result)) {
        return [];
    }

    const points: Array<{ ts: number; val: unknown; ack?: boolean; id?: string }> = [];
    for (const item of result) {
        if (typeof item !== "object" || item === null) {
            continue;
        }
        const point = item as HistoryPointRaw & { id?: unknown };
        const ts = toFiniteNumber(point.ts);
        if (ts === undefined) {
            continue;
        }
        const val = Object.prototype.hasOwnProperty.call(point, "val") ? point.val : point.value;
        const normalized: { ts: number; val: unknown; ack?: boolean; id?: string } = {
            ts: Math.trunc(ts),
            val: val === undefined ? null : val
        };
        if (typeof point.ack === "boolean") {
            normalized.ack = point.ack;
        }
        if (addId && typeof point.id === "string") {
            normalized.id = point.id;
        }
        points.push(normalized);
    }

    return points;
}
