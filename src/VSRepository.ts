import { VSRepoConfig } from "./types/vsrepo/vsrepo-config.type.js";
import { DeepPartial } from "./types/utils/deep-partial.type.js";
import { KeysOfType } from "./types/utils/keys-of-type.type.js";
import { VSRepoAdapter } from "./VSRepoAdapter.js";
import { VSRepoValidateDynamicMethods } from "./types/vsrepo/vsrepo-validate-dynamic-methods.type.js";
import { VSRepoWhere } from "./types/vsrepo/vsrepo-where.type.js";
import { MergeWheresResolver } from "./internal/resolvers/merge-wheres.resolver.js";
import { VSRepoOrmTypes } from "./types/vsrepo/vsrepo-orm-types.type.js";
import { VSRepoTransactionOptions } from "./types/vsrepo/vsrepo-transaction-options.type.js";
import { MethodOptions } from "./types/utils/method-options.type.js";
import { Ordering } from "./types/utils/ordering.type.js";
import { VSLogger } from "./internal/utils/vs-logger.util.js";
import { VSLogLevel } from "./internal/enums/vs-log-level.enum.js";
import { DynamicMethodsResolver } from "./internal/resolvers/dynamic-methods.resolver.js";
import { VSRepoError } from "./errors/VSRepoError.js";
import { VSRepoErrorType } from "./internal/enums/vsrepo-error-type.enum.js";
import { VSRepoQueryOptions } from "./types/vsrepo/vsrepo-query-options.type.js";
import { UnwrapReference } from "./types/utils/field-kind.type.js";
import { NumericKeys } from "./types/utils/numeric-keys.type.js";
import { RestrictMethodOptions } from "./types/utils/restrict-method-options.type.js";
import { VSQueryBuilder } from "./internal/utils/vs-query-builder.util.js";
import { VSRawQueryBuilder } from "./internal/utils/vs-raw-query-builder.util.js";
import { VSql } from "./internal/utils/vs-sql.util.js";
import { VSPlaceholdersParser } from "./internal/utils/vs-placeholder-parser.util.js";
import { ResolvedMethodsResult } from "./types/utils/resolved-methods-result.type.js";
import { ClientOrTransaction } from "./types/utils/client-or-transaction.type.js";
import { SoftDeleteMetadata } from "./types/decorators/soft-delete-metadata.type.js";
import { ENABLE_SOFT_DELETE_KEY } from "./internal/constants/enable-soft-delete-key.constant.js";
import { VSRepoGlobalConfig } from "./types/vsrepo/vsrepo-global-config.type.js";
import { SeeMode } from "./types/utils/see-mode.type.js";
import { SimpleMethodOptions } from "./types/utils/simple-method-options.type.js";
import { WithIgnoreConflicts } from "./types/utils/with-ignore-conflicts.type.js";
import { PaginatedResult } from "./types/utils/paginated-result.type.js";
import { MergeConfig, MergeOptions } from "./types/utils/merge-config.type.js";
import { MergeEntitiesResolver } from "./internal/resolvers/merge-entities.resolver.js";
import { deepMerge } from "./internal/utils/deep-merge.util.js";
import { RelationsOptionsResolver } from "./internal/resolvers/relations-options.resolver.js";
import { VSRepoEntityFields } from "./types/adapter/vsrepo-entity-fields.type.js";
import { VSRepoContext, VSRepoRegisteredEntity } from "./types/vsrepo/vsrepo-context.type.js";

/**
 * ORM-agnostic base repository. Extend it and provide an adapter to get the base methods
 * (`find`, `save`, `update`, ...), dynamic methods and query methods.
 *
 * @template Entity Entity managed by the repository.
 * @template PKType Type of the entity's primary key.
 * @template OrmTypes ORM-specific client/transaction types.
 *
 * @example
 * ```typescript
 * class UserRepository extends VSRepository<User, string> {
 *     constructor() {
 *         super({ adapter: new SomeOrmAdapter(...) });
 *     }
 *
 *     *@DynamicMethod()
 *     declare findByEmail: (email: string) => Promise<User[]>;
 * }
 * ```
 *
 * @publicApi
 */
export abstract class VSRepository<Entity, PKType, OrmTypes extends VSRepoOrmTypes = VSRepoOrmTypes> {
    private readonly pkName: KeysOfType<Entity, PKType>;

    private readonly adapter: VSRepoAdapter<Entity>;
    private readonly mergeWheresResolver: MergeWheresResolver<Entity>;
    private readonly logger: VSLogger;

    private softDeleteField?: string;
    private readonly defaultOrdering?: Ordering<Entity>;
    private readonly vsPlaceholders: boolean;
    private readonly validateDynamicMethods: VSRepoValidateDynamicMethods;
    private readonly mergeConfig?: MergeConfig<Entity>;
    private readonly lazyDynamicMethods?: boolean;
    private readonly context: VSRepoContext;
    private readonly entityFields?: VSRepoEntityFields;
    private readonly relationsOptionsResolver: RelationsOptionsResolver<Entity>;

    private alreadyWarnedResolveDynamicMethods = false;
    private resolvedMethods?: ResolvedMethodsResult;

    /** Contexts by name. The default one has no name (`undefined`). */
    private static readonly contexts = new Map<string | undefined, VSRepoContext>();

    /**
     * Creates the repository and, unless `lazyDynamicMethods` is `true`, resolves its
     * `@DynamicMethod`/`@QueryMethod` fields.
     */
    constructor(config: VSRepoConfig<Entity, PKType>) {
        this.adapter = config.adapter;

        if (config.pkName) {
            this.pkName = config.pkName;
        } else if (this.adapter.getPkName) {
            this.pkName = this.adapter.getPkName() as KeysOfType<Entity, PKType>;
        } else {
            throw new VSRepoError(
                "Your adapter did not implement the 'getPkName' method; try updating your adapter to a newer version or manually configure 'pkName' in the constructor's 'options'",
                VSRepoErrorType.BASE,
            );
        }

        this.context = VSRepository.resolveContext(config.contextName ?? this.adapter.getContextName?.());

        this.resolveSoftDelete();

        this.mergeWheresResolver = new MergeWheresResolver<Entity>(this.softDeleteField);
        this.logger = new VSLogger(
            config.logLevel ?? this.context.globalConfig.logLevel ?? VSLogLevel.WARN,
            this.constructor.name + "Logger",
        );

        this.entityFields = this.adapter.getEntityFields?.();

        const registeredEntity: VSRepoRegisteredEntity = {
            repositoryName: this.constructor.name,
            softDeleteField: this.softDeleteField,
            mergeWheresResolver: this.mergeWheresResolver,
            relations: this.entityFields?.relations,
            relationsConfig: config.relationsConfig,
        };

        this.relationsOptionsResolver = new RelationsOptionsResolver<Entity>(
            registeredEntity,
            this.context.entities,
            this.logger,
        );

        this.defaultOrdering = config.defaultOrdering;
        this.vsPlaceholders = config.vsPlaceholders ?? this.context.globalConfig.vsPlaceholders ?? true;
        this.validateDynamicMethods =
            config.validateDynamicMethods ?? this.context.globalConfig.validateDynamicMethods ?? true;

        this.mergeConfig =
            config.mergeConfig && this.context.globalConfig.mergeConfig
                ? deepMerge(this.context.globalConfig.mergeConfig, config.mergeConfig)
                : (config.mergeConfig ?? this.context.globalConfig.mergeConfig);

        this.logger.logInfo(
            `Initializing ${this.constructor.name} (pk: '${String(this.pkName)}'` +
                (this.softDeleteField ? `, softDeleteField: '${this.softDeleteField}'` : "") +
                (this.defaultOrdering ? `, defaultOrdering: ${JSON.stringify(this.defaultOrdering)}` : "") +
                `, adapter: ${this.adapter.constructor.name}` +
                `)`,
        );

        let dynamicMethodsCount: number | undefined;
        let queryMethodsCount: number | undefined;

        if (config.registerEntity ?? true) this.registerEntity(registeredEntity);

        this.lazyDynamicMethods = config.lazyDynamicMethods ?? this.context.globalConfig.lazyDynamicMethods;

        if (!this.lazyDynamicMethods) {
            const result = this.resolveDynamicMethods();
            dynamicMethodsCount = result.dynamicMethodsCount;
            queryMethodsCount = result.queryMethodsCount;
        }

        this.logger.logInfo(
            `${this.constructor.name} ready (${this.lazyDynamicMethods ? "Resolution of dynamic methods postponed" : `${dynamicMethodsCount} dynamic method(s), ${queryMethodsCount} query method(s) resolved`})`,
        );
    }

    private static resolveContext(contextName?: string): VSRepoContext {
        let context = this.contexts.get(contextName);

        if (!context) {
            context = { globalConfig: {}, entities: new Map() };
            this.contexts.set(contextName, context);
        }

        return context;
    }

    private registerEntity(entity: VSRepoRegisteredEntity) {
        if (!this.adapter.getEntityReference) {
            this.fail(
                `The adapter ${this.adapter.constructor.name} did not implement the 'getEntityReference' method; try updating your adapter to a newer version or set 'registerEntity: false' in the constructor's 'options'`,
                VSRepoErrorType.BASE,
            );
        }

        const { entities } = this.context;
        const entityReference = this.adapter.getEntityReference();
        const registered = entities.get(entityReference);

        // compared by name, and not by class, so a hot reload (which recreates the class) replaces the previous one
        if (registered && registered.repositoryName !== entity.repositoryName) {
            this.fail(
                `The entity of ${entity.repositoryName} is already registered by ${registered.repositoryName} in the same context; set 'registerEntity: false' in one of them, or use a different 'contextName' if they aren't the same entity`,
                VSRepoErrorType.BASE,
            );
        }

        entities.set(entityReference, entity);
    }

    private resolveSoftDelete() {
        const softDeleteMetadata: SoftDeleteMetadata | undefined = Reflect.getMetadata(
            ENABLE_SOFT_DELETE_KEY,
            this.constructor,
        );

        if (softDeleteMetadata?.active) {
            this.softDeleteField = softDeleteMetadata.field ?? this.context.globalConfig.softDeleteField;

            if (!this.softDeleteField) {
                throw new VSRepoError(
                    "A field for soft delete must be specified, configure it via the decorator or set it globally",
                    VSRepoErrorType.BASE,
                );
            }
        }
    }

    /**
     * Resolves every `@DynamicMethod`/`@QueryMethod` field declared on the subclass.
     *
     * Runs automatically in the constructor; when `lazyDynamicMethods: true` is set, the subclass
     * must call it itself. Calling it again re-resolves everything and logs a `WARN`,
     * unless `skipIfResolved` is `true`.
     *
     * @param options.skipIfResolved When `true`, prevents the methods from being resolved again: if
     * they already were, returns the result of the last resolution, without the `WARN`. Defaults to `false`.
     * @returns How many dynamic and query methods were resolved.
     */
    protected resolveDynamicMethods(options?: { skipIfResolved?: boolean }): ResolvedMethodsResult {
        if (options?.skipIfResolved && this.resolvedMethods) return this.resolvedMethods;

        if (this.resolvedMethods && !this.alreadyWarnedResolveDynamicMethods) {
            this.logger.logWarn(
                `resolveDynamicMethods() was called more than once on ${this.constructor.name}. ` +
                    `If you are calling it manually, make sure lazyDynamicMethods is set to true ` +
                    `in the constructor config to skip the automatic resolution`,
            );

            this.alreadyWarnedResolveDynamicMethods = true;
        }

        if (this.lazyDynamicMethods) {
            this.logger.logInfo("Starting postponed resolution of dynamic methods");
        }

        const dynamicMethodsResolver = new DynamicMethodsResolver<Entity, PKType>(
            this.logger,
            this.adapter,
            this.mergeWheresResolver,
            this.relationsOptionsResolver,
            this.defaultOrdering,
            this.vsPlaceholders,
            this.validateDynamicMethods,
        );

        let dynamicMethodsCount = 0;
        let queryMethodsCount = 0;

        try {
            dynamicMethodsCount = dynamicMethodsResolver.resolve(this, this.entityFields);
            queryMethodsCount = dynamicMethodsResolver.resolveQueries(this);
        } catch (err) {
            this.logger.logError(`Failed to initialize ${this.constructor.name}`, err);
            throw err;
        }

        if (this.lazyDynamicMethods) {
            this.logger.logInfo(
                `Postponed resolution of dynamic methods completed ` +
                    `(${dynamicMethodsCount} dynamic method(s), ${queryMethodsCount} query method(s) resolved)`,
            );
        }

        const resolvedMethods = { dynamicMethodsCount, queryMethodsCount };

        this.resolvedMethods = resolvedMethods;

        return resolvedMethods;
    }

    private fail(message: string, type: VSRepoErrorType): never {
        this.logger.logError(`${this.constructor.name}: ${message}`);
        throw new VSRepoError(message, type);
    }

    private wherePk(pk: PKType): VSRepoWhere<Entity> {
        if (pk == undefined) {
            this.fail(`The primary key '${String(this.pkName)}' must be provided`, VSRepoErrorType.BASE);
        }

        return { [this.pkName]: pk } as VSRepoWhere<Entity>;
    }

    private async execBaseMethod<R>(
        fn: (
            options: MethodOptions<Entity, OrmTypes>,
            resolveWhere: (where?: VSRepoWhere<Entity>, defaultSee?: SeeMode) => VSRepoWhere<Entity>,
        ) => Promise<R>,
        methodName: string,
        options: MethodOptions<Entity, OrmTypes> = {},
        internalOptions?: { merging?: boolean; requiredWhere?: boolean },
    ): Promise<R> {
        const resolvedOptions = { ...options };
        resolvedOptions.db ??= this.getDbClient();

        resolvedOptions.relationsOptions = this.relationsOptionsResolver.resolve(options, internalOptions?.merging);

        this.logger.logDebug(`Running BaseMethod '${methodName}'`);

        return await fn(resolvedOptions, (where, defaultSee) => {
            if (internalOptions?.requiredWhere && where == null) {
                this.fail(`The 'where' must be provided`, VSRepoErrorType.BASE);
            }

            return this.mergeWheresResolver.resolve(
                options.see ?? defaultSee,
                this.relationsOptionsResolver.resolveWhere(where, options.relationsOptions),
            );
        });
    }

    /**
     * Runs `fn` inside a native transaction of the underlying ORM. Pass `tx` as the `db` option of
     * every call that must take part in it. Errors thrown by `fn` propagate unchanged.
     *
     * @param fn Callback that receives the transaction client. Its result is returned.
     * @param options Isolation level and timeout.
     *
     * @example
     * ```typescript
     * await userRepository.transaction(async tx => {
     *     const user = await userRepository.create({ name: "Maria" }, { db: tx });
     *     await logRepository.create({ userId: user.id }, { db: tx });
     * });
     * ```
     */
    async transaction<R, TX = OrmTypes["dbTransaction"]>(
        fn: (tx: TX) => Promise<R>,
        options?: VSRepoTransactionOptions<OrmTypes>,
    ): Promise<R> {
        if (typeof fn !== "function") {
            this.fail("'fn' must be a valid function", VSRepoErrorType.BASE);
        }

        return this.adapter.runInTransaction(fn, options);
    }

    /** Returns the underlying ORM client instance used outside of transactions. */
    getDbClient<DB extends any = OrmTypes["dbClient"]>(): DB {
        return this.adapter.getDbClient();
    }

    /** Returns the adapter this repository delegates to, optionally typed as a specific adapter class. */
    getAdapter<A extends VSRepoAdapter<Entity> = VSRepoAdapter<Entity>>(): A {
        return this.adapter as A;
    }

    /**
     * Replaces the defaults shared by every repository. Per-repository config take precedence.
     * Only repositories created after the call are affected.
     *
     * @param contextName Context the defaults apply to. Without it, they apply only to the repositories
     * that don't have a `contextName`.
     */
    static setGlobalConfig(globalConfig: VSRepoGlobalConfig, contextName?: string): void {
        this.resolveContext(contextName).globalConfig = globalConfig;
    }

    /**
     * Discards the global config and the registered entities of a context, so the next repositories start
     * from an empty one. Useful when more than one application is created in the same process, such as in tests.
     * Repositories that already exist keep the context they were created in.
     *
     * @param contextName Context to reset. Without it, resets the default one.
     */
    static resetContext(contextName?: string): void {
        this.contexts.delete(contextName);
    }

    /**
     * Creates a `VSQueryBuilder` for queries whose shape is only known at runtime. Nothing runs
     * until a terminal method (`getResult`, `getCount`, ...) is called.
     *
     * @param db Client or transaction to run on. Defaults to the repository's client.
     *
     * @example
     * ```typescript
     * const users = await userRepository
     *     .createQueryBuilder()
     *     .where({ active: true })
     *     .orderBy({ createdAt: "desc" })
     *     .limit(10)
     *     .getResult();
     * ```
     */
    createQueryBuilder(db?: ClientOrTransaction<OrmTypes>): VSQueryBuilder<Entity, OrmTypes> {
        return new VSQueryBuilder(
            db ?? this.adapter.getDbClient(),
            this.adapter,
            this.mergeWheresResolver,
            this.logger,
            this.relationsOptionsResolver,
        );
    }

    /**
     * Creates a `VSRawQueryBuilder` for hand-written `SELECT` queries.
     *
     * @param db Client or transaction to run on. Defaults to the repository's client.
     *
     * @example
     * ```typescript
     * const rows = await userRepository
     *     .createRawQueryBuilder()
     *     .select("id", "name")
     *     .from("user")
     *     .where(VSql.sql`active = ${true}`)
     *     .limit(20)
     *     .execute<User[]>();
     * ```
     */
    createRawQueryBuilder(db?: ClientOrTransaction<OrmTypes>): VSRawQueryBuilder<OrmTypes> {
        return new VSRawQueryBuilder<OrmTypes>(db ?? this.adapter.getDbClient(), this.adapter, this.logger);
    }

    /**
     * Runs a raw SQL query, given as a string or as a `VSql` fragment. Strings use `?1`, `?2`, ...
     * placeholders unless `vsPlaceholders` is `false`.
     *
     * Set `options.modifying` for `INSERT`/`UPDATE`/`DELETE` statements and `options.singleResult`
     * to get the first row (or `null`) instead of an array.
     *
     * @example
     * ```typescript
     * const users = await userRepository.query<User[]>(
     *     'SELECT * FROM "user" WHERE email = ?1',
     *     { args: ["joao@email.com"] },
     * );
     * ```
     */
    async query<T = any>(query: string, options?: VSRepoQueryOptions<OrmTypes>): Promise<T>;
    /** Runs a `VSql` fragment. Parameters come from the fragment itself, so `options.args` isn't accepted. */
    async query<T = any>(sql: VSql, options?: Omit<VSRepoQueryOptions<OrmTypes>, "args">): Promise<T>;
    async query<T = any>(queryOrSql: string | VSql, options?: VSRepoQueryOptions<OrmTypes>): Promise<T> {
        if (typeof queryOrSql !== "string" && !(queryOrSql instanceof VSql)) {
            this.fail("'query' must be a valid string or a 'VSql' fragment", VSRepoErrorType.BASE);
        }

        let query: string;
        let args: any[] | undefined = options?.args;

        if (typeof queryOrSql === "string" && !this.vsPlaceholders) {
            query = queryOrSql;
        } else {
            const sqlFragment =
                typeof queryOrSql === "string" ? VSPlaceholdersParser.parse(queryOrSql, args) : queryOrSql;
            const compiled = sqlFragment.compile(index => this.adapter.getPlaceholder(index));

            query = compiled.query;
            args = compiled.args;
        }

        const queryOptions = { ...options, args };
        queryOptions.db ??= this.getDbClient();

        this.logger.logDebug(`Running BaseMethod 'query':`, {
            query,
            args: queryOptions.args ?? [],
            modifying: queryOptions.modifying ?? false,
            singleResult: queryOptions.singleResult ?? false,
        });

        const result = await this.adapter.query<T>(query, {
            args: queryOptions.args,
            db: queryOptions.db,
            modifying: queryOptions.modifying ?? false,
            adapterOptions: queryOptions.adapterOptions,
        });

        const resolved = queryOptions.singleResult && Array.isArray(result) ? (result[0] ?? null) : result;

        return resolved;
    }

    private resolveDefaultOrdering(options: MethodOptions<Entity, OrmTypes>): MethodOptions<Entity, OrmTypes> {
        return {
            ...options,
            order: options.order ?? this.defaultOrdering,
        };
    }

    /** Returns every record matching `where` (all records if omitted). Applies `defaultOrdering` unless `options.order` is set. */
    async find(where?: VSRepoWhere<Entity>, options?: MethodOptions<Entity, OrmTypes>): Promise<Entity[]> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.findMany(resolveWhere(where), this.resolveDefaultOrdering(opt)),
            "find",
            options,
        );
    }

    /**
     * Fetches records matching `where` and the total number of matching records.
     * `result` honors the configured ordering and pagination, while `count` ignores them.
     */
    async findAndCount(
        where?: VSRepoWhere<Entity>,
        options?: MethodOptions<Entity, OrmTypes>,
    ): Promise<PaginatedResult<Entity[]>> {
        return this.execBaseMethod(
            async (opt, resolveWhere) => {
                const whereResolved = resolveWhere(where);

                const result = await this.adapter.findMany(whereResolved, this.resolveDefaultOrdering(opt));
                const count = await this.adapter.count(whereResolved, {
                    db: opt.db,
                    adapterOptions: opt.adapterOptions,
                });

                return { result, count };
            },
            "findAndCount",
            options,
        );
    }

    /** Returns the first record matching `where`, or `null` if there is none. */
    async findOne(where?: VSRepoWhere<Entity>, options?: MethodOptions<Entity, OrmTypes>): Promise<Entity | null> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.findOne(resolveWhere(where), this.resolveDefaultOrdering(opt)),
            "findOne",
            options,
        );
    }

    /** Same as `findOne`, but throws (error raised by the adapter) when nothing matches. */
    async findOneOrThrow(where?: VSRepoWhere<Entity>, options?: MethodOptions<Entity, OrmTypes>): Promise<Entity> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.findOneOrThrow(resolveWhere(where), this.resolveDefaultOrdering(opt)),
            "findOneOrThrow",
            options,
        );
    }

    /** Returns the record with the given primary key, or `null` if there is none. */
    async get(id: PKType, options?: MethodOptions<Entity, OrmTypes>): Promise<Entity | null> {
        return this.execBaseMethod(
            (opt, resolveWhere) =>
                this.adapter.findOne(resolveWhere(this.wherePk(id)), this.resolveDefaultOrdering(opt)),
            "get",
            options,
        );
    }

    /** Same as `get`, but throws (error raised by the adapter) when nothing matches. */
    async getOrThrow(id: PKType, options?: MethodOptions<Entity, OrmTypes>): Promise<Entity> {
        return this.execBaseMethod(
            (opt, resolveWhere) =>
                this.adapter.findOneOrThrow(resolveWhere(this.wherePk(id)), this.resolveDefaultOrdering(opt)),
            "getOrThrow",
            options,
        );
    }

    /** Creates or updates (upsert) a record. */
    async save(obj: DeepPartial<Entity>, options?: SimpleMethodOptions<Entity, OrmTypes>): Promise<Entity>;
    /** Creates or updates (upsert) a list of records. */
    async save(obj: DeepPartial<Entity>[], options?: SimpleMethodOptions<Entity, OrmTypes>): Promise<Entity[]>;
    async save(
        obj: DeepPartial<Entity> | DeepPartial<Entity>[],
        options?: SimpleMethodOptions<Entity, OrmTypes>,
    ): Promise<Entity | Entity[]> {
        return this.execBaseMethod<Entity | Entity[]>(
            opt =>
                Array.isArray(obj)
                    ? this.adapter.saveMany(obj as DeepPartial<Entity>[], opt)
                    : this.adapter.save(obj, opt),
            "save",
            options,
        );
    }

    /** Creates a record and returns it. */
    async create(obj: DeepPartial<Entity>, options?: SimpleMethodOptions<Entity, OrmTypes>): Promise<Entity> {
        return this.execBaseMethod(opt => this.adapter.create(obj, opt), "create", options);
    }

    /** Creates several records at once and returns how many were created. With `ignoreConflicts`, rows that violate a unique constraint are skipped. */
    async createMany(
        objs: DeepPartial<Entity>[],
        options?: WithIgnoreConflicts<RestrictMethodOptions<Entity, OrmTypes>>,
    ): Promise<number> {
        return this.execBaseMethod(opt => this.adapter.createMany(objs, opt), "createMany", options);
    }

    /** Same as `createMany`, but returns the created records. */
    async createManyReturning(
        objs: DeepPartial<Entity>[],
        options?: WithIgnoreConflicts<SimpleMethodOptions<Entity, OrmTypes>>,
    ): Promise<Entity[]> {
        return this.execBaseMethod(opt => this.adapter.createManyReturning(objs, opt), "createManyReturning", options);
    }

    /** Permanently deletes the record matching `where` and returns it. */
    async delete(where: VSRepoWhere<Entity>, options?: SimpleMethodOptions<Entity, OrmTypes>): Promise<Entity> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.delete(resolveWhere(where), opt),
            "delete",
            options,
            { requiredWhere: true },
        );
    }

    /** Permanently deletes the record matching the primary key. */
    async remove(id: PKType, options?: SimpleMethodOptions<Entity, OrmTypes>): Promise<Entity> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.delete(resolveWhere(this.wherePk(id)), opt),
            "remove",
            options,
        );
    }

    /** Permanently deletes every record matching `where` and returns how many were deleted. */
    async deleteMany(where: VSRepoWhere<Entity>, options?: RestrictMethodOptions<Entity, OrmTypes>): Promise<number> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.deleteMany(resolveWhere(where), opt),
            "deleteMany",
            options,
            { requiredWhere: true },
        );
    }

    /** Same as `deleteMany`, but returns the deleted records. */
    async deleteManyReturning(
        where: VSRepoWhere<Entity>,
        options?: SimpleMethodOptions<Entity, OrmTypes>,
    ): Promise<Entity[]> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.deleteManyReturning(resolveWhere(where), opt),
            "deleteManyReturning",
            options,
            { requiredWhere: true },
        );
    }

    /** Updates the record matching `where` with `update`, or creates it with `create` if none matches. */
    async upsert(
        where: VSRepoWhere<Entity>,
        create: DeepPartial<Entity>,
        update: DeepPartial<Entity>,
        options?: SimpleMethodOptions<Entity, OrmTypes>,
    ): Promise<Entity> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.upsert(resolveWhere(where), create, update, opt),
            "upsert",
            options,
            { requiredWhere: true },
        );
    }

    /** Updates the record matching `where` and returns it. */
    async update(
        where: VSRepoWhere<Entity>,
        obj: DeepPartial<Entity>,
        options?: SimpleMethodOptions<Entity, OrmTypes>,
    ): Promise<Entity> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.update(resolveWhere(where), obj, opt),
            "update",
            options,
            { requiredWhere: true },
        );
    }

    /** Updates the record matching the primary key. */
    async patch(
        id: PKType,
        obj: DeepPartial<Entity>,
        options?: SimpleMethodOptions<Entity, OrmTypes>,
    ): Promise<Entity> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.update(resolveWhere(this.wherePk(id)), obj, opt),
            "patch",
            options,
        );
    }

    /** Updates every record matching `where` and returns how many were updated. */
    async updateMany(
        where: VSRepoWhere<Entity>,
        obj: DeepPartial<Entity>,
        options?: RestrictMethodOptions<Entity, OrmTypes>,
    ): Promise<number> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.updateMany(resolveWhere(where), obj, opt),
            "updateMany",
            options,
            { requiredWhere: true },
        );
    }

    /** Same as `updateMany`, but returns the updated records. */
    async updateManyReturning(
        where: VSRepoWhere<Entity>,
        obj: DeepPartial<Entity>,
        options?: SimpleMethodOptions<Entity, OrmTypes>,
    ): Promise<Entity[]> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.updateManyReturning(resolveWhere(where), obj, opt),
            "updateManyReturning",
            options,
            { requiredWhere: true },
        );
    }

    /**
     * Fetches the record matching `where` and returns it deep-merged, in memory, with `obj`.
     * Nothing is persisted: pass the result to `save` or `patch` to write it.
     */
    async merge<U extends DeepPartial<Entity>>(
        where: VSRepoWhere<Entity>,
        obj: U,
        options?: MergeOptions<Entity, OrmTypes>,
    ): Promise<(Entity & U) | null> {
        return this.execBaseMethod(
            async ({ mergeConfig, ...opt }: MergeOptions<Entity, OrmTypes>, resolveWhere) => {
                const entity = await this.adapter.findOne(resolveWhere(where), this.resolveDefaultOrdering(opt));
                if (!entity) return null;

                return MergeEntitiesResolver.resolve(
                    entity,
                    obj,
                    mergeConfig && this.mergeConfig
                        ? deepMerge(this.mergeConfig, mergeConfig)
                        : (mergeConfig ?? this.mergeConfig),
                );
            },
            "merge",
            options,
            { requiredWhere: true, merging: true },
        );
    }

    /**
     * Fetches the record with the given primary key and returns it deep-merged, in memory, with `obj`.
     * Nothing is persisted: pass the result to `save` or `patch` to write it.
     */
    async combine<U extends DeepPartial<Entity>>(
        id: PKType,
        obj: U,
        options?: MergeOptions<Entity, OrmTypes>,
    ): Promise<(Entity & U) | null> {
        return this.execBaseMethod(
            async ({ mergeConfig, ...opt }: MergeOptions<Entity, OrmTypes>, resolveWhere) => {
                const entity = await this.adapter.findOne(
                    resolveWhere(this.wherePk(id)),
                    this.resolveDefaultOrdering(opt),
                );
                if (!entity) return null;

                return MergeEntitiesResolver.resolve(
                    entity,
                    obj,
                    mergeConfig && this.mergeConfig
                        ? deepMerge(this.mergeConfig, mergeConfig)
                        : (mergeConfig ?? this.mergeConfig),
                );
            },
            "combine",
            options,
            { merging: true },
        );
    }

    /** Counts the records matching `where` (all records if omitted). */
    async count(where?: VSRepoWhere<Entity>, options?: RestrictMethodOptions<Entity, OrmTypes>): Promise<number> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.count(resolveWhere(where), opt),
            "count",
            options,
        );
    }

    /** Checks whether at least one record matches `where`. */
    async exists(where?: VSRepoWhere<Entity>, options?: RestrictMethodOptions<Entity, OrmTypes>): Promise<boolean> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.exists(resolveWhere(where), opt),
            "exists",
            options,
        );
    }

    /** Checks whether a record with the provided primary key exists. */
    async has(id: PKType, options?: RestrictMethodOptions<Entity, OrmTypes>): Promise<boolean> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.exists(resolveWhere(this.wherePk(id)), opt),
            "has",
            options,
        );
    }

    private failSoftDelete(): never {
        this.fail(
            "this method can only be used if you have enabled soft delete in this repository",
            VSRepoErrorType.BASE,
        );
    }

    private getSoftDeletePayload(): DeepPartial<Entity> {
        if (!this.softDeleteField) {
            this.failSoftDelete();
        }

        return { [this.softDeleteField]: new Date() } as DeepPartial<Entity>;
    }

    private getRestorePayload(): DeepPartial<Entity> {
        if (!this.softDeleteField) {
            this.failSoftDelete();
        }

        return { [this.softDeleteField]: null } as DeepPartial<Entity>;
    }

    /** Marks the record matching `where` as deleted, setting the soft-delete field to the current date. Throws if soft delete isn't enabled (`@EnableSoftDelete`). */
    async softDelete(where: VSRepoWhere<Entity>, options?: SimpleMethodOptions<Entity, OrmTypes>): Promise<Entity> {
        const payload = this.getSoftDeletePayload();

        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.update(resolveWhere(where, "all"), payload, opt),
            "softDelete",
            options,
            { requiredWhere: true },
        );
    }

    /** Marks the record matching the primary key as deleted. */
    async softRemove(id: PKType, options?: SimpleMethodOptions<Entity, OrmTypes>): Promise<Entity> {
        const payload = this.getSoftDeletePayload();

        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.update(resolveWhere(this.wherePk(id), "all"), payload, opt),
            "softRemove",
            options,
        );
    }

    /** Same as `softDelete`, but for every record matching `where`. Returns how many were updated. */
    async softDeleteMany(
        where: VSRepoWhere<Entity>,
        options?: RestrictMethodOptions<Entity, OrmTypes>,
    ): Promise<number> {
        const payload = this.getSoftDeletePayload();

        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.updateMany(resolveWhere(where, "all"), payload, opt),
            "softDeleteMany",
            options,
            { requiredWhere: true },
        );
    }

    /**
     * Same as `softDeleteMany`, but returns the updated records. By default it also updates and returns the records that were already deleted, so pass
     * `see: "active"` to get only the ones that are deleted by this call.
     */
    async softDeleteManyReturning(
        where: VSRepoWhere<Entity>,
        options?: SimpleMethodOptions<Entity, OrmTypes>,
    ): Promise<Entity[]> {
        const payload = this.getSoftDeletePayload();

        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.updateManyReturning(resolveWhere(where, "all"), payload, opt),
            "softDeleteManyReturning",
            options,
            { requiredWhere: true },
        );
    }

    /** Reverts a soft delete on the record matching `where`, clearing the soft-delete field. Throws if soft delete isn't enabled. */
    async restore(where: VSRepoWhere<Entity>, options?: SimpleMethodOptions<Entity, OrmTypes>): Promise<Entity> {
        const payload = this.getRestorePayload();

        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.update(resolveWhere(where, "all"), payload, opt),
            "restore",
            options,
            { requiredWhere: true },
        );
    }

    /** Reverts a soft delete on the record matching the primary key. */
    async recover(id: PKType, options?: SimpleMethodOptions<Entity, OrmTypes>): Promise<Entity> {
        const payload = this.getRestorePayload();

        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.update(resolveWhere(this.wherePk(id), "all"), payload, opt),
            "recover",
            options,
        );
    }

    /** Same as `restore`, but for every record matching `where`. Returns how many were updated. */
    async restoreMany(where: VSRepoWhere<Entity>, options?: RestrictMethodOptions<Entity, OrmTypes>): Promise<number> {
        const payload = this.getRestorePayload();

        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.updateMany(resolveWhere(where, "all"), payload, opt),
            "restoreMany",
            options,
            { requiredWhere: true },
        );
    }

    /**
     * Same as `restoreMany`, but returns the updated records. By default it also updates and returns the records that weren't deleted, so pass
     * `see: "removed"` to get only the ones that are restored by this call.
     */
    async restoreManyReturning(
        where: VSRepoWhere<Entity>,
        options?: SimpleMethodOptions<Entity, OrmTypes>,
    ): Promise<Entity[]> {
        const payload = this.getRestorePayload();

        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.updateManyReturning(resolveWhere(where, "all"), payload, opt),
            "restoreManyReturning",
            options,
            { requiredWhere: true },
        );
    }

    /**
     * Atomically adds `value` to a numeric field of the record matching `where` and returns the record.
     *
     * @example
     * ```typescript
     * await productRepository.increment("stock", 5, { id: "1" });
     * ```
     */
    async increment<Field extends NumericKeys<Entity>>(
        field: Field,
        value: NonNullable<UnwrapReference<Entity[Field]>>,
        where: VSRepoWhere<Entity>,
        options?: SimpleMethodOptions<Entity, OrmTypes>,
    ): Promise<Entity> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.incrementOne(field, value, resolveWhere(where), opt),
            "increment",
            options,
            { requiredWhere: true },
        );
    }

    /** Atomically subtracts `value` from a numeric field of the record matching `where` and returns the record. */
    async decrement<Field extends NumericKeys<Entity>>(
        field: Field,
        value: NonNullable<UnwrapReference<Entity[Field]>>,
        where: VSRepoWhere<Entity>,
        options?: SimpleMethodOptions<Entity, OrmTypes>,
    ): Promise<Entity> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.decrementOne(field, value, resolveWhere(where), opt),
            "decrement",
            options,
            { requiredWhere: true },
        );
    }

    /** Atomically multiplies a numeric field of the record matching `where` by `value` and returns the record. */
    async multiply<Field extends NumericKeys<Entity>>(
        field: Field,
        value: NonNullable<UnwrapReference<Entity[Field]>>,
        where: VSRepoWhere<Entity>,
        options?: SimpleMethodOptions<Entity, OrmTypes>,
    ): Promise<Entity> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.multiplyOne(field, value, resolveWhere(where), opt),
            "multiply",
            options,
            { requiredWhere: true },
        );
    }

    /** Atomically divides a numeric field of the record matching `where` by `value` and returns the record. */
    async divide<Field extends NumericKeys<Entity>>(
        field: Field,
        value: NonNullable<UnwrapReference<Entity[Field]>>,
        where: VSRepoWhere<Entity>,
        options?: SimpleMethodOptions<Entity, OrmTypes>,
    ): Promise<Entity> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.divideOne(field, value, resolveWhere(where), opt),
            "divide",
            options,
            { requiredWhere: true },
        );
    }

    /** Same as `increment`, but for every record matching `where`. Returns how many were updated. */
    async incrementMany<Field extends NumericKeys<Entity>>(
        field: Field,
        value: NonNullable<UnwrapReference<Entity[Field]>>,
        where: VSRepoWhere<Entity>,
        options?: RestrictMethodOptions<Entity, OrmTypes>,
    ): Promise<number> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.incrementMany(field, value, resolveWhere(where), opt),
            "incrementMany",
            options,
            { requiredWhere: true },
        );
    }

    /** Same as `incrementMany`, but returns the updated records instead of how many were updated. */
    async incrementManyReturning<Field extends NumericKeys<Entity>>(
        field: Field,
        value: NonNullable<UnwrapReference<Entity[Field]>>,
        where: VSRepoWhere<Entity>,
        options?: SimpleMethodOptions<Entity, OrmTypes>,
    ): Promise<Entity[]> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.incrementManyReturning(field, value, resolveWhere(where), opt),
            "incrementManyReturning",
            options,
            { requiredWhere: true },
        );
    }

    /** Same as `decrement`, but for every record matching `where`. Returns how many were updated. */
    async decrementMany<Field extends NumericKeys<Entity>>(
        field: Field,
        value: NonNullable<UnwrapReference<Entity[Field]>>,
        where: VSRepoWhere<Entity>,
        options?: RestrictMethodOptions<Entity, OrmTypes>,
    ): Promise<number> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.decrementMany(field, value, resolveWhere(where), opt),
            "decrementMany",
            options,
            { requiredWhere: true },
        );
    }

    /** Same as `decrementMany`, but returns the updated records instead of how many were updated. */
    async decrementManyReturning<Field extends NumericKeys<Entity>>(
        field: Field,
        value: NonNullable<UnwrapReference<Entity[Field]>>,
        where: VSRepoWhere<Entity>,
        options?: SimpleMethodOptions<Entity, OrmTypes>,
    ): Promise<Entity[]> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.decrementManyReturning(field, value, resolveWhere(where), opt),
            "decrementManyReturning",
            options,
            { requiredWhere: true },
        );
    }

    /** Same as `multiply`, but for every record matching `where`. Returns how many were updated. */
    async multiplyMany<Field extends NumericKeys<Entity>>(
        field: Field,
        value: NonNullable<UnwrapReference<Entity[Field]>>,
        where: VSRepoWhere<Entity>,
        options?: RestrictMethodOptions<Entity, OrmTypes>,
    ): Promise<number> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.multiplyMany(field, value, resolveWhere(where), opt),
            "multiplyMany",
            options,
            { requiredWhere: true },
        );
    }

    /** Same as `multiplyMany`, but returns the updated records instead of how many were updated. */
    async multiplyManyReturning<Field extends NumericKeys<Entity>>(
        field: Field,
        value: NonNullable<UnwrapReference<Entity[Field]>>,
        where: VSRepoWhere<Entity>,
        options?: SimpleMethodOptions<Entity, OrmTypes>,
    ): Promise<Entity[]> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.multiplyManyReturning(field, value, resolveWhere(where), opt),
            "multiplyManyReturning",
            options,
            { requiredWhere: true },
        );
    }

    /** Same as `divide`, but for every record matching `where`. Returns how many were updated. */
    async divideMany<Field extends NumericKeys<Entity>>(
        field: Field,
        value: NonNullable<UnwrapReference<Entity[Field]>>,
        where: VSRepoWhere<Entity>,
        options?: RestrictMethodOptions<Entity, OrmTypes>,
    ): Promise<number> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.divideMany(field, value, resolveWhere(where), opt),
            "divideMany",
            options,
            { requiredWhere: true },
        );
    }

    /** Same as `divideMany`, but returns the updated records instead of how many were updated. */
    async divideManyReturning<Field extends NumericKeys<Entity>>(
        field: Field,
        value: NonNullable<UnwrapReference<Entity[Field]>>,
        where: VSRepoWhere<Entity>,
        options?: SimpleMethodOptions<Entity, OrmTypes>,
    ): Promise<Entity[]> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.divideManyReturning(field, value, resolveWhere(where), opt),
            "divideManyReturning",
            options,
            { requiredWhere: true },
        );
    }

    /**
     * Returns the sum of a numeric field across every record matching `where`.
     */
    async sum(
        field: NumericKeys<Entity>,
        where?: VSRepoWhere<Entity>,
        options?: RestrictMethodOptions<Entity, OrmTypes>,
    ): Promise<number | null> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.sum(field, resolveWhere(where ?? {}), opt),
            "sum",
            options,
        );
    }

    /**
     * Returns the average of a numeric field across every record matching `where`.
     */
    async average(
        field: NumericKeys<Entity>,
        where?: VSRepoWhere<Entity>,
        options?: RestrictMethodOptions<Entity, OrmTypes>,
    ): Promise<number | null> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.average(field, resolveWhere(where ?? {}), opt),
            "average",
            options,
        );
    }

    /**
     * Returns the minimum of a numeric field across every record matching `where`.
     */
    async min(
        field: NumericKeys<Entity>,
        where?: VSRepoWhere<Entity>,
        options?: RestrictMethodOptions<Entity, OrmTypes>,
    ): Promise<number | null> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.min(field, resolveWhere(where ?? {}), opt),
            "min",
            options,
        );
    }

    /**
     * Returns the maximum of a numeric field across every record matching `where`.
     */
    async max(
        field: NumericKeys<Entity>,
        where?: VSRepoWhere<Entity>,
        options?: RestrictMethodOptions<Entity, OrmTypes>,
    ): Promise<number | null> {
        return this.execBaseMethod(
            (opt, resolveWhere) => this.adapter.max(field, resolveWhere(where ?? {}), opt),
            "max",
            options,
        );
    }
}
