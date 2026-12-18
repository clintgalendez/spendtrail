import type { Instrumentation } from "next";
import { log } from "@/lib/log";

/** One structured log line for every unhandled server error. */
export const onRequestError: Instrumentation.onRequestError = (err, request, context) => {
  // Headers are deliberately omitted: they carry session cookies and bearer tokens.
  log.error("request failed", {
    err,
    digest: typeof err === "object" && err !== null && "digest" in err ? err.digest : undefined,
    method: request.method,
    path: request.path.split("?")[0],
    route: context.routePath,
    routeType: context.routeType,
  });
};
