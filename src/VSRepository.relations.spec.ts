import "reflect-metadata";
import { DynamicMethod } from "./decorators/dynamic-method.decorator.js";
import { EnableSoftDelete } from "./decorators/enable-soft-delete.decorator.js";
import { VSLogLevel } from "./internal/enums/vs-log-level.enum.js";
import { VSRepoErrorType } from "./internal/enums/vsrepo-error-type.enum.js";
import { VSRepoEntityFields } from "./types/adapter/vsrepo-entity-fields.type.js";
import { MethodOptions } from "./types/utils/method-options.type.js";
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
        ...overrides,
    };

    return mocks as typeof mocks & VSRepoAdapter<any>;
};

type Config<T> = Omit<VSRepoConfig<T, string>, "adapter"> & { adapter?: VSRepoAdapter<any> };

@EnableSoftDelete("deletedAt")
class UserRepository extends VSRepository<User, string> {
    @DynamicMethod()
    declare findById: (id: string, options?: MethodOptions<User>) => Promise<User[]>;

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

            expect(received()).toEqual({ posts: { where: { removedAt: null } } });
        });

        it("should filter a relation loaded through select", async () => {
            new PostRepository({ contextName });

            await makeUser({ relationsConfig: ACTIVE_POSTS }).find({}, { select: { id: true, posts: { id: true } } });

            expect(received()).toEqual({ posts: { where: { removedAt: null } } });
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
                posts: { where: { title: "a", removedAt: null }, pagination: { limit: 1 } },
            });
            expect(relationsOptions).toEqual({ posts: { where: { title: "a" }, pagination: { limit: 1 } } });
        });

        it("should only accept to-many and optional to-one relations", () => {
            expectTypeOf<keyof VSRepoRelationsConfig<User>>().toEqualTypeOf<"posts" | "profile">();
            expectTypeOf<keyof VSRepoRelationsConfig<Post>>().toEqualTypeOf<"tags">();

            // @ts-expect-error `author` is a required to-one relation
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
            expect(received()).toEqual({ posts: { where: { removedAt: { not: null } } } });
        });

        it("should work on a relation that isn't configured", async () => {
            new ProfileRepository({ contextName });

            await makeUser().find(
                {},
                { relations: { profile: true }, relationsOptions: { profile: { see: "active" } } },
            );

            expect(received()).toEqual({ profile: { where: { deletedAt: null } } });
        });

        it("should not depend on the see of the call", async () => {
            new PostRepository({ contextName });

            await makeUser({ relationsConfig: ACTIVE_POSTS }).find({}, { see: "all", relations: { posts: true } });

            expect(adapter.findMany.mock.lastCall![0]).toEqual({});
            expect(received()).toEqual({ posts: { where: { removedAt: null } } });
        });
    });

    describe("nested relations", () => {
        it("should use the relationsConfig of the repository that owns each relation", async () => {
            const postAdapter = createAdapter("Post");
            makeUser({ relationsConfig: ACTIVE_POSTS });
            const repo = new PostRepository({ contextName, adapter: postAdapter });

            await repo.find({}, { relations: { author: { posts: true } } });

            expect(postAdapter.findMany.mock.lastCall![1].relationsOptions).toEqual({
                author: { relationsOptions: { posts: { where: { removedAt: null } } } },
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
                    relationsOptions: { tags: { relationsOptions: { posts: { where: { removedAt: null } } } } },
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
            expect(received("findOne")).toEqual({ posts: { where: { removedAt: null } } });

            await repo.combine("1", {}, options);
            expect(received("findOne")).toEqual({ posts: { where: { removedAt: null } } });
        });

        it("should always apply the see of the call", async () => {
            new PostRepository({ contextName });

            await makeUser().merge({ id: "1" }, {}, { ...options, relationsOptions: { posts: { see: "active" } } });

            expect(received("findOne")).toEqual({ posts: { where: { removedAt: null } } });
        });
    });

    describe("other entry points", () => {
        const expected = { posts: { where: { removedAt: null } } };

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

        it("should not replace the registered repository when false", async () => {
            new PostRepository({ contextName });
            new OtherPostRepository({ contextName, registerEntity: false });

            await makeUser({ relationsConfig: ACTIVE_POSTS }).find({}, { relations: { posts: true } });

            expect(received()).toEqual({ posts: { where: { removedAt: null } } });
        });

        it("should still apply its own relationsConfig when false", async () => {
            new PostRepository({ contextName });

            await makeUser({ relationsConfig: ACTIVE_POSTS, registerEntity: false }).find(
                {},
                { relations: { posts: true } },
            );

            expect(received()).toEqual({ posts: { where: { removedAt: null } } });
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

            expect(adapter.findMany.mock.lastCall![0]).toEqual({ deletedAt: null });
            expect(() => new GlobalFieldRepository({ adapter, contextName: `${contextName}-other` })).toThrow(
                "A field for soft delete must be specified",
            );
        });

        it("should use the context of the adapter, unless the repository has its own", async () => {
            new PostRepository({ contextName });
            adapter = createAdapter("User", { getContextName: () => contextName });
            const config = { adapter, relationsConfig: ACTIVE_POSTS };

            await new UserRepository(config).find({}, { relations: { posts: true } });
            expect(received()).toEqual({ posts: { where: { removedAt: null } } });

            await expect(
                new UserRepository({ ...config, contextName: `${contextName}-other` }).find(
                    {},
                    { relations: { posts: true } },
                ),
            ).rejects.toThrow("no repository of the related entity is registered");
        });
    });

    it("should read the entity fields only once", () => {
        makeUser();

        expect(adapter.getEntityFields).toHaveBeenCalledTimes(1);
    });
});
