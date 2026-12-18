/**
 * The error report, sent by a plain fetch rather than a server action.
 *
 * A server action is part of the build that just broke, so the failure that most needs
 * recording is the one it cannot record. fetch with keepalive survives the reload.
 */
export function sendErrorBeacon(input: { message: string; digest?: string; path?: string; userAgent?: string }): void {
  try {
    const body = JSON.stringify({
      message: input.message,
      digest: input.digest,
      path: input.path,
      userAgent: input.userAgent ?? (typeof navigator === "undefined" ? undefined : navigator.userAgent),
    });
    void fetch("/api/error-report", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // nothing left to do: the person is already looking at the error screen
  }
}
