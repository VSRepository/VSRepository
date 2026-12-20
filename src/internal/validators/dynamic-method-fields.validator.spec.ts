import { VSRepoEntityFields } from "../../types/adapter/vsrepo-entity-fields.type.js";
import { DynamicMethodFieldRef } from "../../types/dynamic-methods/dynamic-method-field-ref.type.js";
import { validateDynamicMethodFields } from "./dynamic-method-fields.validator.js";

const entityFields: VSRepoEntityFields = {
    scalarFields: ["id", "name", "age", "inStock"],
    relations: {
        address: { kind: "to-one", scalarFields: () => ["city", "zip"] },
        orders: { kind: "to-many", scalarFields: () => ["total", "status"] },
    },
};

const where = (name: string, extra: Partial<DynamicMethodFieldRef> = {}): DynamicMethodFieldRef => ({
    source: "where",
    name,
    ...extra,
});

const orderBy = (name: string): DynamicMethodFieldRef => ({ source: "orderBy", name });

const validate = (refs: DynamicMethodFieldRef[], fields: VSRepoEntityFields = entityFields) =>
    validateDynamicMethodFields("findByX", refs, fields);

describe("validateDynamicMethodFields", () => {
    describe("where", () => {
        it("should accept scalar fields and relations", () => {
            expect(validate([where("name"), where("age"), where("address")])).toEqual([]);
        });

        it("should report an unknown field with a suggestion", () => {
            const [problem, ...others] = validate([where("nmae")]);

            expect(others).toEqual([]);
            expect(problem).toBe("'findByX': the field 'nmae' was not found. Did you mean 'name'?");
        });

        it("should list the available fields when there is no close match", () => {
            const [problem] = validate([where("zzzzzz")]);

            expect(problem).toContain("Available: 'id', 'name', 'age', 'inStock', 'address', 'orders'.");
        });

        it("should suggest relations too", () => {
            expect(validate([where("adress")])[0]).toContain("Did you mean 'address'?");
        });

        it("should hint to use Equals when the operator was probably part of the field name", () => {
            const [problem] = validate([where("stock", { operator: { text: "In", name: "inStock" } })]);

            expect(problem).toContain("'In' was read as a modifier, but the field 'inStock' exists");
            expect(problem).toContain("'InStockEquals'");
        });

        it("should not hint when the alternative isn't a known field", () => {
            const [problem] = validate([where("stoc", { operator: { text: "In", name: "inStoc" } })]);

            expect(problem).not.toContain("Equal(s)");
            expect(problem).toContain("Available:");
        });
    });

    describe("relation modifiers", () => {
        it("should accept valid modifiers", () => {
            expect(
                validate([
                    where("address", { relationOp: "with", nestedField: "city" }),
                    where("address", { relationOp: "without" }),
                    where("orders", { relationOp: "some", nestedField: "total" }),
                    where("orders", { relationOp: "every", nestedField: "status" }),
                    where("orders", { relationOp: "none" }),
                ]),
            ).toEqual([]);
        });

        it("should report a modifier used on a scalar field", () => {
            expect(validate([where("name", { relationOp: "with", nestedField: "x" })])).toEqual([
                "'findByX': 'With' only applies to relations, but 'name' is a scalar field.",
            ]);
        });

        it("should report an unknown relation, suggesting only relations", () => {
            const [problem] = validate([where("adress", { relationOp: "with", nestedField: "city" })]);

            expect(problem).toContain("the relation 'adress' was not found.");
            expect(problem).toContain("Did you mean 'address'?");
        });

        it("should report Some/Every/None on a to-one relation", () => {
            expect(validate([where("address", { relationOp: "some", nestedField: "city" })])[0]).toContain(
                "'Some' only applies to to-many relations, but 'address' is a to-one relation",
            );
        });

        it("should report With/Without on a to-many relation", () => {
            expect(validate([where("orders", { relationOp: "without" })])[0]).toContain(
                "'Without' only applies to to-one relations, but 'orders' is a to-many relation",
            );
        });

        it("should report an unknown field of the relation", () => {
            const [problem] = validate([where("address", { relationOp: "with", nestedField: "cty" })]);

            expect(problem).toBe(
                "'findByX': the field 'cty' was not found in the relation 'address'. Did you mean 'city'?",
            );
        });

        it("should hint to use Equals for an operator-like nested field", () => {
            const fields: VSRepoEntityFields = {
                scalarFields: ["id"],
                relations: { address: { kind: "to-one", scalarFields: () => ["isPrimary"] } },
            };

            const [problem] = validate(
                [
                    where("address", {
                        relationOp: "with",
                        nestedField: "primary",
                        operator: { text: "Is", nestedField: "isPrimary" },
                    }),
                ],
                fields,
            );

            expect(problem).toContain("'IsPrimaryEquals'");
        });
    });

    describe("orderBy", () => {
        it("should accept scalar fields", () => {
            expect(validate([orderBy("name"), orderBy("age")])).toEqual([]);
        });

        it("should report an unknown field with a suggestion", () => {
            expect(validate([orderBy("agee")])).toEqual([
                "'findByX': the ordering field 'agee' was not found. Did you mean 'age'?",
            ]);
        });

        it("should report a relation", () => {
            expect(validate([orderBy("address")])[0]).toContain("because it is a relation");
        });

        it("should not need relation metadata to reject a non-scalar", () => {
            expect(validate([orderBy("address")], { scalarFields: ["id"] })[0]).toContain("was not found");
        });
    });

    describe("incomplete metadata", () => {
        it("should skip what depends on relations when they are unknown", () => {
            const fields: VSRepoEntityFields = { scalarFields: ["id", "name"] };

            expect(
                validate(
                    [
                        where("address"),
                        where("address", { relationOp: "with", nestedField: "city" }),
                        where("orders", { relationOp: "some" }),
                    ],
                    fields,
                ),
            ).toEqual([]);
        });

        it("should still report a modifier used on a known scalar", () => {
            expect(validate([where("name", { relationOp: "some" })], { scalarFields: ["name"] })).toHaveLength(1);
        });

        it("should skip the cardinality check when kind is missing", () => {
            const fields: VSRepoEntityFields = {
                scalarFields: [],
                relations: { address: { scalarFields: () => ["city"] } },
            };

            expect(validate([where("address", { relationOp: "some", nestedField: "city" })], fields)).toEqual([]);
        });

        it("should skip the nested field check when scalarFields is missing", () => {
            const fields: VSRepoEntityFields = { scalarFields: [], relations: { address: { kind: "to-one" } } };

            expect(validate([where("address", { relationOp: "with", nestedField: "whatever" })], fields)).toEqual([]);
        });

        it("should treat empty relations as 'no relations'", () => {
            expect(validate([where("address")], { scalarFields: ["id"], relations: {} })).toHaveLength(1);
        });
    });
});
