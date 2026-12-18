type Level = "debug" | "info" | "warn" | "error";
type Fields = Record<string, unknown>;

// Errors have no enumerable fields, so JSON.stringify would log them as {}.
const replacer = (_key: string, value: unknown) =>
  value instanceof Error ? { name: value.name, message: value.message, stack: value.stack } : value;

function write(level: Level, msg: string, fields?: Fields) {
  const line = JSON.stringify({ level, time: new Date().toISOString(), msg, ...fields }, replacer);
  if (level === "warn" || level === "error") console.error(line);
  else console.log(line);
}

/**
 * Structured JSON-line logger. One event per line, so log drains can filter by field.
 * Convention: log IDs (client, lead, charge), never emails, names or tokens.
 */
export const log = {
  debug: (msg: string, fields?: Fields) => write("debug", msg, fields),
  info: (msg: string, fields?: Fields) => write("info", msg, fields),
  warn: (msg: string, fields?: Fields) => write("warn", msg, fields),
  error: (msg: string, fields?: Fields) => write("error", msg, fields),
};
