import "reflect-metadata";
import type { MockInstance } from "vitest";
import { DynamicMethod } from "./decorators/dynamic-method.decorator.js";
import { EnableSoftDelete } from "./decorators/enable-soft-delete.decorator.js";
import { VSLogLevel } from "./internal/enums/vs-log-level.enum.js";
import { VSRepoErrorType } from "./internal/enums/vsrepo-error-type.enum.js";
import { VSLogger } from "./internal/utils/vs-logger.util.js";
import { VSRepoEntityFields } from "./types/adapter/vsrepo-entity-fields.type.js";
import { MethodOptions } from "./types/utils/method-options.type.js";
import { RestrictMethodOptions } from "./types/utils/restrict-method-options.type.js";
import { SeeMode } from "./types/utils/see-mode.type.js";
import { VSRepoWhere } from "./types/vsrepo/vsrepo-where.type.js";
import { VSRepoConfig } from "./types/vsrepo/vsrepo-config.type.js";
import { VSRepoRelationsConfig } from "./types/vsrepo/vsrepo-relations-config.type.js";
import { VSRepoAdapter } from "./VSRepoAdapter.js";
import { VSRepository } from "./VSRepository.js";

interface Profile {
    id: string;
    deletedAt: Date | null;
}

interface Tag {
    id: string;
    posts: Post[];
}

interface User {
    id: string;
    deletedAt: Date | null;
    posts: Post[];
    profile: Profile | null;
}

interface Post {
    id: string;
    title: string;
    removedAt: Date | null;
    author: User;
    tags: Tag[];
}

interface Category {
    id: string;
    name: string;
    deletedAt: Date | null;
    parent: Category | null;
}

const ENTITY_FIELDS: Record<string, VSRepoEntityFields> = {
    User: {
        scalarFields: ["id", "deletedAt"],
        relations: { posts: { entityReference: "Post" }, profile: { entityReference: "Profile" } },
    },
    Post: {
        scalarFields: ["id", "title", "removedAt"],
        relations: { author: { entityReference: "User" }, tags: { entityReference: "Tag" } },
    },
    Profile: { scalarFields: ["id", "deletedAt"], relations: {} },
    Tag: { scalarFields: ["id"], relations: { posts: { entityReference: "Post" } } },
    Category: { scalarFields: ["id", "name", "deletedAt"], relations: { parent: { entityReference: "Category" } } },
};

const createAdapter = (entity: string, overrides: object = {}) => {
    const mocks = {
        getDbClient: vi.fn().mockReturnValue("db"),
        getPkName: vi.fn().mockReturnValue("id"),
        getEntityReference: vi.fn().mockReturnValue(entity),
        getEntityFields: vi.fn().mockReturnValue(ENTITY_FIELDS[entity]),
        findMany: vi.fn().mockResolvedValue([]),
        findOne: vi.fn().mockResolvedValue({ id: "1" }),
        count: vi.fn().mockResolvedValue(0),
        save: vi.fn(),
        exists: vi.fn().mockResolvedValue(true),
        update: vi.fn(),
        updateMany: vi.fn().mockResolvedValue(0),
        deleteMany: vi.fn().mockResolvedValue(0),
        sum: vi.fn().mockResolvedValue(0),
        ...overrides,
    };

    return mocks as typeof mocks & VSRepoAdapter<any>;
};

type Config<T> = Omit<VSRepoConfig<T, string>, "adapter"> & { adapter?: VSRepoAdapter<any> };

@EnableSoftDelete("deletedAt")
class UserRepository extends VSRepository<User, string> {
    @DynamicMethod()
    declare findById: (id: string, options?: MethodOptions<User>) => Promise<User[]>;

    @DynamicMethod()
    declare findByPostsSomeTitle: (title: string, options?: MethodOptions<User>) => Promise<User[]>;

    @DynamicMethod()
    declare countByPostsNone: (options?: RestrictMethodOptions<User>) => Promise<number>;

    constructor(config: Config<User>) {
        super({ adapter: createAdapter("User"), logLevel: VSLogLevel.NONE, ...config });
    }
}

@EnableSoftDelete("removedAt")
class PostRepository extends VSRepository<Post, string> {
    constructor(config: Config<Post>) {
        super({ adapter: createAdapter("Post"), logLevel: VSLogLevel.NONE, ...config });
    }
}

@EnableSoftDelete("deletedAt")
class ProfileRepository extends VSRepository<Profile, string> {
    constructor(config: Config<Profile>) {
        super({ adapter: createAdapter("Profile"), logLevel: VSLogLevel.NONE, ...config });
    }
}

class TagRepository extends VSRepository<Tag, string> {
    constructor(config: Config<Tag>) {
        super({ adapter: createAdapter("Tag"), logLevel: VSLogLevel.NONE, ...config });
    }
}

describe("VSRepository - soft delete in relations", () => {
    const ACTIVE_POSTS: VSRepoRelationsConfig<User> = { posts: { see: "active" } };

    let contextCount = 0;
    let contextName: string;
    let adapter: ReturnType<typeof createAdapter>;

    const makeUser = (config: Config<User> = {}) => new UserRepository({ adapter, contextName, ...config });

    /** `relationsOptions` received by the last call of an adapter method. */
    const received = (method: "findMany" | "findOne" | "save" = "findMany") =>
        adapter[method].mock.lastCall!.at(-1).relationsOptions;

    beforeEach(() => {
        contextName = `relations-${contextCount++}`;
        adapter = createAdapter("User");
    });

    describe("args preview of the dynamic methods (DEBUG)", () => {
        let logDebug: MockInstance<VSLogger["logDebug"]>;
        let logError: MockInstance<VSLogger["logError"]>;

        beforeEach(() => {
            vi.spyOn(VSLogger.prototype, "logInfo").mockImplementation(() => {});
            logDebug = vi.spyOn(VSLogger.prototype, "logDebug").mockImplementation(() => {});
            logError = vi.spyOn(VSLogger.prototype, "logError").mockImplementation(() => {});
        });

        afterEach(() => {
            vi.restoreAllMocks();
        });

        it("should not throw nor log an error when the related repository wasn't created yet", async () => {
            const repo = makeUser({ relationsConfig: ACTIVE_POSTS, logLevel: VSLogLevel.DEBUG });

            expect(logDebug).toHaveBeenCalledWith(
                expect.stringContaining("Args preview for findByPostsSomeTitle not available yet"),
            );
            expect(logError).not.toHaveBeenCalled();

            // the method itself still needs it
            await expect(repo.findByPostsSomeTitle("a")).rejects.toMatchObject({ type: VSRepoErrorType.RELATIONS });
            expect(logError).toHaveBeenCalled();

            new PostRepository({ contextName });
            await expect(repo.findByPostsSomeTitle("a")).resolves.toEqual([]);
        });

        it("should apply the relationsConfig of a relation of the entity with itself", () => {
            class CategoryRepository extends VSRepository<Category, string> {
                @DynamicMethod()
                declare findByParentWithName: (name: string) => Promise<Category[]>;
            }
            EnableSoftDelete("deletedAt")(CategoryRepository);

            new (CategoryRepository as any)({
                adapter: createAdapter("Category"),
                contextName,
                logLevel: VSLogLevel.DEBUG,
                relationsConfig: { parent: { see: "active" } },
            });

            const preview = logDebug.mock.calls.find(call => call[0] === "Args preview for findByParentWithName:");

            expect(JSON.stringify(preview?.[1])).toContain('{"deletedAt":null}');
        });
    });

    describe("relationsConfig", () => {
        it("should not filter relations that aren't configured", async () => {
            new PostRepository({ contextName });

            await makeUser().find({}, { relations: { posts: true } });

            expect(received()).toBeUndefined();
        });

        it("should filter a configured relation with the soft-delete field of the related repository", async () => {
            const repo = makeUser({ relationsConfig: ACTIVE_POSTS });
            new PostRepository({ contextName }); // registered after the repository that loads it

            await repo.find({}, { relations: { posts: true } });

            expect(received()).toEqual({ posts: { where: { AND: [{ removedAt: null }] } } });
        });

        it("should filter a relation loaded through select", async () => {
            new PostRepository({ contextName });

            await makeUser({ relationsConfig: ACTIVE_POSTS }).find({}, { select: { id: true, posts: { id: true } } });

            expect(received()).toEqual({ posts: { where: { AND: [{ removedAt: null }] } } });
        });

        it("should ignore relations when select is present", async () => {
            await makeUser({ relationsConfig: ACTIVE_POSTS }).find(
                {},
                { select: { id: true }, relations: { posts: true } },
            );

            expect(received()).toBeUndefined();
        });

        it("should not do anything to relations that aren't loaded", async () => {
            const repo = makeUser({ relationsConfig: ACTIVE_POSTS });

            await repo.find();
            expect(received()).toBeUndefined();

            await repo.find({}, { relations: { posts: false } });
            expect(received()).toBeUndefined();
        });

        it("should keep the other options of the relation and not change the given ones", async () => {
            new PostRepository({ contextName });
            const relationsOptions = { posts: { where: { title: "a" }, pagination: { limit: 1 } } };

            await makeUser({ relationsConfig: ACTIVE_POSTS }).find(
                {},
                { relations: { posts: true }, relationsOptions },
            );

            expect(received()).toEqual({
                posts: { where: { title: "a", AND: [{ removedAt: null }] }, pagination: { limit: 1 } },
            });
            expect(relationsOptions).toEqual({ posts: { where: { title: "a" }, pagination: { limit: 1 } } });
        });

        it("should only accept see in to-many and optional to-one relations", () => {
            expectTypeOf<keyof VSRepoRelationsConfig<User>>().toEqualTypeOf<"posts" | "profile">();
            expectTypeOf<keyof VSRepoRelationsConfig<Post>>().toEqualTypeOf<"author" | "tags">();

            // @ts-expect-error `author` is a required to-one relation, which only accepts `whereSee`
            const config: VSRepoRelationsConfig<Post> = { author: { see: "active" } };
            // @ts-expect-error `see` isn't accepted either in the options of a required to-one relation
            const options: MethodOptions<Post> = { relationsOptions: { author: { see: "active" } } };

            expect([config, options]).toHaveLength(2);
        });
    });

    describe("see", () => {
        it("should override the relationsConfig on the call, without reaching the adapter", async () => {
            new PostRepository({ contextName });
            const repo = makeUser({ relationsConfig: ACTIVE_POSTS });

            await repo.find({}, { relations: { posts: true }, relationsOptions: { posts: { see: "all" } } });
            expect(received()).toBeUndefined();

            await repo.find({}, { relations: { posts: true }, relationsOptions: { posts: { see: "removed" } } });
            expect(received()).toEqual({ posts: { where: { AND: [{ removedAt: { not: null } }] } } });
        });

        it("should work on a relation that isn't configured", async () => {
            new ProfileRepository({ contextName });

            await makeUser().find(
                {},
                { relations: { profile: true }, relationsOptions: { profile: { see: "active" } } },
            );

            expect(received()).toEqual({ profile: { where: { AND: [{ deletedAt: null }] } } });
        });

        it("should not depend on the see of the call", async () => {
            new PostRepository({ contextName });

            await makeUser({ relationsConfig: ACTIVE_POSTS }).find({}, { see: "all", relations: { posts: true } });

            expect(adapter.findMany.mock.lastCall![0]).toEqual({});
            expect(received()).toEqual({ posts: { where: { AND: [{ removedAt: null }] } } });
        });
    });

    describe("nested relations", () => {
        it("should use the relationsConfig of the repository that owns each relation", async () => {
            const postAdapter = createAdapter("Post");
            makeUser({ relationsConfig: ACTIVE_POSTS });
            const repo = new PostRepository({ contextName, adapter: postAdapter });

            await repo.find({}, { relations: { author: { posts: true } } });

            expect(postAdapter.findMany.mock.lastCall![1].relationsOptions).toEqual({
                author: { relationsOptions: { posts: { where: { AND: [{ removedAt: null }] } } } },
            });
        });

        it("should not filter below an entity without a registered repository", async () => {
            const postAdapter = createAdapter("Post");
            const repo = new PostRepository({ contextName, adapter: postAdapter });

            await repo.find({}, { relations: { author: { posts: true } } });

            expect(postAdapter.findMany.mock.lastCall![1].relationsOptions).toBeUndefined();
        });

        it("should apply the nested see of the call", async () => {
            new PostRepository({ contextName });
            new TagRepository({ contextName });

            await makeUser().find(
                {},
                {
                    relations: { posts: { tags: { posts: true } } },
                    relationsOptions: {
                        posts: { relationsOptions: { tags: { relationsOptions: { posts: { see: "active" } } } } },
                    },
                },
            );

            expect(received()).toEqual({
                posts: {
                    relationsOptions: {
                        tags: { relationsOptions: { posts: { where: { AND: [{ removedAt: null }] } } } },
                    },
                },
            });
        });
    });

    describe("errors", () => {
        it("should throw when the related entity isn't registered", async () => {
            const repo = makeUser({ relationsConfig: ACTIVE_POSTS });

            await expect(repo.find({}, { relations: { posts: true } })).rejects.toThrow(
                `Cannot apply see: "active" to the relation 'posts' of UserRepository: no repository of the related entity`,
            );
            expect(adapter.findMany).not.toHaveBeenCalled();
        });

        it("should not throw with see: all", async () => {
            const repo = makeUser({ relationsConfig: ACTIVE_POSTS });

            await repo.find({}, { relations: { posts: true }, relationsOptions: { posts: { see: "all" } } });

            expect(adapter.findMany).toHaveBeenCalled();
        });

        it("should throw when the related repository doesn't have soft delete", async () => {
            const postAdapter = createAdapter("Post");
            new TagRepository({ contextName });
            const repo = new PostRepository({
                contextName,
                adapter: postAdapter,
                relationsConfig: { tags: { see: "active" } },
            });

            await expect(repo.find({}, { relations: { tags: true } })).rejects.toThrow(
                "TagRepository doesn't have soft delete enabled",
            );
        });

        it("should throw when the adapter doesn't report the entityReference", async () => {
            adapter = createAdapter("User", {
                getEntityFields: () => ({ scalarFields: ["id"], relations: { posts: {} } }),
            });
            new PostRepository({ contextName });

            await expect(
                makeUser({ relationsConfig: ACTIVE_POSTS }).find({}, { relations: { posts: true } }),
            ).rejects.toThrow("the related entity is unknown");
        });

        it("should give the full path of a nested relation", async () => {
            new PostRepository({ contextName, relationsConfig: { tags: { see: "active" } } });

            await expect(makeUser().find({}, { relations: { posts: { tags: true } } })).rejects.toMatchObject({
                type: VSRepoErrorType.RELATIONS,
                message: expect.stringContaining("'posts.tags'"),
            });
        });
    });

    describe("merge and combine", () => {
        const options = { relations: { posts: true } } as const;

        it("should ignore the relationsConfig by default", async () => {
            const repo = makeUser({ relationsConfig: ACTIVE_POSTS });

            await repo.merge({ id: "1" }, {}, options);
            expect(received("findOne")).toBeUndefined();

            await repo.combine("1", {}, options);
            expect(received("findOne")).toBeUndefined();
        });

        it("should apply it with applyOnMerge", async () => {
            new PostRepository({ contextName });
            const repo = makeUser({ relationsConfig: { posts: { see: "active", applyOnMerge: true } } });

            await repo.merge({ id: "1" }, {}, options);
            expect(received("findOne")).toEqual({ posts: { where: { AND: [{ removedAt: null }] } } });

            await repo.combine("1", {}, options);
            expect(received("findOne")).toEqual({ posts: { where: { AND: [{ removedAt: null }] } } });
        });

        it("should always apply the see of the call", async () => {
            new PostRepository({ contextName });

            await makeUser().merge({ id: "1" }, {}, { ...options, relationsOptions: { posts: { see: "active" } } });

            expect(received("findOne")).toEqual({ posts: { where: { AND: [{ removedAt: null }] } } });
        });
    });

    describe("other entry points", () => {
        const expected = { posts: { where: { AND: [{ removedAt: null }] } } };

        beforeEach(() => {
            new PostRepository({ contextName });
        });

        it("should apply to the relations returned by a write", async () => {
            await makeUser({ relationsConfig: ACTIVE_POSTS }).save({ id: "1" }, { relations: { posts: true } });

            expect(received("save")).toEqual(expected);
        });

        it("should apply to dynamic methods", async () => {
            await makeUser({ relationsConfig: ACTIVE_POSTS }).findById("1", { relations: { posts: true } });

            expect(received()).toEqual(expected);
        });

        it("should apply to the query builder and its clones", async () => {
            const qb = makeUser({ relationsConfig: ACTIVE_POSTS }).createQueryBuilder().relations({ posts: true });

            await qb.getResult();
            expect(received()).toEqual(expected);

            await qb.clone().getOneResult();
            expect(received("findOne")).toEqual(expected);

            await qb.clone().orderBy({ id: "asc" }).limit(1).getCursorResult();
            expect(received()).toEqual(expected);
        });
    });

    describe("registerEntity", () => {
        @EnableSoftDelete("deletedAt")
        class OtherPostRepository extends PostRepository {}

        it("should throw when another repository already registered the entity", () => {
            new PostRepository({ contextName });

            expect(() => new OtherPostRepository({ contextName })).toThrow("already registered by PostRepository");
        });

        it("should let another repository register the entity after resetContext()", () => {
            new PostRepository({ contextName });
            VSRepository.resetContext(contextName);

            expect(() => new OtherPostRepository({ contextName })).not.toThrow();
        });

        it("should discard the global config of the context, and only of it, on resetContext()", () => {
            const vsPlaceholdersOf = (repository: any) => repository.vsPlaceholders;
            const otherContext = `${contextName}-other`;
            VSRepository.setGlobalConfig({ vsPlaceholders: false }, contextName);
            VSRepository.setGlobalConfig({ vsPlaceholders: false }, otherContext);

            VSRepository.resetContext(contextName);

            expect(vsPlaceholdersOf(new PostRepository({ contextName }))).toBe(true);
            expect(vsPlaceholdersOf(new PostRepository({ contextName: otherContext }))).toBe(false);
        });

        it("should keep the entities of the repositories created before resetContext()", async () => {
            const users = makeUser({ relationsConfig: ACTIVE_POSTS });
            new PostRepository({ contextName });
            await users.find({}, { relations: { posts: true } });
            const before = received();

            VSRepository.resetContext(contextName);
            await users.find({}, { relations: { posts: true } });

            expect(before).toBeDefined();
            expect(received()).toEqual(before);
        });

        it("should not replace the registered repository when false", async () => {
            new PostRepository({ contextName });
            new OtherPostRepository({ contextName, registerEntity: false });

            await makeUser({ relationsConfig: ACTIVE_POSTS }).find({}, { relations: { posts: true } });

            expect(received()).toEqual({ posts: { where: { AND: [{ removedAt: null }] } } });
        });

        it("should still apply its own relationsConfig when false", async () => {
            new PostRepository({ contextName });

            await makeUser({ relationsConfig: ACTIVE_POSTS, registerEntity: false }).find(
                {},
                { relations: { posts: true } },
            );

            expect(received()).toEqual({ posts: { where: { AND: [{ removedAt: null }] } } });
        });

        it("should let the same repository be instantiated again", () => {
            new PostRepository({ contextName });

            expect(() => new PostRepository({ contextName })).not.toThrow();
        });

        it("should ask to update an adapter without getEntityReference", () => {
            adapter = createAdapter("User", { getEntityReference: undefined });

            expect(() => makeUser()).toThrow("try updating your adapter");
            expect(() => makeUser({ registerEntity: false })).not.toThrow();
        });
    });

    describe("contexts", () => {
        it("should not share the entities between contexts", async () => {
            new PostRepository({ contextName: `${contextName}-other` });

            await expect(
                makeUser({ relationsConfig: ACTIVE_POSTS }).find({}, { relations: { posts: true } }),
            ).rejects.toThrow("no repository of the related entity is registered");
        });

        it("should isolate the global config of each context", async () => {
            @EnableSoftDelete()
            class GlobalFieldRepository extends VSRepository<User, string> {}

            VSRepository.setGlobalConfig({ softDeleteField: "deletedAt", logLevel: VSLogLevel.NONE }, contextName);

            await new GlobalFieldRepository({ adapter, contextName }).find();

            expect(adapter.findMany.mock.lastCall![0]).toEqual({ AND: [{ deletedAt: null }] });
            expect(() => new GlobalFieldRepository({ adapter, contextName: `${contextName}-other` })).toThrow(
                "A field for soft delete must be specified",
            );
        });

        it("should use the context of the adapter, unless the repository has its own", async () => {
            new PostRepository({ contextName });
            adapter = createAdapter("User", { getContextName: () => contextName });
            const config = { adapter, relationsConfig: ACTIVE_POSTS };

            await new UserRepository(config).find({}, { relations: { posts: true } });
            expect(received()).toEqual({ posts: { where: { AND: [{ removedAt: null }] } } });

            await expect(
                new UserRepository({ ...config, contextName: `${contextName}-other` }).find(
                    {},
                    { relations: { posts: true } },
                ),
            ).rejects.toThrow("no repository of the related entity is registered");
        });
    });

    describe("whereSee", () => {
        const TITLE = { title: "a" };
        const ACTIVE = { removedAt: null };
        const REMOVED = { removedAt: { not: null } };
        const ACTIVE_TITLE = { posts: { _some: { AND: [TITLE, ACTIVE] } } };

        /** `where` received by the last call of an adapter method, without the soft delete of the user itself. */
        const receivedWhere = (method: "findMany" | "findOne" | "count" = "findMany") => {
            const { AND: _, ...where } = adapter[method].mock.lastCall![0];

            return where;
        };

        beforeEach(() => {
            new PostRepository({ contextName });
            new ProfileRepository({ contextName });
        });

        it("should not change the relation filters by default", async () => {
            await makeUser().find({ posts: { _some: TITLE }, profile: { _without: {} } });

            expect(receivedWhere()).toEqual({ posts: { _some: TITLE }, profile: { _without: {} } });
        });

        it.each<[string, VSRepoWhere<User>, SeeMode, object]>([
            ["_some", { posts: { _some: TITLE } }, "active", { posts: { _some: { AND: [TITLE, ACTIVE] } } }],
            ["_none", { posts: { _none: TITLE } }, "active", { posts: { _none: { AND: [TITLE, ACTIVE] } } }],
            ["_every", { posts: { _every: TITLE } }, "active", { posts: { _every: { OR: [TITLE, REMOVED] } } }],
            ["empty _some", { posts: { _some: {} } }, "active", { posts: { _some: ACTIVE } }],
            ["empty _none", { posts: { _none: { title: undefined } } }, "active", { posts: { _none: ACTIVE } }],
            ["empty _every", { posts: { _every: {} } }, "active", { posts: { _every: {} } }],
            ["_some", { posts: { _some: TITLE } }, "removed", { posts: { _some: { AND: [TITLE, REMOVED] } } }],
            ["_every", { posts: { _every: TITLE } }, "removed", { posts: { _every: { OR: [TITLE, ACTIVE] } } }],
        ])("should apply it to %s (%j, %s)", async (_, where, whereSee, expected) => {
            await makeUser({ relationsConfig: { posts: { whereSee } } }).find(where);

            expect(receivedWhere()).toEqual(expected);
        });

        it.each<[VSRepoWhere<Post>]>([
            [{ title: { contains: undefined } }],
            [{ title: { contains: undefined, ignoreCase: true } }],
            [{ title: { not: { contains: undefined } } }],
            [{ title: {} }],
            [{ AND: [] }],
            [{ AND: [{}, { title: undefined }] }],
            [{ AND: { title: { contains: undefined } } }],
            [{ NOT: {} }],
            [{ NOT: [] }],
            [{ NOT: [{ AND: [{ title: {} }] }] }],
            [{ tags: { _some: undefined } }],
        ])("should treat %j as an empty filter", async filter => {
            await makeUser({ relationsConfig: ACTIVE_POSTS }).find({ posts: { _every: filter, _some: filter } });

            expect(receivedWhere()).toEqual({ posts: { _every: filter, _some: ACTIVE } });
        });

        it.each<[VSRepoWhere<Post>]>([
            [{ OR: [] }],
            [{ OR: [{}] }],
            [{ title: { in: [] } }],
            [{ removedAt: { not: null } }],
            [{ title: { contains: "" } }],
            [{ removedAt: null }],
            [{ removedAt: new Date() }],
            [{ tags: { _some: {} } }],
            [{ tags: { _every: {} } }],
            [{ AND: [{}, TITLE] }],
            [{ NOT: TITLE }],
        ])("should not treat %j as an empty filter", async filter => {
            await makeUser({ relationsConfig: ACTIVE_POSTS }).find({ posts: { _every: filter } });

            expect(receivedWhere()).toEqual({ posts: { _every: { OR: [filter, REMOVED] } } });
        });

        it("should apply it to _with and _without", async () => {
            const repo = makeUser({ relationsConfig: { profile: { whereSee: "active" } } });

            await repo.find({ profile: { _with: { id: "1" }, _without: {} } });

            expect(receivedWhere()).toEqual({
                profile: { _with: { AND: [{ id: "1" }, { deletedAt: null }] }, _without: { deletedAt: null } },
            });
        });

        it("should apply it inside the logical operators and keep the given where untouched", async () => {
            const where: VSRepoWhere<User> = {
                OR: [{ id: "1" }, { AND: { posts: { _some: TITLE } } }],
                NOT: { posts: { _some: TITLE } },
            };

            await makeUser({ relationsConfig: ACTIVE_POSTS }).find(where);

            expect(receivedWhere()).toEqual({ OR: [{ id: "1" }, { AND: ACTIVE_TITLE }], NOT: ACTIVE_TITLE });
            expect(where).toEqual({
                OR: [{ id: "1" }, { AND: { posts: { _some: TITLE } } }],
                NOT: { posts: { _some: TITLE } },
            });
        });

        it("should add to a filter on the soft-delete field instead of replacing it", async () => {
            await makeUser({ relationsConfig: ACTIVE_POSTS }).find({ posts: { _some: REMOVED } });

            expect(receivedWhere()).toEqual({ posts: { _some: { AND: [REMOVED, ACTIVE] } } });
        });

        it.each<[VSRepoRelationsConfig<User>["posts"], { see?: SeeMode; whereSee?: SeeMode } | undefined, SeeMode]>([
            [{ see: "active" }, undefined, "active"],
            [{ see: "active", whereSee: "all" }, undefined, "all"],
            [{ whereSee: "active" }, { see: "all" }, "all"],
            [{ whereSee: "all" }, { see: "active" }, "active"],
            [{ whereSee: "active" }, { see: "active", whereSee: "all" }, "all"],
            [undefined, { see: "active" }, "active"],
            [undefined, { whereSee: "active" }, "active"],
            [{ see: "active" }, {}, "active"],
        ])("should resolve the precedence of config %j and call %j to %s", async (config, posts, expected) => {
            const options = { relationsOptions: { posts } };

            await makeUser({ relationsConfig: { posts: config } }).find({ posts: { _some: TITLE } }, options);

            expect(receivedWhere()).toEqual(expected === "all" ? { posts: { _some: TITLE } } : ACTIVE_TITLE);
            expect(received()).toBeUndefined();
        });

        it("should not affect the loaded records", async () => {
            await makeUser().find(
                { posts: { _some: TITLE } },
                { relations: { posts: true }, relationsOptions: { posts: { see: "active", whereSee: "all" } } },
            );

            expect(receivedWhere()).toEqual({ posts: { _some: TITLE } });
            expect(received()).toEqual({ posts: { where: { AND: [ACTIVE] } } });
        });

        it("should follow the config of the owner of a nested relation, and the nested relationsOptions", async () => {
            new PostRepository({ contextName, relationsConfig: { author: { whereSee: "active" } } });
            const where: VSRepoWhere<User> = { posts: { _some: { author: { _with: { id: "1" } } } } };

            await makeUser().find(where);
            expect(receivedWhere()).toEqual({
                posts: { _some: { author: { _with: { AND: [{ id: "1" }, { deletedAt: null }] } } } },
            });

            await makeUser().find(where, {
                relationsOptions: { posts: { relationsOptions: { author: { whereSee: "all" } } } },
            });
            expect(receivedWhere()).toEqual(where);
            expect(received()).toBeUndefined();
        });

        it("should apply it to the where of the relationsOptions of a loaded relation", async () => {
            new PostRepository({ contextName, relationsConfig: { author: { whereSee: "active" } } });

            await makeUser().find(
                {},
                {
                    relations: { posts: true },
                    relationsOptions: { posts: { where: { author: { _with: { id: "1" } } } } },
                },
            );

            expect(received()).toEqual({
                posts: { where: { author: { _with: { AND: [{ id: "1" }, { deletedAt: null }] } } } },
            });
        });

        it("should apply it to the reads, writes, aggregations and soft delete methods", async () => {
            const repo = makeUser({ relationsConfig: ACTIVE_POSTS });
            const where: VSRepoWhere<User> = { posts: { _some: TITLE } };
            const active = { ...ACTIVE_TITLE, AND: [{ deletedAt: null }] };

            await repo.count(where);
            await repo.exists(where);
            await repo.update(where, { id: "2" });
            await repo.deleteMany(where);
            await repo.sum("id" as never, where);
            await repo.restoreMany(where);
            await repo.merge(where, {});

            expect(adapter.count.mock.lastCall![0]).toEqual(active);
            expect(adapter.exists.mock.lastCall![0]).toEqual(active);
            expect(adapter.update.mock.lastCall![0]).toEqual(active);
            expect(adapter.deleteMany.mock.lastCall![0]).toEqual(active);
            expect(adapter.sum.mock.lastCall![1]).toEqual(active);
            expect(adapter.updateMany.mock.lastCall![0]).toEqual(ACTIVE_TITLE);
            expect(adapter.findOne.mock.lastCall![0]).toEqual(active);
        });

        it("should be overridable in the methods that don't load relations", async () => {
            await makeUser({ relationsConfig: ACTIVE_POSTS }).deleteMany(
                { posts: { _none: {} } },
                { relationsOptions: { posts: { whereSee: "all" } } },
            );

            expect(adapter.deleteMany.mock.lastCall![0]).toEqual({
                posts: { _none: {} },
                AND: [{ deletedAt: null }],
            });
            expect(adapter.deleteMany.mock.lastCall![1].relationsOptions).toBeUndefined();
        });

        it("should work in dynamic methods", async () => {
            const repo = makeUser({ relationsConfig: ACTIVE_POSTS });

            await repo.findByPostsSomeTitle("a");
            expect(receivedWhere()).toEqual(ACTIVE_TITLE);

            await repo.countByPostsNone();
            expect(receivedWhere("count")).toEqual({ posts: { _none: ACTIVE } });

            await repo.countByPostsNone({ relationsOptions: { posts: { whereSee: "all" } } });
            expect(receivedWhere("count")).toEqual({ posts: { _none: {} } });
        });

        it("should work in the query builder", async () => {
            const qb = makeUser({ relationsConfig: ACTIVE_POSTS })
                .createQueryBuilder()
                .where({ posts: { _some: TITLE } });

            await qb.getResult();
            expect(receivedWhere()).toEqual(ACTIVE_TITLE);

            await qb.relationsOptions({ posts: { whereSee: "all" } }).getCount();
            expect(receivedWhere("count")).toEqual({ posts: { _some: TITLE } });
        });

        it("should throw when the related entity can't be filtered", async () => {
            new TagRepository({ contextName });
            const posts = new PostRepository({ contextName, relationsConfig: { tags: { whereSee: "active" } } });

            await expect(posts.count({ tags: { _some: {} } })).rejects.toMatchObject({
                type: VSRepoErrorType.RELATIONS,
                message: expect.stringContaining(`Cannot apply whereSee: "active" to the relation 'tags'`),
            });
            await expect(posts.count({ title: "a" })).resolves.toBe(0);
        });
    });

    it("should read the entity fields only once", () => {
        makeUser();

        expect(adapter.getEntityFields).toHaveBeenCalledTimes(1);
    });
});
