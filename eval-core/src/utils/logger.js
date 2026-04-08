/**
 * logger.js
 * Consolidated structured logger for Edtech evaluators.
 */

const LOG_LEVELS = {
  INFO:  "INFO ",
  WARN:  "WARN ",
  ERROR: "ERROR",
  DEBUG: "DEBUG",
};

function format(level, message, ...args) {
  const timestamp = new Date().toISOString();
  const extra = args.length > 0
    ? " " + args.map((a) => (typeof a === "object" ? JSON.stringify(a) : String(a))).join(" ")
    : "";
  return `[${timestamp}] [${level}] ${message}${extra}`;
}

const logger = {
  info(message, ...args) {
    const line = format(LOG_LEVELS.INFO, message, ...args);
    console.log(line);
    return line;
  },

  warn(message, ...args) {
    const line = format(LOG_LEVELS.WARN, message, ...args);
    console.warn(line);
    return line;
  },

  error(message, ...args) {
    const line = format(LOG_LEVELS.ERROR, message, ...args);
    console.error(line);
    return line;
  },

  debug(message, ...args) {
    if (process.env.NODE_ENV === "production") return "";
    const line = format(LOG_LEVELS.DEBUG, message, ...args);
    console.log(line);
    return line;
  },

  child(context) {
    const prefix = `[${context}]`;
    return {
      info:  (msg, ...a) => logger.info(`${prefix} ${msg}`, ...a),
      warn:  (msg, ...a) => logger.warn(`${prefix} ${msg}`, ...a),
      error: (msg, ...a) => logger.error(`${prefix} ${msg}`, ...a),
      debug: (msg, ...a) => logger.debug(`${prefix} ${msg}`, ...a),
    };
  },
};

export default logger;
