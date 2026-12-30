import { DynamicMethod } from "../../decorators/dynamic-method.decorator.js";
import { VSRepoError } from "../../errors/VSRepoError.js";
import { VSRepoEntityFields } from "../../types/adapter/vsrepo-entity-fields.type.js";
import { DynamicMethodOptions } from "../../types/decorators/dynamic-method-options.type.js";
import { VSRepoValidateDynamicMethods } from "../../types/vsrepo/vsrepo-validate-dynamic-methods.type.js";
import { VSRepoAdapter } from "../../VSRepoAdapter.js";
import { VSRepository } from "../../VSRepository.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import { VSLogger } from "../utils/vs-logger.util.js";
import { DynamicMethodsResolver } from "./dynamic-methods.resolver.js";
import { RelationsOptionsResolver } from "./relations-options.resolver.js";
import { MergeWheresResolver } from "./merge-wheres.resolver.js";
import "reflect-metadata";

interface Order {
    total: number;
    status: string;
}

interface Address {
    city: string;
    zip: string;
    isPrimary: boolean;
}

interface User {
    id: string;
    name: string;
    age: number;
    inStock: boolean;
    checkIn: Date;
    isActive: boolean;
    address: Address;
    orders: Order[];
}

const entityFields: VSRepoEntityFields = {
    scalarFields: ["id", "name", "age", "inStock", "checkIn", "isActive"],
    relations: {
        address: { kind: "to-one", scalarFields: () => ["city", "zip", "isPrimary", "optIn"] },
        orders: { kind: "to-many", scalarFields: () => ["total", "status"] },
    },
};

describe("DynamicMethodsResolver - fields validation", () => {
    let logger: VSLogger;
    let adapter: VSRepoAdapter<User>;
    let getEntityFields: ReturnType<typeof vi.fn>;

    const build = (
        methods: Record<string, DynamicMethodOptions<User> | undefined>,
        mode?: VSRepoValidateDynamicMethods,
    ) => {
        class Repository {}

        for (const [name, options] of Object.entries(methods)) {
            DynamicMethod(options)(Repository.prototype, name);
        }

        const resolver = new DynamicMethodsResolver<User, string>(
            logger,
            adapter,
            new MergeWheresResolver(),
            new RelationsOptionsResolver(
                { repositoryName: "Repository", mergeWheresResolver: new MergeWheresResolver() },
                new Map(),
                logger,
            ),
            undefined,
            true,
            mode,
        );

        return () =>
            resolver.resolve(new Repository() as unknown as VSRepository<any, any>, adapter.getEntityFields?.());
    };

    const catchError = (fn: () => unknown): any => {
        try {
            fn();
        } catch (err) {
            return err;
        }

        throw new Error("Expected the function to throw");
    };

    beforeEach(() => {
        logger = {
            logDebug: vi.fn(),
            logWarn: vi.fn(),
            logError: vi.fn(),
            getLogLevel: vi.fn(),
        } as any;
        getEntityFields = vi.fn().mockReturnValue(entityFields);
        adapter = { getEntityFields, getDbClient: vi.fn(), getPlaceholder: vi.fn() } as any;
    });

    it.each(["findByConstructor", "findByConstructorWithName", "findByNameOrderByConstructor"])(
        "should report the field of %s as not found instead of taking the inherited 'constructor'",
        method => {
            expect(build({ [method]: undefined }, true)).toThrow(/'constructor' was not found/);
        },
    );

    describe("valid method names", () => {
        it("should resolve names that match the entity", () => {
            const resolve = build(
                {
                    findByName: undefined,
                    findByNameAndAge: undefined,
                    findByNameOrAgeGreaterThan: undefined,
                    findByAddressWithCity: undefined,
                    findByAddressWithoutZip: undefined,
                    findByOrdersSomeTotalGreaterThan: undefined,
                    findByOrdersEveryStatus: undefined,
                    findByOrdersNone: undefined,
                    findByNameOrderByAgeDesc: undefined,
                    findByNameOrderByAgeAscAndNameDesc: undefined,
                    findByNameIgnoreCase: undefined,
                    findByNameOrdered: undefined,
                },
                true,
            );

            expect(resolve()).toBe(12);
        });

        it("should accept names made unambiguous with Equals", () => {
            const resolve = build(
                { findByInStockEquals: undefined, findByCheckInEquals: undefined, findByIsActiveEquals: undefined },
                true,
            );

            expect(resolve()).toBe(3);
        });

        it("should accept a keyword that isn't at the end of the field name", () => {
            const resolve = build(
                {
                    findByInStock: undefined,
                    findByInStockIsTrue: undefined,
                    findByIsActive: undefined,
                    findByAddressWithIsPrimary: undefined,
                },
                true,
            );

            expect(resolve()).toBe(4);
        });
    });

    describe("invalid method names", () => {
        it("should throw a VALIDATION error for an unknown field, with a suggestion", () => {
            const error = catchError(build({ findByNmae: undefined }, true));

            expect(error).toBeInstanceOf(VSRepoError);
            expect(error.type).toBe(VSRepoErrorType.VALIDATION);
            expect(error.message).toContain("Invalid dynamic method(s) in Repository (1 problem(s))");
            expect(error.message).toContain("'findByNmae': the field 'nmae' was not found. Did you mean 'name'?");
            expect(error.message).toContain((logger.logError as any).mock.calls[0][0]);
        });

        it("should aggregate the problems of all methods, and of a single method", () => {
            const error = catchError(
                build(
                    {
                        findByNmae: undefined,
                        findByNameAndAgee: undefined,
                        findByAddressWithCty: undefined,
                        findByNameOrderByAgee: undefined,
                        findByName: undefined,
                    },
                    true,
                ),
            );

            expect(error.message).toContain("(4 problem(s))");
            expect(error.message).toContain("'findByNmae'");
            expect(error.message).toContain("'findByNameAndAgee'");
            expect(error.message).toContain("'findByAddressWithCty'");
            expect(error.message).toContain("'findByNameOrderByAgee'");
            expect(error.message).not.toContain("'findByName':");
        });

        it("should report an unknown field of the OrderBy in the name", () => {
            const error = catchError(build({ findByNameOrderByAgee: undefined }, true));

            expect(error.message).toContain("the ordering field 'agee' was not found. Did you mean 'age'?");
        });

        it("should report ordering by a relation", () => {
            const error = catchError(build({ findByNameOrderByAddress: undefined }, true));

            expect(error.message).toContain("cannot order by 'address' because it is a relation");
        });

        it("should report relation modifiers used on the wrong kind", () => {
            const error = catchError(
                build(
                    { findByAddressSomeCity: undefined, findByOrdersWithTotal: undefined, findByNameWithX: undefined },
                    true,
                ),
            );

            expect(error.message).toContain("'Some' only applies to to-many relations");
            expect(error.message).toContain("'With' only applies to to-one relations");
            expect(error.message).toContain("'With' only applies to relations, but 'name' is a scalar field");
        });

        it("should hint to use Equals when the name was read as an operator", () => {
            const error = catchError(build({ findByCheckIn: undefined }, true));

            expect(error.message).toContain("(1 problem(s))");
            expect(error.message).toContain("the field 'check' was not found");
            expect(error.message).toContain("'CheckInEquals'");
        });

        it("should hint to use Equals for an operator-like field of a relation", () => {
            const error = catchError(build({ findByAddressWithOptIn: undefined }, true));

            expect(error.message).toContain("the field 'opt' was not found in the relation 'address'");
            expect(error.message).toContain("'OptInEquals'");
        });

        it("should mention proxyTo in the problem", () => {
            const error = catchError(build({ fetchUsers: { proxyTo: "findByNmae" } }, true));

            expect(error.message).toContain("'fetchUsers (proxyTo: findByNmae)'");
        });

        it("should keep reporting structural errors immediately", () => {
            const error = catchError(build({ findByNmae: undefined, notADynamicMethod: undefined }, true));

            expect(error.type).toBe(VSRepoErrorType.RESOLVER);
            expect(error.message).toContain("Unknown dynamic method: notADynamicMethod");
        });
    });

    describe("modes", () => {
        it("should not validate when disabled", () => {
            const resolve = build({ findByNmae: undefined }, false);

            expect(resolve()).toBe(1);
        });

        it("should be disabled by default in the resolver itself", () => {
            expect(build({ findByNmae: undefined })()).toBe(1);
        });

        it("should only log the problems in warn mode", () => {
            const resolve = build({ findByNmae: undefined, findByAgee: undefined }, "warn");

            expect(resolve()).toBe(2);
            expect(logger.logWarn).toHaveBeenCalledTimes(1);
            expect(logger.logWarn).toHaveBeenCalledWith(expect.stringContaining("(2 problem(s))"));
            expect(logger.logError).not.toHaveBeenCalled();
        });

        it("should let a method opt out with validate: false", () => {
            const resolve = build({ findByNmae: { validate: false }, findByName: undefined }, true);

            expect(resolve()).toBe(2);
        });

        it("should let a method opt in with validate: true when disabled", () => {
            const error = catchError(build({ findByNmae: { validate: true } }, false));

            expect(error.type).toBe(VSRepoErrorType.VALIDATION);
        });

        it("should let a method use warn mode", () => {
            const resolve = build({ findByNmae: { validate: "warn" }, findByName: undefined }, true);

            expect(resolve()).toBe(2);
            expect(logger.logWarn).toHaveBeenCalledTimes(1);
        });

        it("should report errors and warnings separately", () => {
            const error = catchError(build({ findByNmae: { validate: "warn" }, findByAgee: undefined }, true));

            expect(error.message).toContain("(1 problem(s))");
            expect(error.message).toContain("agee");
            expect(error.message).not.toContain("nmae");
            expect(logger.logWarn).toHaveBeenCalledWith(expect.stringContaining("nmae"));
        });
    });

    describe("adapter without getEntityFields", () => {
        beforeEach(() => {
            delete (adapter as any).getEntityFields;
        });

        it("should throw an explanatory error when validation is enabled", () => {
            const error = catchError(build({ findByName: undefined }, true));

            expect(error.type).toBe(VSRepoErrorType.RESOLVER);
            expect(error.message).toContain("doesn't implement getEntityFields()");
            expect(error.message).toContain("validateDynamicMethods: false");
        });

        it("should throw in warn mode too", () => {
            expect(catchError(build({ findByName: undefined }, "warn")).message).toContain("getEntityFields()");
        });

        it("should not throw when validation is disabled", () => {
            expect(build({ findByName: undefined }, false)()).toBe(1);
        });

        it("should not throw when every method opts out", () => {
            expect(build({ findByName: { validate: false } }, true)()).toBe(1);
        });
    });

    describe("incomplete metadata", () => {
        it("should not report what depends on missing relation metadata", () => {
            getEntityFields.mockReturnValue({ scalarFields: ["id", "name", "age"] });

            const resolve = build(
                { findByAddressWithCity: undefined, findByOrdersSomeTotal: undefined, findByName: undefined },
                true,
            );

            expect(resolve()).toBe(3);
        });

        it("should still validate the scalars of the OrderBy", () => {
            getEntityFields.mockReturnValue({ scalarFields: ["id", "name", "age"] });

            expect(catchError(build({ findByNameOrderByAgee: undefined }, true)).message).toContain("'agee'");
        });
    });
});
