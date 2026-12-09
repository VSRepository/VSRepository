import { VSRepoError } from "../../errors/VSRepoError.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import {
    buildKeysetWhere,
    CursorOrderField,
    encodeCursor,
    invertCursorOrder,
    normalizeCursorOrder,
    resolveCursorValues,
} from "./cursor.util.js";

type Item = { id: number; name: string; createdAt: Date; owner: { name: string } };

const fields: CursorOrderField[] = [
    { field: "createdAt", direction: "desc" },
    { field: "id", direction: "asc" },
];

describe("cursor util", () => {
    describe("normalizeCursorOrder", () => {
        it("should flatten an object and an array of objects, normalizing the direction", () => {
            expect(normalizeCursorOrder<Item>({ name: "ASC", id: "desc" })).toEqual([
                { field: "name", direction: "asc" },
                { field: "id", direction: "desc" },
            ]);
            expect(normalizeCursorOrder<Item>([{ name: "DESC" }, { id: "asc" }])).toEqual([
                { field: "name", direction: "desc" },
                { field: "id", direction: "asc" },
            ]);
        });

        it("should throw without an orderBy", () => {
            expect(() => normalizeCursorOrder(undefined)).toThrow(VSRepoError);
            expect(() => normalizeCursorOrder([])).toThrow("requires an orderBy");
            expect(() => normalizeCursorOrder({})).toThrow("requires an orderBy");
        });

        it("should throw when ordering by a relation", () => {
            expect(() => normalizeCursorOrder<Item>({ owner: { name: "asc" } })).toThrow(
                "doesn't support ordering by relations",
            );
        });

        it("should throw when a field is repeated", () => {
            expect(() => normalizeCursorOrder<Item>([{ name: "asc" }, { name: "desc" }])).toThrow("more than once");
        });
    });

    describe("invertCursorOrder", () => {
        it("should invert every direction", () => {
            expect(invertCursorOrder(fields)).toEqual([{ createdAt: "asc" }, { id: "desc" }]);
        });
    });

    describe("encodeCursor / resolveCursorValues", () => {
        it("should round trip strings, numbers, booleans, dates, bigints and decimals", () => {
            const date = new Date("2026-12-08T10:00:00.000Z");
            const decimal = { toNumber: () => 1.5, decimalPlaces: () => 1, toString: () => "1.5" };
            const all: CursorOrderField[] = ["s", "n", "b", "d", "i", "x"].map(field => ({ field, direction: "asc" }));
            const item = { s: "a", n: 2, b: true, d: date, i: 10n, x: decimal };

            const values = resolveCursorValues(all, encodeCursor(all, item));

            expect(values).toEqual(["a", 2, true, date, 10n, "1.5"]);
            expect(values[3]).toBeInstanceOf(Date);
        });

        it("should generate an url safe base64 string", () => {
            const cursor = encodeCursor([{ field: "name", direction: "asc" }], { name: "???>>>~~~ção" });

            expect(cursor).toMatch(/^[A-Za-z0-9_-]+$/);
        });

        it("should throw when a field isn't in the item", () => {
            expect(() => encodeCursor(fields, { id: 1 })).toThrow("include it in the select");
        });

        it("should throw on a null value", () => {
            expect(() => encodeCursor(fields, { id: 1, createdAt: null })).toThrow("doesn't support null values");
        });

        it("should throw on invalid values", () => {
            const one: CursorOrderField[] = [{ field: "v", direction: "asc" }];

            expect(() => encodeCursor(one, { v: NaN })).toThrow("finite number");
            expect(() => encodeCursor(one, { v: new Date("x") })).toThrow("Invalid Date");
            expect(() => encodeCursor(one, { v: {} })).toThrow("Unsupported value type");
            expect(() => encodeCursor(one, { v: Symbol("s") })).toThrow("Unsupported value type");
        });

        it("should accept an object holding the values, ignoring the other keys", () => {
            const date = new Date();

            expect(resolveCursorValues(fields, { id: 3, createdAt: date, name: "x" })).toEqual([date, 3]);
        });

        it("should normalize the values of an object the same way as a string", () => {
            const decimal = { toNumber: () => 1, decimalPlaces: () => 0, toString: () => "1" };

            expect(resolveCursorValues([{ field: "x", direction: "asc" }], { x: decimal })).toEqual(["1"]);
        });

        it("should keep the exact decimal string instead of converting it to a number", () => {
            const decimal = {
                toNumber: () => 0.1,
                decimalPlaces: () => 20,
                toString: () => "0.10000000000000000001",
            };
            const one: CursorOrderField[] = [{ field: "x", direction: "asc" }];

            expect(resolveCursorValues(one, encodeCursor(one, { x: decimal }))).toEqual(["0.10000000000000000001"]);
        });

        it("should reject a numeric `$n` value", () => {
            const payload = { o: ["x:asc"], v: [{ $n: 1.5 }] };
            const cursor = Buffer.from(JSON.stringify(payload)).toString("base64url");

            expect(() => resolveCursorValues([{ field: "x", direction: "asc" }], cursor)).toThrow("Invalid cursor");
        });

        it("should throw when the object misses a field", () => {
            expect(() => resolveCursorValues(fields, { id: 3 })).toThrow("cursor.createdAt: Missing value");
        });

        it("should throw on an invalid cursor", () => {
            for (const cursor of ["", "not a cursor", Buffer.from("[]").toString("base64url")]) {
                expect(() => resolveCursorValues(fields, cursor)).toThrow(VSRepoError);
            }
            expect(() => resolveCursorValues(fields, "")).toThrow("Invalid cursor");
        });

        it("should throw on a tampered value", () => {
            const payload = { o: ["createdAt:desc", "id:asc"], v: [{ $d: "nope" }, 1] };
            const cursor = Buffer.from(JSON.stringify(payload)).toString("base64url");

            expect(() => resolveCursorValues(fields, cursor)).toThrow("Invalid cursor");
        });

        it("should throw when the cursor was made with another orderBy", () => {
            const cursor = encodeCursor(fields, { id: 1, createdAt: new Date() });
            const other: CursorOrderField[] = [
                { field: "createdAt", direction: "asc" },
                { field: "id", direction: "asc" },
            ];

            expect(() => resolveCursorValues(other, cursor)).toThrow("different orderBy");
            expect(() => resolveCursorValues([{ field: "id", direction: "asc" }], cursor)).toThrow("different orderBy");
        });

        it("should throw VSRepoErrors of the QUERY_BUILDER type", () => {
            try {
                resolveCursorValues(fields, "x");
            } catch (error) {
                expect((error as VSRepoError).type).toBe(VSRepoErrorType.QUERY_BUILDER);
            }
        });
    });

    describe("buildKeysetWhere", () => {
        it("should build a single comparison for a single field", () => {
            expect(buildKeysetWhere<Item>([{ field: "id", direction: "asc" }], [5], false)).toEqual({
                id: { gt: 5 },
            });
        });

        it("should build the OR of the comparisons, following each direction", () => {
            const date = new Date();

            expect(buildKeysetWhere<Item>(fields, [date, 5], false)).toEqual({
                OR: [{ createdAt: { lt: date } }, { createdAt: date, id: { gt: 5 } }],
            });
        });

        it("should invert the comparisons when going backward", () => {
            const date = new Date();

            expect(buildKeysetWhere<Item>(fields, [date, 5], true)).toEqual({
                OR: [{ createdAt: { gt: date } }, { createdAt: date, id: { lt: 5 } }],
            });
        });
    });
});
