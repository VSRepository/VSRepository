import { VSLogLevel } from "../enums/vs-log-level.enum.js";

/**
 * ANSI escape codes used to colorize log output.
 * Kept as raw codes (instead of a dependency like chalk) since colors here
 * are a "nice to have" for local/dev usage, not a hard requirement.
 */
const ANSI = {
    reset: "\x1b[0m",
    bold: "\x1b[1m",
    dim: "\x1b[2m",
    gray: "\x1b[90m",
    cyan: "\x1b[36m",
    yellow: "\x1b[33m",
    red: "\x1b[31m",
    magenta: "\x1b[35m",
} as const;

const LEVEL_LABEL: Record<VSLogLevel, string> = {
    [VSLogLevel.DEBUG]: "DEBUG",
    [VSLogLevel.INFO]: "INFO",
    [VSLogLevel.WARN]: "WARN",
    [VSLogLevel.ERROR]: "ERROR",
    [VSLogLevel.NONE]: "never",
};

const LEVEL_COLOR: Record<VSLogLevel, string> = {
    [VSLogLevel.DEBUG]: ANSI.gray,
    [VSLogLevel.INFO]: ANSI.cyan,
    [VSLogLevel.WARN]: ANSI.yellow,
    [VSLogLevel.ERROR]: ANSI.red,
    [VSLogLevel.NONE]: "never",
};

export class VSLogger {
    private readonly useColors: boolean;

    constructor(
        private readonly logLevel: VSLogLevel,
        private readonly loggerName: string,
    ) {
        this.useColors = !process.env.NO_COLOR && !!process.stdout?.isTTY;
    }

    getLogLevel(): VSLogLevel {
        return this.logLevel;
    }

    private color(text: string, ansiColor: string): string {
        if (!this.useColors) return text;
        return `${ansiColor}${text}${ANSI.reset}`;
    }

    /** Never throws: a log can't make the operation being logged fail, nor hide its error. */
    private stringfy(obj: any): string {
        // Objects from the root to the current one: an object that is only repeated isn't a cycle
        const ancestors: object[] = [];

        const replacer = function (this: unknown, _key: string, value: unknown) {
            if (typeof value === "bigint") return `${value.toString()}n`;
            if (typeof value !== "object" || value === null) return value;

            // `this` is the object that holds the value
            while (ancestors.length > 0 && ancestors.at(-1) !== this) ancestors.pop();

            if (ancestors.includes(value)) return "[Circular]";

            const resolved =
                value instanceof Error ? { name: value.name, message: value.message, stack: value.stack } : value;

            ancestors.push(resolved);

            return resolved;
        };

        try {
            return JSON.stringify(obj, replacer, 2);
        } catch (err) {
            return `[Unserializable: ${err instanceof Error ? err.message : "unknown error"}]`;
        }
    }

    private buildPrefix(level: VSLogLevel): string {
        const timestamp = this.color(new Date().toISOString(), ANSI.dim);
        const levelLabel = this.color(`[${LEVEL_LABEL[level]}]`, `${ANSI.bold}${LEVEL_COLOR[level]}`);
        const name = this.color(`[${this.loggerName}]`, ANSI.magenta);

        return `${timestamp} ${levelLabel} ${name}`;
    }

    private log(level: VSLogLevel, text: string, obj?: any): void {
        if (this.logLevel > level) return;

        const args = [`${this.buildPrefix(level)} ${text}`];
        if (obj !== undefined) {
            args.push("\n" + this.stringfy(obj));
        }

        if (level === VSLogLevel.ERROR) {
            console.error(...args);
        } else if (level === VSLogLevel.WARN) {
            console.warn(...args);
        } else {
            console.log(...args);
        }
    }

    logDebug(text: string, obj?: any): void {
        this.log(VSLogLevel.DEBUG, text, obj);
    }

    logInfo(text: string, obj?: any): void {
        this.log(VSLogLevel.INFO, text, obj);
    }

    logWarn(text: string, obj?: any): void {
        this.log(VSLogLevel.WARN, text, obj);
    }

    /** Logs at `ERROR` level. For an `Error`, only its name, message, stack and cause are logged. */
    logError(text: string, err?: unknown): void {
        if (err instanceof Error) {
            this.log(VSLogLevel.ERROR, text, {
                name: err.name,
                message: err.message,
                stack: err.stack,
                cause: err.cause,
            });
            return;
        }

        this.log(VSLogLevel.ERROR, text, err);
    }
}
