import { didYouMean, editDistance } from "./did-you-mean.util.js";

describe("editDistance", () => {
    it("should return 0 for equal strings", () => {
        expect(editDistance("name", "name")).toBe(0);
    });

    it("should count insertions, deletions and substitutions", () => {
        expect(editDistance("name", "nam")).toBe(1);
        expect(editDistance("name", "names")).toBe(1);
        expect(editDistance("name", "nome")).toBe(1);
        expect(editDistance("kitten", "sitting")).toBe(3);
    });

    it("should count a swap of adjacent characters as one edit", () => {
        expect(editDistance("nmae", "name")).toBe(1);
        expect(editDistance("emial", "email")).toBe(1);
    });

    it("should handle empty strings", () => {
        expect(editDistance("", "abc")).toBe(3);
        expect(editDistance("abc", "")).toBe(3);
    });
});

describe("didYouMean", () => {
    const candidates = ["id", "name", "email", "createdAt"];

    it("should suggest the closest candidate", () => {
        expect(didYouMean("emial", candidates)).toBe("email");
        expect(didYouMean("nmae", candidates)).toBe("name");
        expect(didYouMean("createdAT", candidates)).toBe("createdAt");
    });

    it("should prefer a candidate that only differs by case", () => {
        expect(didYouMean("Name", ["nam", "name"])).toBe("name");
    });

    it("should return undefined when nothing is close enough", () => {
        expect(didYouMean("zzzzzz", candidates)).toBeUndefined();
        expect(didYouMean("xy", candidates)).toBeUndefined();
    });

    it("should return undefined without candidates", () => {
        expect(didYouMean("name", [])).toBeUndefined();
    });
});
