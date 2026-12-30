import { DynamicMethod } from "../../decorators/dynamic-method.decorator.js";
import { QueryMethod } from "../../decorators/query-method.decorator.js";
import { VSRepoError } from "../../errors/VSRepoError.js";
import { DynamicMethodOptions } from "../../types/decorators/dynamic-method-options.type.js";
import { QueryMethodOptions } from "../../types/decorators/query-method-options.type.js";
import { VSRepoAdapter } from "../../VSRepoAdapter.js";
import { VSRepository } from "../../VSRepository.js";
import { VSLogLevel } from "../enums/vs-log-level.enum.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import { DbArg } from "../utils/db-arg.util.js";
import { getSqlitePlaceholder } from "../utils/placeholder-fns.util.js";
import { VSLogger } from "../utils/vs-logger.util.js";
import { DynamicMethodsResolver } from "./dynamic-methods.resolver.js";
import { RelationsOptionsResolver } from "./relations-options.resolver.js";
import { MergeWheresResolver } from "./merge-wheres.resolver.js";
import "reflect-metadata";

interface User {
    id: string;
    name: string;
    age: number;
    removedAt: Date | null;
}

describe("DynamicMethodsResolver", () => {
    let relationsOptionsResolver: RelationsOptionsResolver<any>;
    let resolver: DynamicMethodsResolver<User, string>;
    let logger: VSLogger;
    let adapter: VSRepoAdapter<User>;
    let mergeWheresResolver: MergeWheresResolver<User>;

    beforeEach(() => {
        logger = {
            logDebug: vi.fn(),
            getLogLevel: vi.fn(),
            logError: vi.fn(),
        } as any;
        adapter = {
            getDbClient: vi.fn().mockReturnValue("default-db"),
            getPlaceholder: vi.fn(getSqlitePlaceholder),
            findOne: vi.fn(),
            findOneOrThrow: vi.fn(),
            findMany: vi.fn(),
            count: vi.fn(),
            exists: vi.fn(),
            update: vi.fn(),
            updateMany: vi.fn(),
            updateManyReturning: vi.fn(),
            upsert: vi.fn(),
            delete: vi.fn(),
            deleteMany: vi.fn(),
            deleteManyReturning: vi.fn(),
            query: vi.fn(),
        } as any;
        mergeWheresResolver = new MergeWheresResolver();
        relationsOptionsResolver = new RelationsOptionsResolver(
            { repositoryName: "Repository", mergeWheresResolver: mergeWheresResolver },
            new Map(),
            logger,
        );
        resolver = new DynamicMethodsResolver(logger, adapter, mergeWheresResolver, relationsOptionsResolver);
    });

    it("should be defined", () => {
        expect(resolver).toBeDefined();
    });

    describe("resolve", () => {
        beforeEach(() => {
            vi.spyOn(mergeWheresResolver, "resolve").mockImplementation((_, val) => val ?? {});
            vi.spyOn(adapter, "findMany").mockResolvedValue([]);
        });

        type TestRepository = Record<string, (...args: any[]) => Promise<any>>;

        function buildRepo(method: string, options?: DynamicMethodOptions<User>): TestRepository {
            class Repository {}

            DynamicMethod(options)(Repository.prototype, method);

            const repo = new Repository() as unknown as TestRepository;
            resolver.resolve(repo as unknown as VSRepository<any, any>);

            return repo;
        }

        function catchError(fn: () => unknown): any {
            try {
                fn();
            } catch (err) {
                return err;
            }

            throw new Error("Expected the function to throw");
        }

        async function catchAsyncError(fn: () => Promise<unknown>): Promise<any> {
            try {
                await fn();
            } catch (err) {
                return err;
            }

            throw new Error("Expected the function to reject");
        }

        it("should correctly map the dynamic methods", () => {
            class UserRepository {
                @DynamicMethod()
                declare findById: any;

                @DynamicMethod()
                declare findByName: any;
            }

            const userRepository = new UserRepository();

            const result = resolver.resolve(userRepository as any);

            expect(userRepository.findById).toBeTypeOf("function");
            expect(userRepository.findByName).toBeTypeOf("function");
            expect(result).toBe(2);
        });

        it("should throw if the property is a symbol", () => {
            const findById = Symbol("findById");

            class UserRepository {
                @DynamicMethod()
                [findById]: any;
            }

            const userRepository = new UserRepository();

            let thrown: any;

            try {
                resolver.resolve(userRepository as any);
            } catch (err) {
                thrown = err;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.RESOLVER);
        });

        it("should correctly resolve the dynamicMethods and call the adapter", async () => {
            class UserRepository {
                @DynamicMethod()
                declare findById: any;

                @DynamicMethod()
                declare findByName: any;
            }

            const userRepository = new UserRepository();

            resolver.resolve(userRepository as any);

            const mockId = "id";

            await userRepository.findById(mockId);

            expect(mergeWheresResolver.resolve).toHaveBeenCalledWith(undefined, { id: mockId });
            expect(adapter.findMany).toHaveBeenCalledWith({ id: mockId }, expect.anything());

            const mockName = "some name";

            await userRepository.findByName(mockName);

            expect(mergeWheresResolver.resolve).toHaveBeenCalledWith(undefined, { name: mockName });
            expect(adapter.findMany).toHaveBeenCalledWith({ name: mockName }, expect.anything());
        });

        it("should return 0 when the repository has no dynamic methods", () => {
            class UserRepository {}

            expect(resolver.resolve(new UserRepository() as any)).toBe(0);
        });

        it("should resolve the dynamic methods inherited from a parent repository", () => {
            class BaseRepository {
                @DynamicMethod()
                declare findByName: any;
            }

            class UserRepository extends BaseRepository {
                @DynamicMethod()
                declare findByAge: any;
            }

            const repo = new UserRepository();

            expect(resolver.resolve(repo as any)).toBe(2);
            expect(repo.findByName).toBeTypeOf("function");
            expect(repo.findByAge).toBeTypeOf("function");
        });

        it("should resolve a redeclared dynamic method only once using the child definition", async () => {
            class BaseRepository {
                @DynamicMethod({ proxyTo: "findByName" })
                declare findByValue: any;
            }

            class UserRepository extends BaseRepository {
                @DynamicMethod({ proxyTo: "findByAge" })
                declare findByValue: any;
            }

            const repo = new UserRepository();

            expect(resolver.resolve(repo as any)).toBe(1);

            await repo.findByValue("value");

            expect(adapter.findMany).toHaveBeenCalledWith({ age: "value" }, expect.anything());
        });

        describe("adapterOptions", () => {
            const adapterOptions = { lockVersion: 3 };

            it("should forward adapterOptions to the adapter method", async () => {
                const repo = buildRepo("findByName");

                await repo.findByName!("Ana", { adapterOptions });

                expect(adapter.findMany).toHaveBeenCalledWith(
                    { name: "Ana" },
                    {
                        db: "default-db",
                        adapterOptions,
                        select: undefined,
                        relations: undefined,
                        relationsOptions: undefined,
                    },
                );
            });

            it.each([
                ["countByName", "count"],
                ["existsByName", "exists"],
                ["deleteManyByName", "deleteMany"],
            ])("should forward adapterOptions of %s to adapter.%s", async (method, adapterMethod) => {
                const repo = buildRepo(method);

                await repo[method]!("Ana", { adapterOptions });

                expect((adapter as any)[adapterMethod]).toHaveBeenCalledWith(
                    { name: "Ana" },
                    expect.objectContaining({ adapterOptions }),
                );
            });

            it("should forward adapterOptions to both methods in findAndCount", async () => {
                const repo = buildRepo("findAndCountByName");

                await repo.findAndCountByName!("Ana", { adapterOptions });

                expect((adapter as any).findMany).toHaveBeenCalledWith(
                    { name: "Ana" },
                    expect.objectContaining({ adapterOptions }),
                );
                expect((adapter as any).count).toHaveBeenCalledWith(
                    { name: "Ana" },
                    { db: "default-db", adapterOptions },
                );
            });

            it("should not send the key when adapterOptions isn't provided", async () => {
                const repo = buildRepo("findByName");

                await repo.findByName!("Ana");

                expect(Object.keys(vi.mocked(adapter.findMany).mock.lastCall![1]!)).not.toContain("adapterOptions");
            });
        });

        describe("method resolution", () => {
            it("should resolve a method through proxyTo", async () => {
                const repo = buildRepo("searchUsers", { proxyTo: "findByNameAndAge" });

                await repo.searchUsers!("Ana", 20);

                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana", age: 20 }, { db: "default-db" });
            });

            it("should throw a RESOLVER error for an unknown method prefix", () => {
                const error = catchError(() => buildRepo("fetchByName"));

                expect(error).toBeInstanceOf(VSRepoError);
                expect(error.type).toBe(VSRepoErrorType.RESOLVER);
                expect(error.message).toContain("Unknown dynamic method: fetchByName");
                expect(logger.logError).toHaveBeenCalledWith("Unknown dynamic method: fetchByName");
            });

            it("should throw a RESOLVER error when proxyTo points to an unknown method", () => {
                const error = catchError(() => buildRepo("searchUsers", { proxyTo: "searchByName" }));

                expect(error).toBeInstanceOf(VSRepoError);
                expect(error.type).toBe(VSRepoErrorType.RESOLVER);
            });

            it('should throw a RESOLVER error when "Or" appears after an "AND"', () => {
                const error = catchError(() => buildRepo("findByNameANDAgeOrId"));

                expect(error).toBeInstanceOf(VSRepoError);
                expect(error.type).toBe(VSRepoErrorType.RESOLVER);
                expect(error.message).toContain('The logical operator "Or" cannot appear after an "AND"');
            });

            it.each([
                ["findOneByName", "findOne"],
                ["findOneOrThrowByName", "findOneOrThrow"],
                ["findByName", "findMany"],
                ["countByName", "count"],
                ["existsByName", "exists"],
                ["deleteByName", "delete"],
                ["deleteManyByName", "deleteMany"],
                ["deleteManyReturningByName", "deleteManyReturning"],
            ])("should map %s to adapter.%s", async (method, adapterMethod) => {
                const repo = buildRepo(method);

                await repo[method]!("Ana");

                expect((adapter as any)[adapterMethod]).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db" });
            });

            it("shoud map findAndCountByName to adapter.findMany and adapter.count", async () => {
                const repo = buildRepo("findAndCountByName");

                const order = [{ id: "desc" }];
                const pagination = { take: 2 };

                await repo.findAndCountByName!("João", { order, pagination });

                expect((adapter as any).findMany).toHaveBeenCalledWith(
                    { name: "João" },
                    { db: "default-db", pagination, order },
                );
                expect((adapter as any).count).toHaveBeenCalledWith({ name: "João" }, { db: "default-db" });
            });

            it.each([
                ["updateByName", "update"],
                ["updateManyByName", "updateMany"],
                ["updateManyReturningByName", "updateManyReturning"],
            ])("should map %s to adapter.%s passing the data payload", async (method, adapterMethod) => {
                const repo = buildRepo(method);

                await repo[method]!("Ana", { age: 30 });

                expect((adapter as any)[adapterMethod]).toHaveBeenCalledWith(
                    { name: "Ana" },
                    { age: 30 },
                    { db: "default-db" },
                );
            });

            it("should map upsertByName passing the create and update payloads", async () => {
                const repo = buildRepo("upsertByName");

                await repo.upsertByName!("Ana", { name: "Ana", age: 20 }, { age: 21 });

                expect(adapter.upsert).toHaveBeenCalledWith(
                    { name: "Ana" },
                    { name: "Ana", age: 20 },
                    { age: 21 },
                    { db: "default-db" },
                );
            });

            it.each([
                ["findOneWhere", "findOne"],
                ["findOneOrThrowWhere", "findOneOrThrow"],
                ["findWhere", "findMany"],
                ["countWhere", "count"],
                ["existsWhere", "exists"],
                ["deleteWhere", "delete"],
                ["deleteManyWhere", "deleteMany"],
                ["deleteManyReturningWhere", "deleteManyReturning"],
            ])("should map %s to adapter.%s using the provided where", async (method, adapterMethod) => {
                const repo = buildRepo(method);

                await repo[method]!({ name: { contains: "A" } });

                expect((adapter as any)[adapterMethod]).toHaveBeenCalledWith(
                    { name: { contains: "A" } },
                    { db: "default-db" },
                );
            });

            it("should map findAndCountWhere to adapter.findMnay and adapter.count using the provided where", async () => {
                const repo = buildRepo("findAndCountWhere");

                const where = { name: { contains: "A" } };

                await repo.findAndCountWhere!(where);

                expect((adapter as any).findMany).toHaveBeenCalledWith(where, { db: "default-db" });
                expect((adapter as any).count).toHaveBeenCalledWith(where, { db: "default-db" });
            });

            it.each([
                ["updateWhere", "update"],
                ["updateManyWhere", "updateMany"],
                ["updateManyReturningWhere", "updateManyReturning"],
            ])("should map %s to adapter.%s using the provided where and data", async (method, adapterMethod) => {
                const repo = buildRepo(method);

                await repo[method]!({ age: { gt: 18 } }, { name: "Adult" });

                expect((adapter as any)[adapterMethod]).toHaveBeenCalledWith(
                    { age: { gt: 18 } },
                    { name: "Adult" },
                    { db: "default-db" },
                );
            });

            it("should map upsertWhere using the provided where, create and update", async () => {
                const repo = buildRepo("upsertWhere");

                await repo.upsertWhere!({ id: "1" }, { id: "1", name: "Ana" }, { name: "Ana" });

                expect(adapter.upsert).toHaveBeenCalledWith(
                    { id: "1" },
                    { id: "1", name: "Ana" },
                    { name: "Ana" },
                    { db: "default-db" },
                );
            });

            it("should return whatever the adapter returns", async () => {
                const users = [{ id: "1", name: "Ana", age: 20, removedAt: null }];
                vi.mocked(adapter.findMany).mockResolvedValue(users);
                const repo = buildRepo("findByName");

                await expect(repo.findByName!("Ana")).resolves.toBe(users);
            });
        });

        describe("where resolution", () => {
            it.each<[string, any[], object]>([
                // * Conectores
                ["findByNameAndAge", ["Ana", 20], { name: "Ana", age: 20 }],
                ["findByNameOrAge", ["Ana", 20], { OR: [{ name: "Ana" }, { age: 20 }] }],
                ["findByNameAndAgeOrId", ["Ana", 20, "1"], { OR: [{ name: "Ana", age: 20 }, { id: "1" }] }],
                ["findByNameANDAge", ["Ana", 20], { name: "Ana", AND: [{ age: 20 }] }],
                ["findByNameAndAgeANDId", ["Ana", 20, "1"], { name: "Ana", age: 20, AND: [{ id: "1" }] }],
                ["findByNameOrAgeANDId", ["Ana", 20, "1"], { OR: [{ name: "Ana" }, { age: 20 }], AND: [{ id: "1" }] }],
                // * Igualdade
                ["findByNameIs", ["Ana"], { name: "Ana" }],
                ["findByNameEquals", ["Ana"], { name: "Ana" }],
                ["findByNameEqual", ["Ana"], { name: "Ana" }],
                ["findByNameNot", ["Ana"], { name: { not: "Ana" } }],
                ["findByNameNotEquals", ["Ana"], { name: { not: "Ana" } }],
                ["findByNameNotEqual", ["Ana"], { name: { not: "Ana" } }],
                // * Nulos e booleanos (não consomem argumentos)
                ["findByNameIsNull", [], { name: null }],
                ["findByActiveIsTrue", [], { active: true }],
                ["findByActiveIsFalse", [], { active: false }],
                // * Strings
                ["findByNameContains", ["na"], { name: { contains: "na" } }],
                ["findByNameContaining", ["na"], { name: { contains: "na" } }],
                ["findByNameLike", ["na%"], { name: { like: "na%" } }],
                ["findByNameIsLike", ["na%"], { name: { like: "na%" } }],
                ["findByNameNotLike", ["na%"], { name: { not: { like: "na%" } } }],
                ["findByNameIsNotLike", ["na%"], { name: { not: { like: "na%" } } }],
                ["findByNameIsContaining", ["na"], { name: { contains: "na" } }],
                ["findByNameNotContains", ["na"], { name: { not: { contains: "na" } } }],
                ["findByNameStartsWith", ["An"], { name: { startsWith: "An" } }],
                ["findByNameStartingWith", ["An"], { name: { startsWith: "An" } }],
                ["findByNameIsStartingWith", ["An"], { name: { startsWith: "An" } }],
                ["findByNameNotStartsWith", ["An"], { name: { not: { startsWith: "An" } } }],
                ["findByNameEndsWith", ["na"], { name: { endsWith: "na" } }],
                ["findByNameEndingWith", ["na"], { name: { endsWith: "na" } }],
                ["findByNameIsEndingWith", ["na"], { name: { endsWith: "na" } }],
                ["findByNameNotEndsWith", ["na"], { name: { not: { endsWith: "na" } } }],
                // * Ignore case
                ["findByNameIgnoreCase", ["ana"], { name: { equals: "ana", ignoreCase: true } }],
                ["findByNameLikeIgnoreCase", ["ana"], { name: { like: "ana", ignoreCase: true } }],
                ["findByNameNotLikeIgnoreCase", ["ana"], { name: { not: { like: "ana", ignoreCase: true } } }],
                ["findByNameIgnoringCase", ["ana"], { name: { equals: "ana", ignoreCase: true } }],
                ["findByNameStartsWithIgnoreCase", ["an"], { name: { startsWith: "an", ignoreCase: true } }],
                ["findByNameContainsIgnoreCase", ["an"], { name: { contains: "an", ignoreCase: true } }],
                // * Comparações
                ["findByAgeLessThan", [18], { age: { lt: 18 } }],
                ["findByAgeLt", [18], { age: { lt: 18 } }],
                ["findByAgeLte", [18], { age: { lte: 18 } }],
                ["findByAgeGreaterThan", [18], { age: { gt: 18 } }],
                ["findByAgeGt", [18], { age: { gt: 18 } }],
                ["findByAgeGte", [18], { age: { gte: 18 } }],
                ["findByCreatedAtAfter", [new Date(0)], { createdAt: { gt: new Date(0) } }],
                ["findByCreatedAtBefore", [new Date(0)], { createdAt: { lt: new Date(0) } }],
                // * Between / In
                ["findByAgeBetween", [[18, 30]], { age: { between: [18, 30] } }],
                ["findByAgeNotBetween", [[18, 30]], { age: { not: { between: [18, 30] } } }],
                ["findByIdIn", [["1", "2"]], { id: { in: ["1", "2"] } }],
                ["findByIdNotIn", [["1", "2"]], { id: { notIn: ["1", "2"] } }],
            ])("%s", async (method, args, expectedWhere) => {
                const repo = buildRepo(method);

                await repo[method]!(...args);

                expect(adapter.findMany).toHaveBeenCalledWith(expectedWhere, { db: "default-db" });
            });

            it("findByNameIsNotNull (should map to { name: { not: null } })", async () => {
                const repo = buildRepo("findByNameIsNotNull");

                await repo.findByNameIsNotNull!();

                expect(adapter.findMany).toHaveBeenCalledWith({ name: { not: null } }, { db: "default-db" });
            });

            it("findByAgeLessThanEqual (should map to { age: { lte } })", async () => {
                const repo = buildRepo("findByAgeLessThanEqual");

                await repo.findByAgeLessThanEqual!(18);

                expect(adapter.findMany).toHaveBeenCalledWith({ age: { lte: 18 } }, { db: "default-db" });
            });

            it("findByAgeGreaterThanEqual (should map to { age: { gte } })", async () => {
                const repo = buildRepo("findByAgeGreaterThanEqual");

                await repo.findByAgeGreaterThanEqual!(18);

                expect(adapter.findMany).toHaveBeenCalledWith({ age: { gte: 18 } }, { db: "default-db" });
            });

            describe("keywords in the field name", () => {
                it.each<[string, any[], object]>([
                    ["findByLikeCountEquals", [1], { likeCount: 1 }],
                    ["findByLikeCountNotEquals", [1], { likeCount: { not: 1 } }],
                    ["findByLikeCountGreaterThan", [1], { likeCount: { gt: 1 } }],
                    ["findByLikeCountLessThanEqual", [1], { likeCount: { lte: 1 } }],
                    ["findByLikeCountIsNull", [], { likeCount: null }],
                    ["findByCheckInDateNot", [1], { checkInDate: { not: 1 } }],
                    ["findByCheckInDateBetween", [[1, 2]], { checkInDate: { between: [1, 2] } }],
                    ["findByInStockIn", [[1]], { inStock: { in: [1] } }],
                    ["findByInStockIsTrue", [], { inStock: true }],
                    ["findByNullCountEquals", [1], { nullCount: 1 }],
                    ["findByIsTrueStoryNot", [1], { isTrueStory: { not: 1 } }],
                    ["findByEqualPayIsTrue", [], { equalPay: true }],
                    ["findByEqualPayIn", [[1]], { equalPay: { in: [1] } }],
                    ["findByContainsSugarLikeIgnoreCase", ["a"], { containsSugar: { like: "a", ignoreCase: true } }],
                    ["findByPostsSomeLikeCountGreaterThan", [1], { posts: { _some: { likeCount: { gt: 1 } } } }],
                    ["findByLikeCount", [1], { likeCount: 1 }],
                    ["findByIsActive", [true], { isActive: true }],
                    ["findByIgnoreCaseFlagNot", [1], { ignoreCaseFlag: { not: 1 } }],
                    ["findByNameIgnoreCaseContains", ["a"], { name: { contains: "a", ignoreCase: true } }],
                    // * No final, a palavra-chave é sempre lida como operador
                    ["findByCheckIn", [[1]], { check: { in: [1] } }],
                ])("%s", async (method, args, expectedWhere) => {
                    const repo = buildRepo(method);

                    await repo[method]!(...args);

                    expect(adapter.findMany).toHaveBeenCalledWith(expectedWhere, { db: "default-db" });
                });
            });

            it.each<[string, any[], object]>([
                ["findByConstructor", ["Ferrari"], { constructor: "Ferrari" }],
                ["findByConstructorGreaterThan", [1], { constructor: { gt: 1 } }],
                ["findByConstructorWithName", ["Ferrari"], { constructor: { _with: { name: "Ferrari" } } }],
                ["findByNameOrConstructorNot", ["a", "b"], { OR: [{ name: "a" }, { constructor: { not: "b" } }] }],
            ])("%s should filter by the field instead of the inherited 'constructor'", async (method, args, where) => {
                const inherited = Object.keys(Object);

                await buildRepo(method)[method]!(...args);

                expect(adapter.findMany).toHaveBeenCalledWith(where, { db: "default-db" });
                expect(Object.hasOwn(vi.mocked(adapter.findMany).mock.lastCall![0]!, Object.keys(where)[0]!)).toBe(
                    true,
                );
                expect(Object.keys(Object)).toEqual(inherited);
            });

            describe("repeated fields", () => {
                it.each<[string, any[], object]>([
                    ["findByNameNotAndNameNot", ["a", "b"], { name: { not: "a" }, AND: [{ name: { not: "b" } }] }],
                    [
                        "findByNameNotAndNameNotAndNameNot",
                        ["a", "b", "c"],
                        { name: { not: "a" }, AND: [{ name: { not: "b" } }, { name: { not: "c" } }] },
                    ],
                    [
                        "findByNameContainsAndNameContains",
                        ["a", "b"],
                        { name: { contains: "a" }, AND: [{ name: { contains: "b" } }] },
                    ],
                    [
                        "findByIdInAndIdIn",
                        [
                            ["1", "2"],
                            ["2", "3"],
                        ],
                        { id: { in: ["1", "2"] }, AND: [{ id: { in: ["2", "3"] } }] },
                    ],
                    [
                        "findByNameNotStartsWithAndNameNotEndsWith",
                        ["a", "b"],
                        { name: { not: { startsWith: "a" } }, AND: [{ name: { not: { endsWith: "b" } } }] },
                    ],
                    ["findByAgeGreaterThanAndAgeLessThan", [18, 30], { age: { gt: 18 }, AND: [{ age: { lt: 30 } }] }],
                    [
                        "findByNameContainsIgnoreCaseAndNameStartsWith",
                        ["a", "b"],
                        { name: { contains: "a", ignoreCase: true }, AND: [{ name: { startsWith: "b" } }] },
                    ],
                    ["findByNameIsNotNullAndNameNot", ["a"], { name: { not: null }, AND: [{ name: { not: "a" } }] }],
                    // * Uma condição undefined não pode apagar a outra
                    ["findByNameAndName", ["a", undefined], { name: "a", AND: [{ name: undefined }] }],
                    // * Cada grupo do OR tem o próprio AND
                    [
                        "findByNameNotAndNameNotOrAge",
                        ["a", "b", 20],
                        { OR: [{ name: { not: "a" }, AND: [{ name: { not: "b" } }] }, { age: 20 }] },
                    ],
                    // * Com AND (maiúsculo)
                    [
                        "findByNameNotAndNameNotANDAge",
                        ["a", "b", 20],
                        { name: { not: "a" }, AND: [{ age: 20 }, { name: { not: "b" } }] },
                    ],
                    [
                        "findByAgeANDNameNotAndNameNot",
                        [20, "a", "b"],
                        { age: 20, AND: [{ name: { not: "a" }, AND: [{ name: { not: "b" } }] }] },
                    ],
                    // * Relations: o mesmo operador continua valendo para o mesmo registro
                    [
                        "findByPostsSomeTitleAndPostsSomeDraftIsTrue",
                        ["a"],
                        { posts: { _some: { title: "a", draft: true } } },
                    ],
                    [
                        "findByPostsSomeTitleAndPostsNoneDraftIsTrue",
                        ["a"],
                        { posts: { _some: { title: "a" }, _none: { draft: true } } },
                    ],
                    [
                        "findByPostsSomeTitleContainsAndPostsSomeTitleContains",
                        ["a", "b"],
                        { posts: { _some: { title: { contains: "a" }, AND: [{ title: { contains: "b" } }] } } },
                    ],
                    [
                        "findByPostsNoneAndPostsNoneTitle",
                        ["a"],
                        { posts: { _none: {} }, AND: [{ posts: { _none: { title: "a" } } }] },
                    ],
                ])("%s", async (method, args, expectedWhere) => {
                    const repo = buildRepo(method);

                    await repo[method]!(...args);

                    expect(adapter.findMany).toHaveBeenCalledWith(expectedWhere, { db: "default-db" });
                });

                it("should keep every condition on deleteMany", async () => {
                    const repo = buildRepo("deleteManyByNameNotAndNameNot");

                    await repo.deleteManyByNameNotAndNameNot!("admin", "owner");

                    expect(adapter.deleteMany).toHaveBeenCalledWith(
                        { name: { not: "admin" }, AND: [{ name: { not: "owner" } }] },
                        { db: "default-db" },
                    );
                });

                it("should not modify the arguments", async () => {
                    const repo = buildRepo("findByPostsAndPostsSomeTitle");
                    const posts = { _some: { draft: true } };

                    await repo.findByPostsAndPostsSomeTitle!(posts, "a");

                    expect(posts).toEqual({ _some: { draft: true } });
                });
            });

            describe("relations", () => {
                it.each<[string, any[], object]>([
                    ["findByPostsSome", [], { posts: { _some: {} } }],
                    ["findByPostsEvery", [], { posts: { _every: {} } }],
                    ["findByPostsNone", [], { posts: { _none: {} } }],
                    ["findByPostsWith", [], { posts: { _with: {} } }],
                    ["findByPostsWithout", [], { posts: { _without: {} } }],
                    ["findBySonWithWithDependents", [true], { son: { _with: { withDependents: true } } }],
                    ["findByWithDependents", [true], { withDependents: true }],
                    ["findByPostsSomeTitle", ["Hi"], { posts: { _some: { title: "Hi" } } }],
                    [
                        "findByPostsSomeTitleIgnoreCase",
                        ["Hi"],
                        { posts: { _some: { title: { equals: "Hi", ignoreCase: true } } } },
                    ],
                    ["findByPostsEveryTitle", ["Hi"], { posts: { _every: { title: "Hi" } } }],
                    ["findByPostsNoneTitle", ["Hi"], { posts: { _none: { title: "Hi" } } }],
                    [
                        "findByPostsNoneTitleIgnoreCase",
                        ["Hi"],
                        { posts: { _none: { title: { equals: "Hi", ignoreCase: true } } } },
                    ],
                    ["findByPostsEveryTitleContains", ["Hi"], { posts: { _every: { title: { contains: "Hi" } } } }],
                    [
                        "findByPostsEveryTitleIgnoreCase",
                        ["Hi"],
                        { posts: { _every: { title: { equals: "Hi", ignoreCase: true } } } },
                    ],
                    ["findByProfileWithBio", ["x"], { profile: { _with: { bio: "x" } } }],
                    ["findByProfileWithoutBio", ["x"], { profile: { _without: { bio: "x" } } }],
                    ["findByProfileIsNull", [], { profile: null }],
                ])("%s", async (method, args, expectedWhere) => {
                    const repo = buildRepo(method);

                    await repo[method]!(...args);

                    expect(adapter.findMany).toHaveBeenCalledWith(expectedWhere, { db: "default-db" });
                });
            });
        });

        describe("infix support", () => {
            describe("By variants", () => {
                it.each([
                    ["findUsersByName", "findMany"],
                    ["findManyUsersByName", "findMany"],
                    ["findAllActiveUsersByName", "findMany"],
                    ["findOneUserByName", "findOne"],
                    ["findOneOrThrowUserByName", "findOneOrThrow"],
                    ["countUsersByName", "count"],
                    ["existsUserByName", "exists"],
                    ["deleteUserByName", "delete"],
                    ["deleteOneUserByName", "delete"],
                    ["deleteManyUsersByName", "deleteMany"],
                    ["deleteManyReturningUsersByName", "deleteManyReturning"],
                ])("should map %s to adapter.%s", async (method, adapterMethod) => {
                    const repo = buildRepo(method);

                    await repo[method]!("Ana");

                    expect((adapter as any)[adapterMethod]).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db" });
                });

                it("should map findAndCountUsersByName to adapter.findMany and adapter.count", async () => {
                    const repo = buildRepo("findAndCountUsersByName");

                    await repo.findAndCountUsersByName!("Ana");

                    expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db" });
                    expect(adapter.count).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db" });
                });

                it.each([
                    ["updateUserByName", "update"],
                    ["updateManyUsersByName", "updateMany"],
                    ["updateManyReturningUsersByName", "updateManyReturning"],
                ])("should map %s to adapter.%s passing the data payload", async (method, adapterMethod) => {
                    const repo = buildRepo(method);

                    await repo[method]!("Ana", { age: 30 });

                    expect((adapter as any)[adapterMethod]).toHaveBeenCalledWith(
                        { name: "Ana" },
                        { age: 30 },
                        { db: "default-db" },
                    );
                });

                it("should map upsertUserByName passing the create and update payloads", async () => {
                    const repo = buildRepo("upsertUserByName");

                    await repo.upsertUserByName!("Ana", { name: "Ana", age: 20 }, { age: 21 });

                    expect(adapter.upsert).toHaveBeenCalledWith(
                        { name: "Ana" },
                        { name: "Ana", age: 20 },
                        { age: 21 },
                        { db: "default-db" },
                    );
                });
            });

            describe("Where variants", () => {
                it.each([
                    ["findUsersWhere", "findMany"],
                    ["findOneUserWhere", "findOne"],
                    ["findOneOrThrowUserWhere", "findOneOrThrow"],
                    ["countUsersWhere", "count"],
                    ["existsUserWhere", "exists"],
                    ["deleteUserWhere", "delete"],
                    ["deleteManyUsersWhere", "deleteMany"],
                    ["deleteManyReturningUsersWhere", "deleteManyReturning"],
                ])("should map %s to adapter.%s using the provided where", async (method, adapterMethod) => {
                    const repo = buildRepo(method);

                    await repo[method]!({ name: { contains: "A" } });

                    expect((adapter as any)[adapterMethod]).toHaveBeenCalledWith(
                        { name: { contains: "A" } },
                        { db: "default-db" },
                    );
                });

                it("should map findAndCountUsersWhere to adapter.findMany and adapter.count using the provided where", async () => {
                    const repo = buildRepo("findAndCountUsersWhere");
                    const where = { name: { contains: "A" } };

                    await repo.findAndCountUsersWhere!(where);

                    expect(adapter.findMany).toHaveBeenCalledWith(where, { db: "default-db" });
                    expect(adapter.count).toHaveBeenCalledWith(where, { db: "default-db" });
                });

                it.each([
                    ["updateUserWhere", "update"],
                    ["updateManyUsersWhere", "updateMany"],
                    ["updateManyReturningUsersWhere", "updateManyReturning"],
                ])("should map %s to adapter.%s using the provided where and data", async (method, adapterMethod) => {
                    const repo = buildRepo(method);

                    await repo[method]!({ age: { gt: 18 } }, { name: "Adult" });

                    expect((adapter as any)[adapterMethod]).toHaveBeenCalledWith(
                        { age: { gt: 18 } },
                        { name: "Adult" },
                        { db: "default-db" },
                    );
                });

                it("should map upsertUserWhere using the provided where, create and update", async () => {
                    const repo = buildRepo("upsertUserWhere");

                    await repo.upsertUserWhere!({ id: "1" }, { id: "1", name: "Ana" }, { name: "Ana" });

                    expect(adapter.upsert).toHaveBeenCalledWith(
                        { id: "1" },
                        { id: "1", name: "Ana" },
                        { name: "Ana" },
                        { db: "default-db" },
                    );
                });
            });

            describe("infix shapes", () => {
                it.each([
                    ["findAByName", "a single-letter infix"],
                    ["findUsersByName", "a single-word infix"],
                    ["findAllActiveUsersByName", "a multi-word infix"],
                    ["findÁrvoresByName", "an infix starting with a non-ASCII uppercase letter"],
                    ["findUsersWithoutPostsByName", "an infix containing a relation keyword"],
                    ["findOrdersByName", "an infix starting with a logical operator keyword"],
                    ["findAndroidAppsByName", "an infix starting with the And keyword"],
                ])("should resolve %s (%s) to the same where as findByName", async method => {
                    const repo = buildRepo(method);

                    await repo[method]!("Ana");

                    expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db" });
                });

                it("should use the first By as the separator and keep the following ones in the field name", async () => {
                    const repo = buildRepo("findUsersByCreatedBy");

                    await repo.findUsersByCreatedBy!("admin");

                    expect(adapter.findMany).toHaveBeenCalledWith({ createdBy: "admin" }, { db: "default-db" });
                });

                it("should use the first By as the separator even when a Where follows it", async () => {
                    const repo = buildRepo("findUsersByWhereName");

                    await repo.findUsersByWhereName!("Ana");

                    expect(adapter.findMany).toHaveBeenCalledWith({ whereName: "Ana" }, { db: "default-db" });
                });

                it.each<[string, "findMany" | "findOne", object]>([
                    ["findWhereOrderByAge", "findMany", { age: "ASC" }],
                    ["findWhereOrderByAgeDesc", "findMany", { age: "DESC" }],
                    ["findUsersWhereOrderByAgeDesc", "findMany", { age: "DESC" }],
                    ["findOneWhereOrderByAge", "findOne", { age: "ASC" }],
                ])(
                    "should use the Where as the separator when it comes before a By: %s",
                    async (method, target, order) => {
                        const repo = buildRepo(method);

                        await repo[method]!({ name: "Ana" });

                        expect(adapter[target]).toHaveBeenCalledWith(
                            { name: "Ana" },
                            { db: "default-db", order: [order] },
                        );
                    },
                );

                it("should not use a Where in the field name as the separator", async () => {
                    const repo = buildRepo("deleteManyByWhereClauseEquals");

                    await repo.deleteManyByWhereClauseEquals!("a");

                    expect(adapter.deleteMany).toHaveBeenCalledWith({ whereClause: "a" }, { db: "default-db" });
                });

                it("should resolve the prefix with precedence over the infix (findOne vs find)", async () => {
                    const repo = buildRepo("findOneUserByName");

                    await repo.findOneUserByName!("Ana");

                    expect(adapter.findOne).toHaveBeenCalledTimes(1);
                    expect(adapter.findMany).not.toHaveBeenCalled();
                });

                it("should resolve the prefix with precedence over the infix (deleteMany vs delete)", async () => {
                    const repo = buildRepo("deleteManyUsersByName");

                    await repo.deleteManyUsersByName!("Ana");

                    expect(adapter.deleteMany).toHaveBeenCalledTimes(1);
                    expect(adapter.delete).not.toHaveBeenCalled();
                });

                it("should resolve the prefix with precedence over the infix (updateManyReturning vs updateMany vs update)", async () => {
                    const repo = buildRepo("updateManyReturningUsersByName");

                    await repo.updateManyReturningUsersByName!("Ana", { age: 1 });

                    expect(adapter.updateManyReturning).toHaveBeenCalledTimes(1);
                    expect(adapter.updateMany).not.toHaveBeenCalled();
                    expect(adapter.update).not.toHaveBeenCalled();
                });
            });

            describe("invalid names", () => {
                it.each([
                    ["findUsers", "no By/Where separator"],
                    ["countUsers", "no By/Where separator"],
                    ["findusersByName", "an infix starting with a lowercase letter"],
                    ["fetchUsersByName", "an unknown prefix"],
                ])("%s should throw a RESOLVER error (%s)", (method, _reason) => {
                    const error = catchError(() => buildRepo(method));

                    expect(error).toBeInstanceOf(VSRepoError);
                    expect(error.type).toBe(VSRepoErrorType.RESOLVER);
                    expect(error.message).toContain(`Unknown dynamic method: ${method}`);
                    expect(logger.logError).toHaveBeenCalledWith(`Unknown dynamic method: ${method}`);
                });

                it('should throw a RESOLVER error when "Or" appears after an "AND" in a method with infix', () => {
                    const error = catchError(() => buildRepo("findUsersByNameANDAgeOrId"));

                    expect(error).toBeInstanceOf(VSRepoError);
                    expect(error.type).toBe(VSRepoErrorType.RESOLVER);
                    expect(error.message).toContain('The logical operator "Or" cannot appear after an "AND"');
                });
            });

            // * By/Where only separate when not followed by a lowercase letter, so infixes like "Bytes" are not cut
            it.each([
                ["findBytesByName", { name: "Ana" }],
                ["findByteArraysByName", { name: "Ana" }],
                ["findBypassUsersByNameAndAge", { name: "Ana", age: 20 }],
            ])("%s should not take the By of the infix as the separator", async (method, expectedWhere) => {
                const repo = buildRepo(method);

                await repo[method]!("Ana", 20);

                expect(adapter.findMany).toHaveBeenCalledWith(expectedWhere, { db: "default-db" });
            });

            it("should not take a Where starting a lowercase word as the separator", async () => {
                const repo = buildRepo("findWherebyUsersWhere");

                await repo.findWherebyUsersWhere!({ name: "Ana" });

                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db" });
            });
        });

        describe("method options", () => {
            it("should use the adapter db client by default", async () => {
                const repo = buildRepo("findByName");

                await repo.findByName!("Ana");

                expect(adapter.getDbClient).toHaveBeenCalled();
                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db" });
            });

            it("should use the db provided in the options", async () => {
                const repo = buildRepo("findByName");

                await repo.findByName!("Ana", { db: "tx" });

                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "tx" });
            });

            it("should forward the see mode to the mergeWheresResolver", async () => {
                const repo = buildRepo("findByName");

                await repo.findByName!("Ana", { see: "all" });

                expect(mergeWheresResolver.resolve).toHaveBeenCalledWith("all", { name: "Ana" });
            });

            it("should forward select and relations to the adapter", async () => {
                const repo = buildRepo("findByName");
                const select = { id: true, name: true };
                const relations = { posts: true };

                await repo.findByName!("Ana", { select, relations });

                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db", select, relations });
            });

            it("should forward relationsOptions to the adapter", async () => {
                const repo = buildRepo("findByName");
                const relations = { posts: true };
                const relationsOptions = {
                    posts: { where: { published: true }, order: { createdAt: "desc" }, pagination: { limit: 10 } },
                };

                await repo.findByName!("Ana", { relations, relationsOptions });

                expect(adapter.findMany).toHaveBeenCalledWith(
                    { name: "Ana" },
                    { db: "default-db", relations, relationsOptions },
                );
            });

            it.each(["countByName", "existsByName", "deleteManyByName", "updateManyByName"])(
                "should ignore select, relations and relationsOptions on %s",
                async method => {
                    const repo = buildRepo(method);
                    const options = {
                        select: { id: true },
                        relations: { posts: true },
                        relationsOptions: { posts: { pagination: { limit: 1 } } },
                    };

                    if (method === "updateManyByName") {
                        await repo[method]!("Ana", { age: 1 }, options);
                    } else {
                        await repo[method]!("Ana", options);
                    }

                    const adapterMethod = method.replace(/ByName$/, "").replace(/^(.)/, c => c.toLowerCase());
                    const call = vi.mocked((adapter as any)[adapterMethod]).mock.calls[0]!;

                    expect(call.at(-1)).toEqual({ db: "default-db" });
                },
            );

            it.each(["deleteByName", "deleteManyReturningByName", "updateManyReturningByName"])(
                "should keep select, relations and relationsOptions on %s",
                async method => {
                    const repo = buildRepo(method);
                    const select = { id: true };
                    const relations = { posts: true };
                    const relationsOptions = { posts: { pagination: { limit: 1 } } };

                    if (method === "updateManyReturningByName") {
                        await repo[method]!("Ana", { age: 1 }, { select, relations, relationsOptions });
                    } else {
                        await repo[method]!("Ana", { select, relations, relationsOptions });
                    }

                    const adapterMethod = method.replace(/ByName$/, "");
                    const call = vi.mocked((adapter as any)[adapterMethod]).mock.calls[0]!;

                    expect(call.at(-1)).toEqual({ db: "default-db", select, relations, relationsOptions });
                },
            );

            it("should treat an explicit undefined options argument as no options", async () => {
                const repo = buildRepo("findByName");

                await repo.findByName!("Ana", undefined);

                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db" });
            });

            it("should ignore extra arguments after the options", async () => {
                const repo = buildRepo("findByName");

                await repo.findByName!("Ana", { db: "tx" }, "extra");

                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "tx" });
            });

            it("should not mutate the options provided by the caller", async () => {
                const repo = buildRepo("findByName");
                const options = Object.freeze({ db: "tx", see: "all" as const });

                await expect(repo.findByName!("Ana", options)).resolves.not.toThrow();
            });

            it("should keep the class instances received as arguments", async () => {
                class Money {}

                const [a, b, c] = [new Money(), new Money(), new Money()];
                const receivedWhere = () => vi.mocked(adapter.findMany).mock.lastCall![0] as any;

                await buildRepo("findByNameAndAgeGreaterThan").findByNameAndAgeGreaterThan!(a, b);
                expect(receivedWhere().name).toBe(a);
                expect(receivedWhere().age.gt).toBe(b);

                await buildRepo("findByNameOrAgeANDId").findByNameOrAgeANDId!(a, b, c);
                expect(receivedWhere().OR[0].name).toBe(a);
                expect(receivedWhere().OR[1].age).toBe(b);
                expect(receivedWhere().AND[0].id).toBe(c);
            });

            it("should merge the where with the soft delete field when using a real MergeWheresResolver", async () => {
                resolver = new DynamicMethodsResolver(
                    logger,
                    adapter,
                    new MergeWheresResolver("removedAt"),
                    relationsOptionsResolver,
                );
                const repo = buildRepo("findByName");

                await repo.findByName!("Ana");
                expect(adapter.findMany).toHaveBeenLastCalledWith(
                    { name: "Ana", AND: [{ removedAt: null }] },
                    { db: "default-db" },
                );

                await repo.findByName!("Ana", { see: "removed" });
                expect(adapter.findMany).toHaveBeenLastCalledWith(
                    { name: "Ana", AND: [{ removedAt: { not: null } }] },
                    { db: "default-db" },
                );

                await repo.findByName!("Ana", { see: "all" });
                expect(adapter.findMany).toHaveBeenLastCalledWith({ name: "Ana" }, { db: "default-db" });
            });
        });

        describe("missing parameters", () => {
            it.each<[string, any[], string]>([
                ["findByNameAndAge", [], "name, age"],
                ["findByNameAndAge", ["Ana"], "age"],
                ["findByNamePaginated", ["Ana"], "pagination"],
                ["findByNameOrdered", ["Ana"], "order"],
                ["findByNamePaginatedAndOrdered", ["Ana"], "pagination, order"],
                ["findByNameOrderedAndPaginated", ["Ana"], "order, pagination"],
                ["updateById", ["1"], "data"],
                ["updateWhere", [], "where, data"],
                ["upsertById", ["1", {}], "update"],
                ["upsertWhere", [], "where, create, update"],
                ["findWhere", [], "where"],
                ["deleteById", [], "id"],
            ])("%s(%j) should report: %s", async (method, args, missing) => {
                const repo = buildRepo(method);

                const error = await catchAsyncError(() => repo[method]!(...args));

                expect(error).toBeInstanceOf(VSRepoError);
                expect(error.type).toBe(VSRepoErrorType.DYNAMIC);
                expect(error.message).toContain(`Missing parameters: ${missing}`);
                expect(logger.logError).toHaveBeenCalledWith(`Cannot run '${method}': Missing parameters: ${missing}`);
            });

            it("should not call the adapter when parameters are missing", async () => {
                const repo = buildRepo("findByNameAndAge");

                await catchAsyncError(() => repo.findByNameAndAge!("Ana"));

                expect(adapter.findMany).not.toHaveBeenCalled();
            });

            it("should not require arguments for the modifiers that inject their own value", async () => {
                const repo = buildRepo("findByNameIsNullAndActiveIsTrue");

                await repo.findByNameIsNullAndActiveIsTrue!();

                expect(adapter.findMany).toHaveBeenCalledWith({ name: null, active: true }, { db: "default-db" });
            });
        });

        describe("required arguments", () => {
            describe.each([undefined, null])("%s", empty => {
                it.each<[string, any[], string]>([
                    ["updateByName", ["Ana", empty], "data"],
                    ["updateManyByName", ["Ana", empty], "data"],
                    ["updateManyReturningByName", ["Ana", empty], "data"],
                    ["updateManyWhere", [{ name: "Ana" }, empty], "data"],
                    ["upsertByName", ["Ana", empty, { age: 2 }], "create"],
                    ["upsertByName", ["Ana", { age: 1 }, empty], "update"],
                    ["findWhere", [empty], "where"],
                    ["findAndCountWhere", [empty], "where"],
                    ["deleteWhere", [empty], "where"],
                    ["deleteManyWhere", [empty], "where"],
                    ["updateManyWhere", [empty, { age: 1 }], "where"],
                    ["upsertWhere", [empty, { age: 1 }, { age: 2 }], "where"],
                ])("%s(%j) should reject without calling the adapter", async (method, args, name) => {
                    const repo = buildRepo(method);

                    // with and without the options, since they change the position of the arguments
                    for (const callArgs of [args, [...args, { db: "tx" }]]) {
                        const error = await catchAsyncError(() => repo[method]!(...callArgs));

                        expect(error).toBeInstanceOf(VSRepoError);
                        expect(error.type).toBe(VSRepoErrorType.DYNAMIC);
                        expect(error.message).toContain(`The '${name}' argument must be provided`);
                    }

                    for (const fn of Object.values(adapter)) {
                        if (fn !== adapter.getDbClient) expect(fn).not.toHaveBeenCalled();
                    }
                });
            });

            it("should accept an empty where", async () => {
                const repo = buildRepo("deleteManyWhere");

                await repo.deleteManyWhere!({});

                expect(adapter.deleteMany).toHaveBeenCalledWith({}, { db: "default-db" });
            });

            it("should accept undefined in the conditions of a By", async () => {
                const repo = buildRepo("deleteManyByName");

                await repo.deleteManyByName!(undefined);

                expect(adapter.deleteMany).toHaveBeenCalledWith({ name: undefined }, { db: "default-db" });
            });
        });

        describe("ordering and pagination", () => {
            const defaultOrdering = [{ name: "ASC" }] as any;

            it("should not send order or pagination when none is defined", async () => {
                const repo = buildRepo("findByName");

                await repo.findByName!("Ana");

                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db" });
            });

            it("should use the pagination provided in the options", async () => {
                const repo = buildRepo("findByName");
                const pagination = { page: 1, size: 10 };

                await repo.findByName!("Ana", { pagination });

                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db", pagination });
            });

            it("should use the order provided in the options", async () => {
                const repo = buildRepo("findByName");
                const order = [{ age: "DESC" }];

                await repo.findByName!("Ana", { order });

                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db", order });
            });

            it.each([
                ["findByNameOrderByAge", [{ age: "ASC" }]],
                ["findByNameOrderByAgeAsc", [{ age: "ASC" }]],
                ["findByNameOrderByAgeDesc", [{ age: "DESC" }]],
                ["findByNameOrderByAgeAscAndNameDesc", [{ age: "ASC" }, { name: "DESC" }]],
                ["findByNameOrderByAgeDescAndIdAsc", [{ age: "DESC" }, { id: "ASC" }]],
            ])("%s should inject the ordering from the method name", async (method, expectedOrder) => {
                const repo = buildRepo(method);

                await repo[method]!("Ana");

                expect(adapter.findMany).toHaveBeenCalledWith(
                    { name: "Ana" },
                    { db: "default-db", order: expectedOrder },
                );
            });

            it("should read the order and the pagination from the arguments on PaginatedAndOrdered", async () => {
                const repo = buildRepo("findByNamePaginatedAndOrdered");
                const pagination = { page: 2, size: 5 };
                const order = [{ age: "DESC" }];

                await repo.findByNamePaginatedAndOrdered!("Ana", pagination, order);

                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db", order, pagination });
            });

            it("should read the order and the pagination from the arguments on OrderedAndPaginated", async () => {
                const repo = buildRepo("findByNameOrderedAndPaginated");
                const pagination = { page: 2, size: 5 };
                const order = [{ age: "DESC" }];

                await repo.findByNameOrderedAndPaginated!("Ana", order, pagination);

                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db", order, pagination });
            });

            it("should read only the pagination from the arguments on Paginated", async () => {
                const repo = buildRepo("findByNamePaginated");
                const pagination = { page: 3, size: 20 };

                await repo.findByNamePaginated!("Ana", pagination);

                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db", pagination });
            });

            it("should read only the order from the arguments on Ordered", async () => {
                const repo = buildRepo("findByNameOrdered");
                const order = [{ age: "DESC" }];

                await repo.findByNameOrdered!("Ana", order);

                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db", order });
            });

            it("should still accept the method options after the positional order and pagination", async () => {
                const repo = buildRepo("findByNamePaginatedAndOrdered");
                const pagination = { page: 1, size: 1 };
                const order = [{ age: "ASC" }];

                await repo.findByNamePaginatedAndOrdered!("Ana", pagination, order, { db: "tx", see: "all" });

                expect(mergeWheresResolver.resolve).toHaveBeenCalledWith("all", { name: "Ana" });
                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "tx", order, pagination });
            });

            it("should prefer the positional order over the one in the options", async () => {
                const repo = buildRepo("findByNameOrdered");
                const order = [{ age: "DESC" }];

                await repo.findByNameOrdered!("Ana", order, { order: [{ id: "ASC" }] });

                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db", order });
            });

            it("should use the order and the pagination of the options when the positional ones are undefined", async () => {
                const repo = buildRepo("findByNamePaginatedAndOrdered");
                const pagination = { limit: 3 };
                const order = [{ id: "ASC" }];

                await repo.findByNamePaginatedAndOrdered!("Ana", undefined, undefined, { order, pagination });

                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db", order, pagination });
            });

            it("should prefer the positional pagination over the one in the options", async () => {
                const repo = buildRepo("findByNamePaginated");
                const pagination = { limit: 3 };

                await repo.findByNamePaginated!("Ana", pagination, { pagination: { limit: 10 } });

                expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db", pagination });
            });

            it("should support ordering by name together with a positional pagination suffix", async () => {
                const repo = buildRepo("findByNameOrderByAgeDescPaginated");
                const pagination = { page: 1, size: 3 };

                await repo.findByNameOrderByAgeDescPaginated!("Ana", pagination);

                expect(adapter.findMany).toHaveBeenCalledWith(
                    { name: "Ana" },
                    { db: "default-db", order: [{ age: "DESC" }], pagination },
                );
            });

            describe("ordering precedence", () => {
                it("should use the repository default ordering", async () => {
                    resolver = new DynamicMethodsResolver(
                        logger,
                        adapter,
                        mergeWheresResolver,
                        relationsOptionsResolver,
                        defaultOrdering,
                    );
                    const repo = buildRepo("findByName");

                    await repo.findByName!("Ana");

                    expect(adapter.findMany).toHaveBeenCalledWith(
                        { name: "Ana" },
                        { db: "default-db", order: defaultOrdering },
                    );
                });

                it("should fall back to the injected and default orderings when the positional order is undefined", async () => {
                    resolver = new DynamicMethodsResolver(
                        logger,
                        adapter,
                        mergeWheresResolver,
                        relationsOptionsResolver,
                        defaultOrdering,
                    );
                    const injectOrdering = [{ age: "DESC" }] as any;

                    await buildRepo("findByNameOrdered").findByNameOrdered!("Ana", undefined);
                    await buildRepo("findByNameOrdered", { injectOrdering }).findByNameOrdered!("Ana", undefined);

                    expect(adapter.findMany).toHaveBeenNthCalledWith(
                        1,
                        { name: "Ana" },
                        { db: "default-db", order: defaultOrdering },
                    );
                    expect(adapter.findMany).toHaveBeenNthCalledWith(
                        2,
                        { name: "Ana" },
                        { db: "default-db", order: injectOrdering },
                    );
                });

                it("should prefer the injectOrdering of the decorator over the default ordering", async () => {
                    resolver = new DynamicMethodsResolver(
                        logger,
                        adapter,
                        mergeWheresResolver,
                        relationsOptionsResolver,
                        defaultOrdering,
                    );
                    const injectOrdering = [{ age: "DESC" }] as any;
                    const repo = buildRepo("findByName", { injectOrdering });

                    await repo.findByName!("Ana");

                    expect(adapter.findMany).toHaveBeenCalledWith(
                        { name: "Ana" },
                        { db: "default-db", order: injectOrdering },
                    );
                });

                it("should prefer the OrderBy of the method name over the decorator injectOrdering", async () => {
                    const repo = buildRepo("findByNameOrderByIdDesc", { injectOrdering: [{ age: "ASC" }] as any });

                    await repo.findByNameOrderByIdDesc!("Ana");

                    expect(adapter.findMany).toHaveBeenCalledWith(
                        { name: "Ana" },
                        { db: "default-db", order: [{ id: "DESC" }] },
                    );
                });

                it("should prefer the order in the options over every injected ordering", async () => {
                    resolver = new DynamicMethodsResolver(
                        logger,
                        adapter,
                        mergeWheresResolver,
                        relationsOptionsResolver,
                        defaultOrdering,
                    );
                    const repo = buildRepo("findByName", { injectOrdering: [{ age: "DESC" }] as any });
                    const order = [{ id: "ASC" }];

                    await repo.findByName!("Ana", { order });

                    expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db", order });
                });

                it("should not apply the default ordering to methods without ordering support", async () => {
                    resolver = new DynamicMethodsResolver(
                        logger,
                        adapter,
                        mergeWheresResolver,
                        relationsOptionsResolver,
                        defaultOrdering,
                    );
                    const repo = buildRepo("countByName");

                    await repo.countByName!("Ana");

                    expect(adapter.count).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db" });
                });
            });

            describe("supported prefixes", () => {
                it.each([
                    ["findOneByNameOrderByAgeDesc", "findOne"],
                    ["findOneOrThrowByNameOrderByAgeDesc", "findOneOrThrow"],
                    ["findByNameOrderByAgeDesc", "findMany"],
                ])("%s should apply the ordering", async (method, adapterMethod) => {
                    const repo = buildRepo(method);

                    await repo[method]!("Ana");

                    expect((adapter as any)[adapterMethod]).toHaveBeenCalledWith(
                        { name: "Ana" },
                        { db: "default-db", order: [{ age: "DESC" }] },
                    );
                });

                it("should apply the ordering on the Where variants", async () => {
                    const repo = buildRepo("findWhereOrdered");
                    const order = [{ age: "DESC" }];

                    await repo.findWhereOrdered!({ name: "Ana" }, order);

                    expect(adapter.findMany).toHaveBeenCalledWith({ name: "Ana" }, { db: "default-db", order });
                });
            });

            describe("unsupported prefixes", () => {
                it.each([
                    "countByNameOrdered",
                    "countByNamePaginated",
                    "countByNameOrderByAge",
                    "existsByNameOrdered",
                    "deleteByNamePaginated",
                    "deleteManyByNameOrderByAge",
                    "updateByIdOrdered",
                    "upsertByIdPaginated",
                ])("%s should throw a RESOLVER error", method => {
                    const error = catchError(() => buildRepo(method));

                    expect(error).toBeInstanceOf(VSRepoError);
                    expect(error.type).toBe(VSRepoErrorType.RESOLVER);
                    expect(error.message).toContain(
                        `This dynamic method prefix doesn't support the ordering or pagination modifiers: ${method}`,
                    );
                    expect(logger.logError).toHaveBeenCalled();
                });
            });
        });

        describe("debug mode", () => {
            beforeEach(() => {
                vi.mocked(logger.getLogLevel).mockReturnValue(VSLogLevel.DEBUG);
            });

            it("should log how many methods are being resolved", () => {
                buildRepo("findByName");

                expect(logger.logDebug).toHaveBeenCalledWith("Resolving 1 dynamic method(s)...");
            });

            it("should log a preview of the args with positional placeholders", () => {
                buildRepo("findByNameAndAge");

                expect(logger.logDebug).toHaveBeenCalledWith("Args preview for findByNameAndAge:", {
                    where: { name: "<args>[0]", age: "<args>[1]" },
                    options: {},
                });
            });

            it("should log the placeholders of the positional pagination and order", () => {
                buildRepo("findByNamePaginatedAndOrdered");

                expect(logger.logDebug).toHaveBeenCalledWith("Args preview for findByNamePaginatedAndOrdered:", {
                    where: { name: "<args>[0]" },
                    options: { pagination: "<args>[1]", order: "<args>[2]" },
                });
            });

            it("should log the placeholder of a Where variant", () => {
                buildRepo("findWhere");

                expect(logger.logDebug).toHaveBeenCalledWith("Args preview for findWhere:", {
                    where: "<args>[0]",
                    options: {},
                });
            });

            it("should not include the db in the preview", () => {
                buildRepo("findByName");

                const preview = vi
                    .mocked(logger.logDebug)
                    .mock.calls.find(([text]) => text.startsWith("Args preview"))!;

                expect(preview[1].options).not.toHaveProperty("db");
            });

            it("should not call the adapter while generating the preview", () => {
                buildRepo("findByName");

                expect(adapter.findMany).not.toHaveBeenCalled();
            });
        });

        describe("when not in debug mode", () => {
            it("should not log the args preview", () => {
                buildRepo("findByName");

                const texts = vi.mocked(logger.logDebug).mock.calls.map(([text]) => text);

                expect(texts).toEqual(["Resolving 1 dynamic method(s)..."]);
            });
        });
    });

    describe("resolveQueries", () => {
        function buildQueryRepo(method: string, sql: string, options?: QueryMethodOptions, customResolver = resolver) {
            class Repository {}

            QueryMethod(sql, options)(Repository.prototype, method);

            const repo = new Repository() as any;
            const count = customResolver.resolveQueries(repo);

            return { repo: repo as Record<string, (...args: any[]) => Promise<any>>, count };
        }

        beforeEach(() => {
            vi.mocked(adapter.query).mockResolvedValue([] as any);
        });

        it("should return the number of resolved query methods", () => {
            class UserRepository {
                @QueryMethod("select * from user")
                declare findAll: any;

                @QueryMethod("delete from user", { modifying: true })
                declare removeAll: any;
            }

            const repo = new UserRepository();

            expect(resolver.resolveQueries(repo as any)).toBe(2);
            expect(repo.findAll).toBeTypeOf("function");
            expect(repo.removeAll).toBeTypeOf("function");
        });

        it("should return 0 when the repository has no query methods", () => {
            class UserRepository {}

            expect(resolver.resolveQueries(new UserRepository() as any)).toBe(0);
        });

        it("should log how many query methods are being resolved", () => {
            buildQueryRepo("findAll", "select * from user");

            expect(logger.logDebug).toHaveBeenCalledWith("Resolving 1 query method(s)...");
        });

        it("should resolve the query methods inherited from a parent repository", () => {
            class BaseRepository {
                @QueryMethod("select 1")
                declare ping: any;
            }

            class UserRepository extends BaseRepository {
                @QueryMethod("select * from user")
                declare findAll: any;
            }

            const repo = new UserRepository();

            expect(resolver.resolveQueries(repo as any)).toBe(2);
            expect(repo.ping).toBeTypeOf("function");
        });

        it("should resolve a redeclared query method only once using the child definition", async () => {
            class BaseRepository {
                @QueryMethod("select 1")
                declare ping: any;
            }

            class UserRepository extends BaseRepository {
                @QueryMethod("select 2")
                declare ping: any;
            }

            const repo = new UserRepository();

            expect(resolver.resolveQueries(repo as any)).toBe(1);

            await repo.ping();

            expect(adapter.query).toHaveBeenCalledWith("select 2", {
                db: "default-db",
                args: [],
                modifying: false,
            });
        });

        it("should compile the vs placeholders using the adapter placeholder", async () => {
            const { repo } = buildQueryRepo("findByName", "select * from user where name = ?1 and age > ?2");

            await repo.findByName!("Ana", 18);

            expect(adapter.getPlaceholder).toHaveBeenCalled();
            expect(adapter.query).toHaveBeenCalledWith("select * from user where name = ? and age > ?", {
                db: "default-db",
                args: ["Ana", 18],
                modifying: false,
            });
        });

        it("should use the placeholder format of the adapter", async () => {
            vi.mocked(adapter.getPlaceholder).mockImplementation(index => `$${index + 1}`);
            const { repo } = buildQueryRepo("findByName", "select * from user where name = ?1 and age > ?2");

            await repo.findByName!("Ana", 18);

            expect(adapter.query).toHaveBeenCalledWith("select * from user where name = $1 and age > $2", {
                db: "default-db",
                args: ["Ana", 18],
                modifying: false,
            });
        });

        it("should send the query as-is when vsPlaceholders is disabled", async () => {
            resolver = new DynamicMethodsResolver(
                logger,
                adapter,
                mergeWheresResolver,
                relationsOptionsResolver,
                undefined,
                false,
            );
            const { repo } = buildQueryRepo("findByName", "select * from user where name = $1");

            await repo.findByName!("Ana");

            expect(adapter.getPlaceholder).not.toHaveBeenCalled();
            expect(adapter.query).toHaveBeenCalledWith("select * from user where name = $1", {
                db: "default-db",
                args: ["Ana"],
                modifying: false,
            });
        });

        it("should use the db wrapped in a DbArg and not send it as a query arg", async () => {
            const { repo } = buildQueryRepo("findByName", "select * from user where name = ?1");

            await repo.findByName!("Ana", new DbArg("tx" as any));

            expect(adapter.getDbClient).not.toHaveBeenCalled();
            expect(adapter.query).toHaveBeenCalledWith("select * from user where name = ?", {
                db: "tx",
                args: ["Ana"],
                modifying: false,
            });
        });

        it("should use the default db when the DbArg wraps undefined, without sending it as a query arg", async () => {
            resolver = new DynamicMethodsResolver(
                logger,
                adapter,
                mergeWheresResolver,
                relationsOptionsResolver,
                undefined,
                false,
            );
            const { repo } = buildQueryRepo("findByName", "select * from user where name = $1");

            await repo.findByName!("Ana", new DbArg(undefined));

            expect(adapter.query).toHaveBeenCalledWith("select * from user where name = $1", {
                db: "default-db",
                args: ["Ana"],
                modifying: false,
            });
        });

        it("should pass the modifying flag to the adapter", async () => {
            const { repo } = buildQueryRepo("deactivate", "update user set active = false where id = ?1", {
                modifying: true,
            });

            await repo.deactivate!("1");

            expect(adapter.query).toHaveBeenCalledWith("update user set active = false where id = ?", {
                db: "default-db",
                args: ["1"],
                modifying: true,
            });
        });

        it("should return the adapter result as-is by default", async () => {
            const rows = [{ id: "1" }, { id: "2" }];
            vi.mocked(adapter.query).mockResolvedValue(rows as any);
            const { repo } = buildQueryRepo("findAll", "select * from user");

            await expect(repo.findAll!()).resolves.toBe(rows);
        });

        it("should collapse the result to the first row on singleResult", async () => {
            vi.mocked(adapter.query).mockResolvedValue([{ id: "1" }, { id: "2" }] as any);
            const { repo } = buildQueryRepo("findFirst", "select * from user", { singleResult: true });

            await expect(repo.findFirst!()).resolves.toEqual({ id: "1" });
        });

        it("should resolve to null on singleResult when there are no rows", async () => {
            vi.mocked(adapter.query).mockResolvedValue([] as any);
            const { repo } = buildQueryRepo("findFirst", "select * from user", { singleResult: true });

            await expect(repo.findFirst!()).resolves.toBeNull();
        });

        it("should not collapse a non-array result on singleResult", async () => {
            vi.mocked(adapter.query).mockResolvedValue(3 as any);
            const { repo } = buildQueryRepo("deactivate", "update user set active = false", {
                modifying: true,
                singleResult: true,
            });

            await expect(repo.deactivate!()).resolves.toBe(3);
        });

        it("should log the resolved query in debug", async () => {
            const { repo } = buildQueryRepo("findByName", "select * from user where name = ?1", {
                singleResult: true,
            });

            await repo.findByName!("Ana");

            expect(logger.logDebug).toHaveBeenCalledWith("Running QueryMethod 'findByName':", {
                query: "select * from user where name = ?",
                args: ["Ana"],
                modifying: false,
                singleResult: true,
            });
        });
    });

    describe("replacing the decorator of an inherited method", () => {
        const SQL = "select * from user where name = ?1";

        const run = async (Repository: new () => object, method = "findByName") => {
            const repo = new Repository() as any;

            vi.mocked(adapter.findMany).mockClear();
            vi.mocked(adapter.query).mockClear();
            resolver.resolve(repo);
            resolver.resolveQueries(repo);
            await repo[method]("Ana");

            return {
                dynamic: vi.mocked(adapter.findMany).mock.calls.length,
                query: vi.mocked(adapter.query).mock.calls.length,
            };
        };

        it("should replace the parent's @QueryMethod with the child's @DynamicMethod, without changing the parent", async () => {
            class Parent {
                @QueryMethod(SQL)
                declare findByName: any;
            }
            class Child extends Parent {
                @DynamicMethod()
                declare findByName: any;
            }
            class Grandchild extends Child {}

            await expect(run(Child)).resolves.toEqual({ dynamic: 1, query: 0 });
            await expect(run(Grandchild)).resolves.toEqual({ dynamic: 1, query: 0 });
            await expect(run(Parent)).resolves.toEqual({ dynamic: 0, query: 1 });
        });

        it("should replace it whether the child's other @QueryMethod comes before or after", async () => {
            class Parent {
                @QueryMethod(SQL)
                declare findByName: any;
            }
            class Before extends Parent {
                @QueryMethod(SQL)
                declare other: any;

                @DynamicMethod()
                declare findByName: any;
            }
            class After extends Parent {
                @DynamicMethod()
                declare findByName: any;

                @QueryMethod(SQL)
                declare other: any;
            }

            for (const Child of [Before, After]) {
                await expect(run(Child)).resolves.toEqual({ dynamic: 1, query: 0 });
                await expect(run(Child, "other")).resolves.toEqual({ dynamic: 0, query: 1 });
            }
            await expect(run(Parent)).resolves.toEqual({ dynamic: 0, query: 1 });
        });

        it("should replace the parent's @DynamicMethod with the child's @QueryMethod, without changing the parent", async () => {
            class Parent {
                @DynamicMethod()
                declare findByName: any;
            }
            class Child extends Parent {
                @QueryMethod(SQL)
                declare findByName: any;
            }

            await expect(run(Child)).resolves.toEqual({ dynamic: 0, query: 1 });
            expect(resolver.resolve(new Child() as any)).toBe(0);
            await expect(run(Parent)).resolves.toEqual({ dynamic: 1, query: 0 });
        });

        it("should not resolve the name of a @DynamicMethod that was replaced", async () => {
            class Parent {
                @DynamicMethod()
                declare customSearch: any;
            }
            class Child extends Parent {
                @QueryMethod(SQL)
                declare customSearch: any;
            }

            await expect(run(Child, "customSearch")).resolves.toEqual({ dynamic: 0, query: 1 });
        });
    });
});
