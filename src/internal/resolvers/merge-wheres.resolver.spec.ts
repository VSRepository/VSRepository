import { MergeWheresResolver } from "./merge-wheres.resolver.js";

interface User {
    id: string;
    name: string;
    age: number;
    removedAt: Date | null;
}

describe("MergeWheresResolver", () => {
    let resolver: MergeWheresResolver<User>;

    beforeEach(() => {
        resolver = new MergeWheresResolver("removedAt");
    });

    it("should be defined", () => {
        expect(resolver).toBeDefined();
    });

    describe("resolve", () => {
        it("should find only active by default", () => {
            const result = resolver.resolve();

            expect(result).toEqual({ AND: [{ removedAt: null }] });
        });

        it("should find only removed", () => {
            const result = resolver.resolve("removed");

            expect(result).toEqual({ AND: [{ removedAt: { not: null } }] });
        });

        it("should find all", () => {
            const result = resolver.resolve("all");

            expect(result).toEqual({});
        });

        it("should find active", () => {
            const result = resolver.resolve("active");

            expect(result).toEqual({ AND: [{ removedAt: null }] });
        });

        it("should correctly merge the provided where", () => {
            const where = { age: { gt: 18 } };

            const result = resolver.resolve("active", where);

            expect(result).toEqual({ ...where, AND: [{ removedAt: null }] });
        });

        it("should correctly merge the provided where too", () => {
            const where = { age: { gt: 18 } };

            const result = resolver.resolve("removed", where);

            expect(result).toEqual({ ...where, AND: [{ removedAt: { not: null } }] });
        });

        it("should correctly keep the where untouched", () => {
            const where = { age: { gt: 18 } };

            const result = resolver.resolve("all", where);

            expect(result).toEqual(where);
        });

        it("should ignore the see", () => {
            const resolverWithoutSoftDelete = new MergeWheresResolver<User>();

            const where = { age: { gt: 18 } };

            const result = resolverWithoutSoftDelete.resolve("active", where);

            expect(result).toEqual(where);
        });

        it.each([{ gt: new Date() }, { not: null }, new Date(), null])(
            "should add to a filter on the softDeleteField instead of replacing it (%j)",
            removedAt => {
                const where = { age: { gt: 18 }, removedAt };

                expect(resolver.resolve("active", where)).toEqual({ ...where, AND: [{ removedAt: null }] });
                expect(resolver.resolve("removed", where)).toEqual({ ...where, AND: [{ removedAt: { not: null } }] });
            },
        );

        it("should keep the class instances of the where", () => {
            class Money {
                constructor(readonly value: number) {}
            }

            const price = new Money(1);
            const bytes = new Uint8Array([1, 2]);
            const date = new Date();
            const where = { price: { gt: price, in: [price] }, bytes, date, AND: { price } };

            const result: any = new MergeWheresResolver<any>("removedAt").resolve("active", where);

            expect(result.price.gt).toBe(price);
            expect(result.price.in[0]).toBe(price);
            expect(result.AND[0].price).toBe(price);
            expect(result.bytes).toBe(bytes);
            expect(result.date).toBe(date);
        });

        it("should keep the provided AND, whether it is an array or an object, without changing it", () => {
            const asArray = { name: "a", AND: [{ age: 1 }, { age: 2 }] };
            const asObject = { name: "a", AND: { age: 1 } };

            expect(resolver.resolve("active", asArray)).toEqual({
                name: "a",
                AND: [{ age: 1 }, { age: 2 }, { removedAt: null }],
            });
            expect(resolver.resolve("active", asObject)).toEqual({ name: "a", AND: [{ age: 1 }, { removedAt: null }] });
            expect(resolver.resolve("active", { AND: undefined })).toEqual({ AND: [{ removedAt: null }] });
            expect(asArray).toEqual({ name: "a", AND: [{ age: 1 }, { age: 2 }] });
            expect(asObject).toEqual({ name: "a", AND: { age: 1 } });
        });

        it.each(["active", "all"] as const)("should keep a field called 'constructor' (%s)", see => {
            const where = { constructor: "Ferrari", team: { _with: { constructor: { not: "Audi" } } } };

            const result: any = new MergeWheresResolver<any>("removedAt").resolve(see, where);

            expect(Object.hasOwn(result, "constructor")).toBe(true);
            expect(result).toEqual(see === "all" ? where : { ...where, AND: [{ removedAt: null }] });
            expect(where).not.toHaveProperty("AND");
        });

        it("should not replace any filter on the softDeleteField", () => {
            const where = { age: { gt: 18 }, removedAt: { gt: new Date() } };

            const result = resolver.resolve("all", where);

            expect(result).toEqual(where);
        });
    });
});
