import { VSRepoAdapterError } from "../../errors/VSRepoAdapterError.js";
import { VSRepoError } from "../../errors/VSRepoError.js";
import { Ordering } from "../../types/utils/ordering.type.js";
import { SeeMode } from "../../types/utils/see-mode.type.js";
import { VSRepoRelations } from "../../types/vsrepo/vsrepo-relations.type.js";
import { VSRepoRelationsOptions } from "../../types/vsrepo/vsrepo-relations-options.type.js";
import { VSRepoSelect } from "../../types/vsrepo/vsrepo-select.type.js";
import { VSRepoWhere } from "../../types/vsrepo/vsrepo-where.type.js";
import { VSRepoAdapter } from "../../VSRepoAdapter.js";
import { AdapterErrorCode } from "../enums/adapter-error-code.enum.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import { RelationsOptionsResolver } from "../resolvers/relations-options.resolver.js";
import { MergeWheresResolver } from "../resolvers/merge-wheres.resolver.js";
import { getVsPlaceholder } from "./placeholder-fns.util.js";
import { VSLogger } from "./vs-logger.util.js";
import { VSQueryBuilder } from "./vs-query-builder.util.js";

type User = {
    id: string;
    name: string;
    age: number;
    deletedAt: Date | null;
    address: { city: string; state: string } | null;
    posts: { id: string; title: string; published: boolean; createdAt: Date }[];
};

describe("VSRawQueryBuilder", () => {
    const db = { db: 100 };
    let adapter: VSRepoAdapter<User>;
    let logger: VSLogger;
    let qb: VSQueryBuilder<User>;
    let mergeWheresResolver: MergeWheresResolver<User>;

    beforeEach(() => {
        adapter = {
            getPlaceholder: vi.fn(getVsPlaceholder),
            query: vi.fn(),
            findMany: vi.fn(),
            findOne: vi.fn(),
            findOneOrThrow: vi.fn(),
            count: vi.fn(),
            exists: vi.fn(),
        } as any;
        logger = { logDebug: vi.fn() } as any;
        mergeWheresResolver = { resolve: vi.fn() };
        qb = new VSQueryBuilder<User>(
            db,
            adapter,
            mergeWheresResolver,
            logger,
            new RelationsOptionsResolver(
                { repositoryName: "Repository", mergeWheresResolver: mergeWheresResolver },
                new Map(),
                logger,
            ),
        );
    });

    it("should be defined", () => {
        expect(qb).toBeDefined();
    });

    describe("select", () => {
        it("should call the adapter with the provided select", async () => {
            const select: VSRepoSelect<User> = { id: true, name: true };
            const returned = [{ id: "123", name: "joao" }] as any;

            vi.spyOn(adapter, "findMany").mockResolvedValue(returned);

            const result = await qb.select(select).getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(undefined, expect.objectContaining({ select }));
            expect(result).toBe(returned);
        });

        it("should call with no select", async () => {
            const returned = [{ id: "123", name: "joao" }] as any;

            vi.spyOn(adapter, "findMany").mockResolvedValue(returned);

            const result = await qb.getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(
                undefined,
                expect.not.objectContaining({ select: expect.anything() }),
            );
            expect(result).toBe(returned);
        });
    });

    describe("relations", () => {
        it("should call the adapter with the provided relations", async () => {
            const relations: VSRepoRelations<User> = { address: true };
            const returned = [{ id: "123", name: "joao", address: { city: "tal", state: "tal" } }] as any;

            vi.spyOn(adapter, "findMany").mockResolvedValue(returned);

            const result = await qb.relations(relations).getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(undefined, expect.objectContaining({ relations }));
            expect(result).toBe(returned);
        });

        it("should call with no relations", async () => {
            const returned = [{ id: "123", name: "joao" }] as any;

            vi.spyOn(adapter, "findMany").mockResolvedValue(returned);

            const result = await qb.getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(
                undefined,
                expect.not.objectContaining({ relations: expect.anything() }),
            );
            expect(result).toBe(returned);
        });
    });

    describe("adapterOptions", () => {
        const adapterOptions = { lockVersion: 3 };

        it("should forward adapterOptions to every read terminal method", async () => {
            vi.spyOn(adapter, "findMany").mockResolvedValue([]);
            vi.spyOn(adapter, "findOne").mockResolvedValue(null);
            vi.spyOn(adapter, "findOneOrThrow").mockResolvedValue({} as any);

            qb.adapterOptions(adapterOptions);
            await qb.getResult();
            await qb.getOneResult();
            await qb.getOneResultOrThrow();

            for (const method of ["findMany", "findOne", "findOneOrThrow"] as const) {
                expect(adapter[method]).toHaveBeenCalledWith(undefined, expect.objectContaining({ adapterOptions }));
            }
        });

        it("should forward adapterOptions to count and exists", async () => {
            vi.spyOn(adapter, "count").mockResolvedValue(0);
            vi.spyOn(adapter, "exists").mockResolvedValue(false);

            qb.adapterOptions(adapterOptions);
            await qb.getCount();
            await qb.getExistence();

            expect(adapter.count).toHaveBeenCalledWith(undefined, expect.objectContaining({ adapterOptions }));
            expect(adapter.exists).toHaveBeenCalledWith(undefined, expect.objectContaining({ adapterOptions }));
        });

        it("should forward adapterOptions to both adapter's methods in getResultAndCount", async () => {
            vi.spyOn(adapter, "findMany").mockResolvedValue([]);
            vi.spyOn(adapter, "count").mockResolvedValue(0);

            await qb.adapterOptions(adapterOptions).getResultAndCount();

            expect(adapter.findMany).toHaveBeenCalledWith(undefined, expect.objectContaining({ adapterOptions }));
            expect(adapter.count).toHaveBeenCalledWith(undefined, expect.objectContaining({ adapterOptions }));
        });

        it("should replace the previous adapterOptions", async () => {
            vi.spyOn(adapter, "findMany").mockResolvedValue([]);

            await qb.adapterOptions({ a: 1 }).adapterOptions({ b: 2 }).getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(
                undefined,
                expect.objectContaining({ adapterOptions: { b: 2 } }),
            );
        });

        it("should keep the adapterOptions in the clone without sharing later changes with the original", async () => {
            vi.spyOn(adapter, "findMany").mockResolvedValue([]);

            const qb2 = qb.adapterOptions({ a: 1 }).clone();
            qb2.adapterOptions({ a: 2 });

            await qb.getResult();
            await qb2.getResult();

            expect(adapter.findMany).toHaveBeenNthCalledWith(
                1,
                undefined,
                expect.objectContaining({ adapterOptions: { a: 1 } }),
            );
            expect(adapter.findMany).toHaveBeenNthCalledWith(
                2,
                undefined,
                expect.objectContaining({ adapterOptions: { a: 2 } }),
            );
        });

        it("should not send the key when adapterOptions isn't set", async () => {
            vi.spyOn(adapter, "findMany").mockResolvedValue([]);

            await qb.getResult();

            expect(Object.keys(vi.mocked(adapter.findMany).mock.lastCall![1]!)).not.toContain("adapterOptions");
        });
    });

    describe("relationsOptions", () => {
        const relationsOptions: VSRepoRelationsOptions<User> = {
            posts: { where: { published: true }, order: { createdAt: "desc" }, pagination: { limit: 10, offset: 5 } },
            address: { where: { city: "tal" } },
        };

        it("should call the adapter with the provided relationsOptions", async () => {
            const relations: VSRepoRelations<User> = { posts: true, address: true };
            const returned = [{ id: "123", name: "joao", posts: [] }] as any;

            vi.spyOn(adapter, "findMany").mockResolvedValue(returned);

            const result = await qb.relations(relations).relationsOptions(relationsOptions).getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(
                undefined,
                expect.objectContaining({ relations, relationsOptions }),
            );
            expect(result).toBe(returned);
        });

        it("should call the adapter with the relationsOptions of every read terminal method", async () => {
            vi.spyOn(adapter, "findMany").mockResolvedValue([]);
            vi.spyOn(adapter, "findOne").mockResolvedValue(null);
            vi.spyOn(adapter, "findOneOrThrow").mockResolvedValue({} as any);

            qb.relationsOptions(relationsOptions);
            await qb.getResult();
            await qb.getOneResult();
            await qb.getOneResultOrThrow();

            for (const method of ["findMany", "findOne", "findOneOrThrow"] as const) {
                expect(adapter[method]).toHaveBeenCalledWith(undefined, expect.objectContaining({ relationsOptions }));
            }
        });

        it("should call with no relationsOptions", async () => {
            const returned = [{ id: "123", name: "joao" }] as any;

            vi.spyOn(adapter, "findMany").mockResolvedValue(returned);

            const result = await qb.getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(
                undefined,
                expect.not.objectContaining({ relationsOptions: expect.anything() }),
            );
            expect(result).toBe(returned);
        });

        it("should replace the previous relationsOptions instead of merging them", async () => {
            vi.spyOn(adapter, "findMany").mockResolvedValue([]);

            await qb
                .relationsOptions({ posts: { pagination: { limit: 1 } } })
                .relationsOptions({ address: { where: { city: "tal" } } })
                .getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(
                undefined,
                expect.objectContaining({ relationsOptions: { address: { where: { city: "tal" } } } }),
            );
        });

        it("should return the qb itself, to allow chaining", () => {
            expect(qb.relationsOptions(relationsOptions)).toBe(qb);
        });
    });

    describe("where", () => {
        it("should call the adapter with the provided where", async () => {
            const where: VSRepoWhere<User> = { name: "joao" };
            const returned = [{ id: "123", name: "joao", age: 99 }] as any;

            vi.spyOn(adapter, "findMany").mockResolvedValue(returned);
            vi.spyOn(mergeWheresResolver, "resolve").mockImplementation((_, val) => val ?? {});

            const result = await qb.where(where).getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(where, expect.objectContaining({}));
            expect(mergeWheresResolver.resolve).toHaveBeenCalledWith("active", where);
            expect(result).toBe(returned);
        });

        it("should call with no where", async () => {
            const returned = [{ id: "123", name: "joao", age: 99 }] as any;

            vi.spyOn(adapter, "findMany").mockResolvedValue(returned);
            vi.spyOn(mergeWheresResolver, "resolve").mockImplementation((_, val) => val ?? {});

            const result = await qb.getResult();

            expect(adapter.findMany).toHaveBeenCalledWith({}, expect.objectContaining({}));
            expect(mergeWheresResolver.resolve).toHaveBeenCalledWith("active", undefined);
            expect(result).toBe(returned);
        });
    });

    describe("orderBy", () => {
        it("should call the adapter with the provided orderBy", async () => {
            const orderBy: Ordering<User> = { name: "ASC" };
            const returned = [{ id: "123", name: "joao", address: { city: "tal", state: "tal" } }] as any;

            vi.spyOn(adapter, "findMany").mockResolvedValue(returned);

            const result = await qb.orderBy(orderBy).getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(undefined, expect.objectContaining({ order: orderBy }));
            expect(result).toBe(returned);
        });

        it("should call with no orderBy", async () => {
            const returned = [{ id: "123", name: "joao" }] as any;

            vi.spyOn(adapter, "findMany").mockResolvedValue(returned);

            const result = await qb.getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(
                undefined,
                expect.not.objectContaining({ order: expect.anything() }),
            );
            expect(result).toBe(returned);
        });
    });

    describe("limit", () => {
        it("should call the adapter with the provided limit", async () => {
            const limit = 10;
            const returned = [{ id: "123", name: "joao", address: { city: "tal", state: "tal" } }] as any;

            vi.spyOn(adapter, "findMany").mockResolvedValue(returned);

            const result = await qb.limit(limit).getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(
                undefined,
                expect.objectContaining({ pagination: { limit } }),
            );
            expect(result).toBe(returned);
        });

        it("should call with no limit", async () => {
            const returned = [{ id: "123", name: "joao" }] as any;

            vi.spyOn(adapter, "findMany").mockResolvedValue(returned);

            const result = await qb.getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(
                undefined,
                expect.not.objectContaining({ pagination: expect.anything() }),
            );
            expect(result).toBe(returned);
        });

        it("should throw if the value is negative", async () => {
            let thrown: any;

            try {
                qb.limit(-1);
                throw new Error("never");
            } catch (err) {
                thrown = err;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });

        it("should throw if the value is not integer", async () => {
            let thrown: any;

            try {
                qb.limit(1.5);
                throw new Error("never");
            } catch (err) {
                thrown = err;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });
    });

    describe("offset", () => {
        it("should call the adapter with the provided offset", async () => {
            const offset = 10;
            const returned = [{ id: "123", name: "joao", address: { city: "tal", state: "tal" } }] as any;

            vi.spyOn(adapter, "findMany").mockResolvedValue(returned);

            const result = await qb.offset(offset).getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(
                undefined,
                expect.objectContaining({ pagination: { offset } }),
            );
            expect(result).toBe(returned);
        });

        it("should call with no offset", async () => {
            const returned = [{ id: "123", name: "joao" }] as any;

            vi.spyOn(adapter, "findMany").mockResolvedValue(returned);

            const result = await qb.getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(
                undefined,
                expect.not.objectContaining({ pagination: expect.anything() }),
            );
            expect(result).toBe(returned);
        });

        it("should throw if the value is negative", async () => {
            let thrown: any;

            try {
                qb.offset(-1);
                throw new Error("never");
            } catch (err) {
                thrown = err;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });

        it("should throw if the value is not integer", async () => {
            let thrown: any;

            try {
                qb.offset(1.5);
                throw new Error("never");
            } catch (err) {
                thrown = err;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });
    });

    describe("see", () => {
        it("should call the adapter with the provided see restriction", async () => {
            const see: SeeMode = "all";
            const returned = [{ id: "123", name: "joao", address: { city: "tal", state: "tal" } }] as any;
            const filter: VSRepoWhere<User> = { age: 18 };

            vi.spyOn(adapter, "findMany").mockResolvedValue(returned);
            vi.spyOn(mergeWheresResolver, "resolve").mockReturnValue(filter);

            const result = await qb.where(filter).see(see).getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(filter, expect.objectContaining({}));
            expect(mergeWheresResolver.resolve).toHaveBeenCalledWith("all", filter);
            expect(result).toBe(returned);
        });

        it("should use 'active by default'", async () => {
            const returned = [{ id: "123", name: "joao", address: { city: "tal", state: "tal" } }] as any;
            const filter: VSRepoWhere<User> = { age: 18 };
            const filterWithSoftDelete = { ...filter, deletedAt: null };

            vi.spyOn(adapter, "findMany").mockResolvedValue(returned);
            vi.spyOn(mergeWheresResolver, "resolve").mockReturnValue(filterWithSoftDelete);

            const result = await qb.where(filter).getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(filterWithSoftDelete, expect.objectContaining({}));
            expect(mergeWheresResolver.resolve).toHaveBeenCalledWith("active", filter);
            expect(result).toBe(returned);
        });
    });

    describe("setDb", () => {
        it("should replace the instance's db", () => {
            const db2 = { db: 234 };

            vi.spyOn(logger, "logDebug").mockReturnValue(undefined);

            qb.setDb(db2);

            expect((qb as any).db).toBe(db2);
        });

        it("should call the adapter with the provided db", async () => {
            const db2 = { db: 234 };

            vi.spyOn(logger, "logDebug").mockReturnValue(undefined);
            vi.spyOn(adapter, "findMany").mockResolvedValue([]);

            await qb.setDb(db2).getResult();

            expect((qb as any).db).toBe(db2);

            expect(adapter.findMany).toHaveBeenCalledWith(undefined, { db: db2 });
        });

        it.each<["getResultAndCount" | "getCursorResult"]>([["getResultAndCount"], ["getCursorResult"]])(
            "%s should run the count with the same db and adapterOptions when the builder changes in between",
            async method => {
                const adapterOptions = { hint: "a" };

                qb.orderBy({ id: "asc" }).limit(1).adapterOptions(adapterOptions);

                vi.spyOn(adapter, "findMany").mockImplementation(async () => {
                    qb.setDb({ db: 234 }).adapterOptions({ hint: "b" });

                    return [];
                });
                vi.spyOn(mergeWheresResolver, "resolve").mockReturnValue({});

                await qb[method]({ count: true });

                expect(adapter.findMany).toHaveBeenCalledWith({}, expect.objectContaining({ db, adapterOptions }));
                expect(adapter.count).toHaveBeenCalledWith({}, { db, adapterOptions });
            },
        );

        it("should return the adapter's instance", () => {
            const db2 = { db: 234 };

            const result = qb.setDb(db2);

            expect(result).toBe(qb);
        });
    });

    describe("clone", () => {
        it("should return a clone of the qb", () => {
            vi.spyOn(logger, "logDebug").mockReturnValue(undefined);

            const qb2 = qb
                .select({ id: true, name: true, age: true })
                .limit(10)
                .offset(2)
                .where({ deletedAt: null })
                .clone();

            expect(qb2).not.toBe(qb);
            expect({ ...qb }).toEqual({ ...qb2 });
        });

        it("should keep the relationsOptions in the clone without sharing later changes with the original", async () => {
            const relationsOptions: VSRepoRelationsOptions<User> = { posts: { pagination: { limit: 5 } } };
            vi.spyOn(adapter, "findMany").mockResolvedValue([]);

            const qb2 = qb.relationsOptions(relationsOptions).clone();
            qb2.relationsOptions({ posts: { pagination: { limit: 1 } } });

            await qb.getResult();
            await qb2.getResult();

            expect(adapter.findMany).toHaveBeenNthCalledWith(
                1,
                undefined,
                expect.objectContaining({ relationsOptions }),
            );
            expect(adapter.findMany).toHaveBeenNthCalledWith(
                2,
                undefined,
                expect.objectContaining({ relationsOptions: { posts: { pagination: { limit: 1 } } } }),
            );
        });

        it("a change in a clone should not change the original instance", () => {
            const qb2 = qb
                .select({ id: true, name: true, age: true })
                .limit(10)
                .offset(2)
                .where({ deletedAt: null })
                .clone();
            qb2.limit(40);

            const qb3 = qb2.clone().select({ id: true });

            expect(qb2).not.toBe(qb);
            expect(qb2).not.toBe(qb3);
            expect({ ...qb }).not.toEqual({ ...qb2 });
            expect({ ...qb2 }).not.toEqual({ ...qb3 });
        });
    });

    describe("getResult/getOneResult/getOneResultOrThrow/getCount/getExistence/getResultAndCount", () => {
        const mockWhere: VSRepoWhere<User> = { age: { gt: 18 } };
        const mockSelect: VSRepoSelect<User> = { id: true, name: true };
        const mockRelations = { address: true, posts: true };
        const mockRelationsOptions: VSRepoRelationsOptions<User> = {
            posts: { where: { published: true }, order: { createdAt: "desc" }, pagination: { limit: 3 } },
        };
        const mockOrder: Ordering<User> = { name: "ASC" };
        const mockLimit = 10;
        const mockOffset = 10;

        beforeEach(() => {
            vi.spyOn(mergeWheresResolver, "resolve").mockImplementation((_, val) => val ?? {});

            qb.select(mockSelect)
                .relations(mockRelations)
                .relationsOptions(mockRelationsOptions)
                .where(mockWhere)
                .see("all")
                .orderBy(mockOrder)
                .limit(mockLimit)
                .offset(mockOffset);
        });

        it("getResult should correct call the adapter", async () => {
            vi.spyOn(adapter, "findMany").mockResolvedValue([]);

            const result = await qb.getResult();

            expect(adapter.findMany).toHaveBeenCalledWith(mockWhere, {
                db,
                pagination: { limit: mockLimit, offset: mockOffset },
                order: mockOrder,
                select: mockSelect,
                relations: mockRelations,
                relationsOptions: mockRelationsOptions,
            });
            expect(result).toEqual([]);
        });

        it("getOneResult should correct call the adapter", async () => {
            vi.spyOn(adapter, "findOne").mockResolvedValue({ id: "uuid", name: "some guy" } as any);

            const result = await qb.getOneResult();

            expect(adapter.findOne).toHaveBeenCalledWith(mockWhere, {
                db,
                pagination: { limit: mockLimit, offset: mockOffset },
                order: mockOrder,
                select: mockSelect,
                relations: mockRelations,
                relationsOptions: mockRelationsOptions,
            });
            expect(result).toEqual({ id: "uuid", name: "some guy" });
        });

        it("getOneResultOrThrow should correct call the adapter", async () => {
            vi.spyOn(adapter, "findOneOrThrow").mockResolvedValue({ id: "uuid", name: "some guy" } as any);

            const result = await qb.getOneResultOrThrow();

            expect(adapter.findOneOrThrow).toHaveBeenCalledWith(mockWhere, {
                db,
                pagination: { limit: mockLimit, offset: mockOffset },
                order: mockOrder,
                select: mockSelect,
                relations: mockRelations,
                relationsOptions: mockRelationsOptions,
            });
            expect(result).toEqual({ id: "uuid", name: "some guy" });
        });

        it("getCount should correct call the adapter", async () => {
            vi.spyOn(adapter, "count").mockResolvedValue(2);

            const result = await qb.getCount();

            expect(adapter.count).toHaveBeenCalledWith(mockWhere, { db });
            expect(result).toEqual(2);
        });

        it("getExistence should correct call the adapter", async () => {
            vi.spyOn(adapter, "exists").mockResolvedValue(true);

            const result = await qb.getExistence();

            expect(adapter.exists).toHaveBeenCalledWith(mockWhere, { db });
            expect(result).toEqual(true);
        });

        it("getResultAndCount should correct call the adapter", async () => {
            vi.spyOn(adapter, "findMany").mockResolvedValue([]);
            vi.spyOn(adapter, "count").mockResolvedValue(0);

            const result = await qb.getResultAndCount();

            expect(adapter.findMany).toHaveBeenCalledWith(mockWhere, {
                db,
                pagination: { limit: mockLimit, offset: mockOffset },
                order: mockOrder,
                select: mockSelect,
                relations: mockRelations,
                relationsOptions: mockRelationsOptions,
            });
            expect(adapter.count).toHaveBeenCalledWith(mockWhere, {
                db,
            });
            expect(result).toEqual({ result: [], count: 0 });
        });

        it("execute should propragate an thrown error", async () => {
            vi.spyOn(adapter, "findMany").mockRejectedValue(
                new VSRepoAdapterError("some error", AdapterErrorCode.UNKNOWN, null),
            );

            await expect(qb.getResult()).rejects.toThrow(VSRepoAdapterError);

            expect(adapter.findMany).toHaveBeenCalledWith(mockWhere, {
                db,
                pagination: { limit: mockLimit, offset: mockOffset },
                order: mockOrder,
                select: mockSelect,
                relations: mockRelations,
                relationsOptions: mockRelationsOptions,
            });
        });
    });
    describe("getCursorResult", () => {
        type Item = { id: number; name: string; createdAt: Date };

        const date = new Date("2026-12-08T10:00:00.000Z");
        const order: Ordering<Item> = [{ createdAt: "desc" }, { id: "asc" }];
        const row = (id: number): Item => ({ id, name: `n${id}`, createdAt: date });

        let itemAdapter: VSRepoAdapter<Item>;
        let itemQb: VSQueryBuilder<Item>;

        const decode = (cursor: string) => JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
        const encode = (payload: object) => Buffer.from(JSON.stringify(payload)).toString("base64url");
        const cursorFor = (id: number) =>
            encode({ o: ["createdAt:desc", "id:asc"], v: [{ $d: date.toISOString() }, id] });

        beforeEach(() => {
            itemAdapter = { findMany: vi.fn(), count: vi.fn() } as any;
            itemQb = new VSQueryBuilder<Item>(
                db,
                itemAdapter,
                new MergeWheresResolver<Item>(),
                logger,
                new RelationsOptionsResolver(
                    { repositoryName: "Repository", mergeWheresResolver: new MergeWheresResolver() },
                    new Map(),
                    logger,
                ),
            ).orderBy(order);
        });

        it("should fetch one more than the page size and return the first page", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([row(1), row(2), row(3)]);

            const page = await itemQb
                .where({ name: { contains: "n" } })
                .limit(2)
                .getCursorResult();

            expect(itemAdapter.findMany).toHaveBeenCalledWith(
                { name: { contains: "n" } },
                { db, order, pagination: { limit: 3 } },
            );
            expect(page.items).toEqual([row(1), row(2)]);
            expect(page.hasNextPage).toBe(true);
            expect(page.hasPrevPage).toBe(false);
            expect(decode(page.startCursor!)).toEqual({
                o: ["createdAt:desc", "id:asc"],
                v: [{ $d: date.toISOString() }, 1],
            });
            expect(decode(page.endCursor!).v[1]).toBe(2);
            expect(page).not.toHaveProperty("totalCount");
        });

        it("should report no next page when there's no extra record", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([row(1), row(2)]);

            const page = await itemQb.limit(2).getCursorResult();

            expect(page.items).toHaveLength(2);
            expect(page.hasNextPage).toBe(false);
        });

        it("should return null cursors on an empty page", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([]);

            expect(await itemQb.limit(2).getCursorResult()).toEqual({
                items: [],
                startCursor: null,
                endCursor: null,
                hasNextPage: false,
                hasPrevPage: false,
            });
        });

        it("should add the keyset of an `after` string cursor, as an AND with the other filters", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([row(4)]);

            const page = await itemQb
                .where({ name: { contains: "n" } })
                .limit(2)
                .after(cursorFor(3))
                .getCursorResult();

            expect(itemAdapter.findMany).toHaveBeenCalledWith(
                {
                    name: { contains: "n" },
                    AND: [{ OR: [{ createdAt: { lt: date } }, { createdAt: date, id: { gt: 3 } }] }],
                },
                { db, order, pagination: { limit: 3 } },
            );
            expect((vi.mocked(itemAdapter.findMany).mock.calls[0]![0] as any).AND[0].OR[0].createdAt.lt).toBeInstanceOf(
                Date,
            );
            expect(page.hasPrevPage).toBe(true);
            expect(page.hasNextPage).toBe(false);
        });

        it("should merge the keyset with an existing AND object", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([]);

            await itemQb
                .where({ AND: { name: "x" } })
                .limit(2)
                .after(cursorFor(3))
                .getCursorResult();

            expect(itemAdapter.findMany).toHaveBeenCalledWith(
                {
                    AND: [{ name: "x" }, { OR: [{ createdAt: { lt: date } }, { createdAt: date, id: { gt: 3 } }] }],
                },
                { db, order, pagination: { limit: 3 } },
            );
        });

        it("should merge the keyset with an existing AND array, keeping its items", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([]);

            await itemQb
                .where({ AND: [{ name: "a" }, { name: "b" }] })
                .limit(2)
                .after(cursorFor(3))
                .getCursorResult();

            expect(itemAdapter.findMany).toHaveBeenCalledWith(
                {
                    AND: [
                        { name: "a" },
                        { name: "b" },
                        { OR: [{ createdAt: { lt: date } }, { createdAt: date, id: { gt: 3 } }] },
                    ],
                },
                { db, order, pagination: { limit: 3 } },
            );
        });

        it("should accept an object as `after`", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([]);

            await itemQb.limit(2).after(row(3)).getCursorResult();

            expect(itemAdapter.findMany).toHaveBeenCalledWith(
                { AND: [{ OR: [{ createdAt: { lt: date } }, { createdAt: date, id: { gt: 3 } }] }] },
                expect.anything(),
            );
        });

        it("should paginate backwards, inverting the order and returning the items in the original order", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([row(5), row(4), row(3)]);

            const page = await itemQb.limit(2).before(cursorFor(6)).getCursorResult();

            expect(itemAdapter.findMany).toHaveBeenCalledWith(
                { AND: [{ OR: [{ createdAt: { gt: date } }, { createdAt: date, id: { lt: 6 } }] }] },
                { db, order: [{ createdAt: "asc" }, { id: "desc" }], pagination: { limit: 3 } },
            );
            expect(page.items).toEqual([row(4), row(5)]);
            expect(page.hasPrevPage).toBe(true);
            expect(page.hasNextPage).toBe(true);
            expect(decode(page.startCursor!).v[1]).toBe(4);
            expect(decode(page.endCursor!).v[1]).toBe(5);
        });

        it("should paginate backwards without a cursor, from the end", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([row(5), row(4)]);

            const page = await itemQb.limit(2).before().getCursorResult();

            expect(itemAdapter.findMany).toHaveBeenCalledWith(
                {},
                { db, order: [{ createdAt: "asc" }, { id: "desc" }], pagination: { limit: 3 } },
            );
            expect(page.items).toEqual([row(4), row(5)]);
            expect(page.hasPrevPage).toBe(false);
            expect(page.hasNextPage).toBe(false);
        });

        it("should use the limit as the page size, going forwards when neither `after()` nor `before()` is called", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([row(1), row(2)]);

            const page = await itemQb.limit(1).getCursorResult();

            expect(itemAdapter.findMany).toHaveBeenCalledWith({}, { db, order, pagination: { limit: 2 } });
            expect(page.items).toEqual([row(1)]);
        });

        it("should paginate forwards from the start with `after()` without a position", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([row(1)]);

            const page = await itemQb.limit(2).after().getCursorResult();

            expect(itemAdapter.findMany).toHaveBeenCalledWith({}, { db, order, pagination: { limit: 3 } });
            expect(page.hasPrevPage).toBe(false);
        });

        it("should treat a `null` position (e.g. the cursor of an empty page) as no position", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([row(1)]);

            await itemQb.limit(2).after(null).getCursorResult();
            await itemQb.limit(2).before(null).getCursorResult();

            expect(vi.mocked(itemAdapter.findMany).mock.calls[0]![0]).toEqual({});
            expect(vi.mocked(itemAdapter.findMany).mock.calls[1]![0]).toEqual({});
        });

        it("should let the last of `after()`/`before()` prevail", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([]);

            await itemQb.limit(2).after(cursorFor(3)).before(cursorFor(6)).getCursorResult();
            await itemQb.limit(2).before(cursorFor(6)).after(cursorFor(3)).getCursorResult();

            expect(itemAdapter.findMany).toHaveBeenNthCalledWith(
                1,
                { AND: [{ OR: [{ createdAt: { gt: date } }, { createdAt: date, id: { lt: 6 } }] }] },
                { db, order: [{ createdAt: "asc" }, { id: "desc" }], pagination: { limit: 3 } },
            );
            expect(itemAdapter.findMany).toHaveBeenNthCalledWith(
                2,
                { AND: [{ OR: [{ createdAt: { lt: date } }, { createdAt: date, id: { gt: 3 } }] }] },
                { db, order, pagination: { limit: 3 } },
            );
        });

        it("should keep the position and direction of `after()`/`before()` across calls and in a clone", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([]);

            const qb = itemQb.limit(2).before(cursorFor(6));

            await qb.getCursorResult();
            await qb.clone().getCursorResult();

            const [first, second] = vi.mocked(itemAdapter.findMany).mock.calls;

            expect(second).toEqual(first);
            expect(first![1]).toMatchObject({ order: [{ createdAt: "asc" }, { id: "desc" }] });
        });

        it("should not change the original builder when changing the position of a clone", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([]);

            const qb = itemQb.limit(2).after(cursorFor(3));

            qb.clone().before(cursorFor(6));
            await qb.getCursorResult();

            expect(itemAdapter.findMany).toHaveBeenCalledWith(
                { AND: [{ OR: [{ createdAt: { lt: date } }, { createdAt: date, id: { gt: 3 } }] }] },
                { db, order, pagination: { limit: 3 } },
            );
        });

        it("should ignore `after()` and `before()` in the other terminal methods", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([]);

            await itemQb.limit(2).after(cursorFor(3)).getResult();

            expect(itemAdapter.findMany).toHaveBeenCalledWith({}, { db, order, pagination: { limit: 2 } });
        });

        it("should keep the select, relations, relationsOptions and adapterOptions", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([]);

            await itemQb
                .select({ id: true, createdAt: true })
                .adapterOptions({ lock: true })
                .limit(1)
                .getCursorResult();

            expect(itemAdapter.findMany).toHaveBeenCalledWith(
                {},
                {
                    db,
                    order,
                    pagination: { limit: 2 },
                    select: { id: true, createdAt: true },
                    adapterOptions: { lock: true },
                },
            );
        });

        it("should not count unless asked", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([row(1)]);

            await itemQb.limit(1).getCursorResult();
            await itemQb.limit(1).getCursorResult({ count: false });

            expect(itemAdapter.count).not.toHaveBeenCalled();
        });

        it("should count with the filter only, ignoring the cursor and the page size", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([row(4)]);
            vi.spyOn(itemAdapter, "count").mockResolvedValue(10);

            const page = await itemQb
                .where({ name: "x" })
                .adapterOptions({ some: 1 })
                .limit(2)
                .after(cursorFor(3))
                .getCursorResult({ count: true });

            expect(itemAdapter.count).toHaveBeenCalledWith({ name: "x" }, { db, adapterOptions: { some: 1 } });
            expect(page.totalCount).toBe(10);
        });

        it("should apply the soft delete mode, both in the page and in the count", async () => {
            const qbSoft = new VSQueryBuilder<Item>(
                db,
                itemAdapter,
                new MergeWheresResolver<Item>("deletedAt"),
                logger,
                new RelationsOptionsResolver(
                    { repositoryName: "Repository", mergeWheresResolver: new MergeWheresResolver() },
                    new Map(),
                    logger,
                ),
            ).orderBy(order);

            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([]);
            vi.spyOn(itemAdapter, "count").mockResolvedValue(0);

            await qbSoft.limit(1).after(cursorFor(1)).getCursorResult({ count: true });

            expect(vi.mocked(itemAdapter.findMany).mock.calls[0]![0]).toMatchObject({
                AND: expect.arrayContaining([{ deletedAt: null }]),
            });
            expect(itemAdapter.count).toHaveBeenCalledWith({ AND: [{ deletedAt: null }] }, expect.anything());
        });

        it("should throw without an orderBy", async () => {
            const noOrder = new VSQueryBuilder<Item>(
                db,
                itemAdapter,
                new MergeWheresResolver<Item>(),
                logger,
                new RelationsOptionsResolver(
                    { repositoryName: "Repository", mergeWheresResolver: new MergeWheresResolver() },
                    new Map(),
                    logger,
                ),
            );

            await expect(noOrder.limit(1).getCursorResult()).rejects.toThrow("requires an orderBy");
            expect(itemAdapter.findMany).not.toHaveBeenCalled();
        });

        it("should throw when an offset is set", async () => {
            await expect(itemQb.limit(1).offset(1).getCursorResult()).rejects.toThrow("doesn't support offset");
        });

        it("should throw without a page size", async () => {
            await expect(itemQb.getCursorResult()).rejects.toThrow("limit: The page size is required");
            await expect(itemQb.before(cursorFor(1)).getCursorResult()).rejects.toThrow(
                "limit: The page size is required",
            );
            expect(itemAdapter.findMany).not.toHaveBeenCalled();
        });

        it("should throw when the cursor was made with another orderBy", async () => {
            await expect(itemQb.orderBy({ id: "asc" }).limit(1).after(cursorFor(1)).getCursorResult()).rejects.toThrow(
                "different orderBy",
            );
        });

        it("should throw when an orderBy field isn't in the result", async () => {
            vi.spyOn(itemAdapter, "findMany").mockResolvedValue([{ name: "x" } as any]);

            await expect(itemQb.limit(1).getCursorResult()).rejects.toThrow("include it in the select");
        });

        it("should be able to paginate through every page", async () => {
            const all = [row(1), row(2), row(3), row(4), row(5)];

            vi.spyOn(itemAdapter, "findMany").mockImplementation(async (where: any, opts: any) => {
                const afterId = where?.AND?.[0]?.OR?.[1]?.id?.gt ?? 0;

                return all.filter(item => item.id > afterId).slice(0, opts.pagination.limit);
            });

            const seen: number[] = [];
            let after: string | undefined;

            for (;;) {
                const page = await itemQb.limit(2).after(after).getCursorResult();

                seen.push(...page.items.map(item => item.id));

                if (!page.hasNextPage) break;

                after = page.endCursor!;
            }

            expect(seen).toEqual([1, 2, 3, 4, 5]);
        });

        it("should log and propagate errors of the adapter", async () => {
            vi.spyOn(itemAdapter, "findMany").mockRejectedValue(
                new VSRepoAdapterError("some error", AdapterErrorCode.UNKNOWN, null),
            );

            await expect(itemQb.limit(1).getCursorResult()).rejects.toThrow(VSRepoAdapterError);
            expect(logger.logDebug).toHaveBeenCalledWith(
                "Running VSQueryBuilder's 'getCursorResult':",
                expect.objectContaining({ see: "active" }),
            );
        });
    });
});
