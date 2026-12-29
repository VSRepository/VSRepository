import { VSLogLevel } from "../enums/vs-log-level.enum.js";
import { VSLogger } from "./vs-logger.util.js";

describe("VSLogger", () => {
    const logger = new VSLogger(VSLogLevel.DEBUG, "TestLogger");

    /** What was logged after the text, as it was printed. */
    const logged = (obj: unknown): string => {
        const consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});

        logger.logDebug("text", obj);

        return String(consoleLog.mock.lastCall![1]).trim();
    };

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("should replace the circular references, at any level", () => {
        const user: any = { name: "Ana", posts: [{ id: 1 }] };
        user.self = user;
        user.posts[0].author = user;
        user.posts.push(user.posts);

        expect(JSON.parse(logged(user))).toEqual({
            name: "Ana",
            posts: [{ id: 1, author: "[Circular]" }, "[Circular]"],
            self: "[Circular]",
        });
    });

    it("should keep the objects that are repeated without a cycle", () => {
        const address = { city: "Rio" };

        expect(JSON.parse(logged({ a: address, b: { c: address }, list: [address, address] }))).toEqual({
            a: address,
            b: { c: address },
            list: [address, address],
        });
    });

    it("should keep the bigints, the dates and the errors", () => {
        const date = new Date("2026-12-29T00:00:00.000Z");
        const error = Object.assign(new TypeError("failed"), { extra: 1 });

        expect(JSON.parse(logged({ id: 1n, date, error, last: { id: 2n } }))).toEqual({
            id: "1n",
            date: date.toISOString(),
            error: { name: "TypeError", message: "failed", stack: error.stack },
            last: { id: "2n" },
        });
    });

    it.each<[string, object, string]>([
        [
            "a getter",
            {
                get value() {
                    throw new Error("not loaded");
                },
            },
            "[Unserializable: not loaded]",
        ],
        [
            "toJSON",
            {
                toJSON() {
                    throw "failed";
                },
            },
            "[Unserializable: unknown error]",
        ],
    ])("should not throw when %s throws", (_, obj, expected) => {
        expect(logged(obj)).toBe(expected);
    });

    it("should log an error with a circular cause", () => {
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        const cause: any = { code: "23505" };
        cause.client = { lastError: cause };

        logger.logError("findOne failed", new Error("failed", { cause }));

        const output = JSON.parse(String(consoleError.mock.lastCall![1]));

        expect(output.message).toBe("failed");
        expect(output.cause).toEqual({ code: "23505", client: { lastError: "[Circular]" } });
    });
});
