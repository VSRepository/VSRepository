import { deepMerge } from "./deep-merge.util.js";

describe("deepMerge", () => {
    it("should merge nested objects, preferring the values of the override", () => {
        const result = deepMerge<object>({ a: 1, nested: { b: 1, c: 1 } }, { a: 2, nested: { c: 2, d: 2 } });

        expect(result).toEqual({ a: 2, nested: { b: 1, c: 2, d: 2 } });
    });

    it("should keep the base value when the override is undefined, but not when it is null", () => {
        const result = deepMerge<object>(
            { a: 1, b: 1, nested: { c: 1 } },
            { a: undefined, b: null, nested: { c: undefined } },
        );

        expect(result).toEqual({ a: 1, b: null, nested: { c: 1 } });
    });

    it("should replace values that aren't plain objects", () => {
        const fn = () => 1;
        const date = new Date();

        const result = deepMerge<object>({ fn: () => 2, date: new Date(0), list: [1] }, { fn, date, list: [2] });

        expect(result).toEqual({ fn, date, list: [2] });
    });

    it("should merge a key with the name of an inherited property", () => {
        const result = deepMerge<object>({ a: 1 }, { constructor: { b: 1 } });

        expect(Object.entries(result)).toEqual([
            ["a", 1],
            ["constructor", { b: 1 }],
        ]);
    });

    it("should not change the received objects", () => {
        const base = { nested: { a: 1 } };
        const override = { nested: { a: 2 } };

        deepMerge(base, override);

        expect(base).toEqual({ nested: { a: 1 } });
        expect(override).toEqual({ nested: { a: 2 } });
    });
});
