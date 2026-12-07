export const SEND_TO_TIMEOUT_MS = 10 * 1000;

export type SendToAnswer<T> = { result: T } | { error: string };

const PERMISSION_ERROR = "the logged in user is not allowed to send this command. Ask the user to grant the 'sendTo' permission.";

/**
 * Reads the answer of an adapter `sendTo` command.
 *
 * Adapters answer with their payload (e.g. getHistory returns `{ result, step, ... }`) or with an
 * error object. The permission error is normalized to a clear message.
 */
export function readSendToAnswer<T>(answer: unknown): SendToAnswer<T> {
    if (answer === "permissionError") {
        return { error: PERMISSION_ERROR };
    }

    if (typeof answer === "object" && answer !== null && "error" in (answer as Record<string, unknown>)) {
        const error = (answer as { error?: unknown }).error;
        if (typeof error === "string" && error.length > 0 && error !== "permissionError") {
            return { error: `the adapter reported an error: ${error}` };
        }
        if (error === "permissionError") {
            return { error: PERMISSION_ERROR };
        }
        if (error) {
            return { error: `the adapter reported an error: ${String(error)}` };
        }
    }

    return { result: answer as T };
}
