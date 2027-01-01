import { AdapterMethodOptions } from "./types/adapter/adapter-method-options.type.js";
import { AdapterQueryOptions } from "./types/adapter/adapter-query-options.type.js";
import { RestrictAdapterMethodOptions } from "./types/adapter/restrict-adapter-method-options.type.js";
import { SimpleAdapterMethodOptions } from "./types/adapter/simple-adapter-method-options.type.js";
import { DeepPartial } from "./types/utils/deep-partial.type.js";
import { UnwrapReference } from "./types/utils/field-kind.type.js";
import { NumericKeys } from "./types/utils/numeric-keys.type.js";
import { WithIgnoreConflicts } from "./types/utils/with-ignore-conflicts.type.js";
import { VSRepoTransactionOptions } from "./types/vsrepo/vsrepo-transaction-options.type.js";
import { VSRepoWhere } from "./types/vsrepo/vsrepo-where.type.js";
import { VSRepoEntityFields } from "./types/adapter/vsrepo-entity-fields.type.js";

/**
 * Contract implemented by ORM-specific adapters (e.g. Prisma, MikroORM). `VSRepository` never talks
 * to the ORM directly: it resolves `where` and options, then delegates every operation to these methods.
 *
 * @publicApi
 */
export abstract class VSRepoAdapter<T = any> {
    /**
     * Configures adapter-specific defaults shared by adapter instances.
     *
     * Adapter implementations may expose this hook when they support global configuration.
     *
     * @param config Adapter-specific global configuration.
     * @param contextName Context the configuration applies to. Without it, it applies to the default context.
     */
    static setGlobalConfig?(config: unknown, contextName?: string): void;

    /**
     * Discards the static state the adapter class keeps for a context, including its global configuration.
     *
     * Adapters only need it when they keep more than the configuration, such as a registry or a cache per context:
     * the configuration alone is already replaced by `setGlobalConfig()`. `@vsrepo/nestjs` calls it once per
     * application, before `setGlobalConfig()`, so an application doesn't inherit what a previous one in the same
     * process left.
     *
     * Instances that already exist must keep working, with the state they were created with.
     *
     * @param contextName Context to reset. Without it, resets the default one.
     */
    static resetContext?(contextName?: string): void;

    /**
     * Opens a transaction directly from a database client when the underlying ORM supports it.
     *
     * Adapters should expose this method when their ORM can start a transaction directly from a
     * `db`. When `db` is already a transaction, it must open a nested transaction (a save point)
     * inside it instead.
     *
     * @param db Database client to open the transaction on, or an existing transaction to nest it in.
     */
    static execInTransaction?<R>(
        db: any,
        fn: (tx: any) => Promise<R>,
        options?: Omit<VSRepoTransactionOptions, "db">,
    ): Promise<R>;

    /**
     * Returns a database client that works outside of any active transaction, derived from `db` (the root
     * client or a transaction client).
     *
     * It is meant for ORMs with an implicit transaction context (e.g. MikroORM, whose `EntityManager`
     * resolves to the active transaction of the async context), where the root client keeps resolving to the
     * active transaction while one is open. `@vsrepo/nestjs` uses it to open an independent transaction
     * (the `REQUIRES_NEW` propagation) and to run code outside of the active one
     * (`NOT_SUPPORTED`). Adapters of ORMs without such a context (e.g. Prisma, whose root client is always
     * outside of any transaction) don't need it: `@vsrepo/nestjs` uses `db` itself when it's missing.
     *
     * The returned client must not take part in any transaction, must use a connection of its own when it
     * runs a query, and must not see uncommitted changes of the active transaction. `execInTransaction()`
     * receiving it must open a new, independent transaction.
     *
     * @param db The root database client or a transaction client.
     */
    static detachDbClient?(db: any): any;

    /**
     * Optional type-only property for the adapter constructor configuration.
     *
     * Adapter implementations should override this property with their constructor configuration type.
     */
    public configType?: any;

    /** Runs `fn` inside a native transaction of the underlying ORM/database. */
    public abstract runInTransaction<R>(fn: (tx: any) => Promise<R>, options?: VSRepoTransactionOptions): Promise<R>;

    /** Returns the underlying ORM client instance used outside of transactions. */
    public abstract getDbClient(): any;

    /** Executes a raw query/statement against the underlying database. Used by `query()`, `@QueryMethod` and the raw query builder. */
    public abstract query<T = any>(query: string, options?: AdapterQueryOptions): Promise<T>;

    /** Fetches a single record matching `where`. */
    public abstract findOne(where?: VSRepoWhere<T>, options?: AdapterMethodOptions<T>): Promise<T | null>;

    /** Fetches a single record matching `where`. Should throw a `VSRepoAdapterError` (`NOT_FOUND`) if none is found. */
    public abstract findOneOrThrow(where?: VSRepoWhere<T>, options?: AdapterMethodOptions<T>): Promise<T>;

    /** Fetches all records matching `where`. */
    public abstract findMany(where?: VSRepoWhere<T>, options?: AdapterMethodOptions<T>): Promise<T[]>;

    /** Creates or updates (upsert) a single record. */
    public abstract save(obj: DeepPartial<T>, options?: SimpleAdapterMethodOptions<T>): Promise<T>;

    /** Creates or updates (upsert) multiple records in a single operation. */
    public abstract saveMany(objs: DeepPartial<T>[], options?: SimpleAdapterMethodOptions<T>): Promise<T[]>;

    /** Creates a single record. */
    public abstract create(obj: DeepPartial<T>, options?: SimpleAdapterMethodOptions<T>): Promise<T>;

    /** Creates multiple records in a single operation. */
    public abstract createMany(
        objs: DeepPartial<T>[],
        options?: WithIgnoreConflicts<RestrictAdapterMethodOptions<T>>,
    ): Promise<number>;

    /** Creates multiple records in a single operation, returning the created records. */
    public abstract createManyReturning(
        objs: DeepPartial<T>[],
        options?: WithIgnoreConflicts<SimpleAdapterMethodOptions<T>>,
    ): Promise<T[]>;

    /** Deletes a single record matching `where`. */
    public abstract delete(where: VSRepoWhere<T>, options?: SimpleAdapterMethodOptions<T>): Promise<T>;

    /** Deletes every record matching `where`, returning the count of affected rows. */
    public abstract deleteMany(where: VSRepoWhere<T>, options?: RestrictAdapterMethodOptions<T>): Promise<number>;

    /** Deletes every record matching `where`, returning the deleted records. */
    public abstract deleteManyReturning(where: VSRepoWhere<T>, options?: SimpleAdapterMethodOptions<T>): Promise<T[]>;

    /** Updates a single record matching `where`. */
    public abstract update(
        where: VSRepoWhere<T>,
        obj: DeepPartial<T>,
        options?: SimpleAdapterMethodOptions<T>,
    ): Promise<T>;

    /** Updates every record matching `where`, returning the count of affected rows. */
    public abstract updateMany(
        where: VSRepoWhere<T>,
        obj: DeepPartial<T>,
        options?: RestrictAdapterMethodOptions<T>,
    ): Promise<number>;

    /** Updates every record matching `where`, returning the updated records. */
    public abstract updateManyReturning(
        where: VSRepoWhere<T>,
        obj: DeepPartial<T>,
        options?: SimpleAdapterMethodOptions<T>,
    ): Promise<T[]>;

    /** Returns the number of records matching `where`. */
    public abstract count(where?: VSRepoWhere<T>, options?: RestrictAdapterMethodOptions<T>): Promise<number>;

    /** Checks whether at least one record matching `where` exists. */
    public abstract exists(where?: VSRepoWhere<T>, options?: RestrictAdapterMethodOptions<T>): Promise<boolean>;

    /** Creates a record if none matches `where`, otherwise updates it. */
    public abstract upsert(
        where: VSRepoWhere<T>,
        create: DeepPartial<T>,
        update: DeepPartial<T>,
        options?: SimpleAdapterMethodOptions<T>,
    ): Promise<T>;

    /** Atomically adds `value` to `field` of the record matching `where`. */
    public abstract incrementOne<K extends NumericKeys<T>>(
        field: K,
        value: NonNullable<UnwrapReference<T[K]>>,
        where: VSRepoWhere<T>,
        options?: SimpleAdapterMethodOptions<T>,
    ): Promise<T>;

    /** Atomically subtracts `value` from `field` of the record matching `where`. */
    public abstract decrementOne<K extends NumericKeys<T>>(
        field: K,
        value: NonNullable<UnwrapReference<T[K]>>,
        where: VSRepoWhere<T>,
        options?: SimpleAdapterMethodOptions<T>,
    ): Promise<T>;

    /** Atomically multiplies `field` of the record matching `where` by `value`. */
    public abstract multiplyOne<K extends NumericKeys<T>>(
        field: K,
        value: NonNullable<UnwrapReference<T[K]>>,
        where: VSRepoWhere<T>,
        options?: SimpleAdapterMethodOptions<T>,
    ): Promise<T>;

    /** Atomically divides `field` of the record matching `where` by `value`. */
    public abstract divideOne<K extends NumericKeys<T>>(
        field: K,
        value: NonNullable<UnwrapReference<T[K]>>,
        where: VSRepoWhere<T>,
        options?: SimpleAdapterMethodOptions<T>,
    ): Promise<T>;

    /** Same as `incrementOne`, for every record matching `where`. Returns the count of affected rows. */
    public abstract incrementMany<K extends NumericKeys<T>>(
        field: K,
        value: NonNullable<UnwrapReference<T[K]>>,
        where: VSRepoWhere<T>,
        options?: RestrictAdapterMethodOptions<T>,
    ): Promise<number>;

    /** Same as `incrementMany`, but returns the updated records instead of the count of affected rows. */
    public abstract incrementManyReturning<K extends NumericKeys<T>>(
        field: K,
        value: NonNullable<UnwrapReference<T[K]>>,
        where: VSRepoWhere<T>,
        options?: SimpleAdapterMethodOptions<T>,
    ): Promise<T[]>;

    /** Same as `decrementOne`, for every record matching `where`. Returns the count of affected rows. */
    public abstract decrementMany<K extends NumericKeys<T>>(
        field: K,
        value: NonNullable<UnwrapReference<T[K]>>,
        where: VSRepoWhere<T>,
        options?: RestrictAdapterMethodOptions<T>,
    ): Promise<number>;

    /** Same as `decrementMany`, but returns the updated records instead of the count of affected rows. */
    public abstract decrementManyReturning<K extends NumericKeys<T>>(
        field: K,
        value: NonNullable<UnwrapReference<T[K]>>,
        where: VSRepoWhere<T>,
        options?: SimpleAdapterMethodOptions<T>,
    ): Promise<T[]>;

    /** Same as `multiplyOne`, for every record matching `where`. Returns the count of affected rows. */
    public abstract multiplyMany<K extends NumericKeys<T>>(
        field: K,
        value: NonNullable<UnwrapReference<T[K]>>,
        where: VSRepoWhere<T>,
        options?: RestrictAdapterMethodOptions<T>,
    ): Promise<number>;

    /** Same as `multiplyMany`, but returns the updated records instead of the count of affected rows. */
    public abstract multiplyManyReturning<K extends NumericKeys<T>>(
        field: K,
        value: NonNullable<UnwrapReference<T[K]>>,
        where: VSRepoWhere<T>,
        options?: SimpleAdapterMethodOptions<T>,
    ): Promise<T[]>;

    /** Same as `divideOne`, for every record matching `where`. Returns the count of affected rows. */
    public abstract divideMany<K extends NumericKeys<T>>(
        field: K,
        value: NonNullable<UnwrapReference<T[K]>>,
        where: VSRepoWhere<T>,
        options?: RestrictAdapterMethodOptions<T>,
    ): Promise<number>;

    /** Same as `divideMany`, but returns the updated records instead of the count of affected rows. */
    public abstract divideManyReturning<K extends NumericKeys<T>>(
        field: K,
        value: NonNullable<UnwrapReference<T[K]>>,
        where: VSRepoWhere<T>,
        options?: SimpleAdapterMethodOptions<T>,
    ): Promise<T[]>;

    /** Returns the sum of `field` across the records matching `where`, or `null` if none match. */
    public abstract sum(
        field: NumericKeys<T>,
        where?: VSRepoWhere<T>,
        options?: RestrictAdapterMethodOptions<T>,
    ): Promise<number | null>;

    /** Returns the average of `field` across the records matching `where`, or `null` if none match. */
    public abstract average(
        field: NumericKeys<T>,
        where?: VSRepoWhere<T>,
        options?: RestrictAdapterMethodOptions<T>,
    ): Promise<number | null>;

    /** Returns the minimum of `field` across the records matching `where`, or `null` if none match. */
    public abstract min(
        field: NumericKeys<T>,
        where?: VSRepoWhere<T>,
        options?: RestrictAdapterMethodOptions<T>,
    ): Promise<number | null>;

    /** Returns the maximum of `field` across the records matching `where`, or `null` if none match. */
    public abstract max(
        field: NumericKeys<T>,
        where?: VSRepoWhere<T>,
        options?: RestrictAdapterMethodOptions<T>,
    ): Promise<number | null>;

    /** Optional. Returns the primary key name, so users don't have to set `pkName` in the `VSRepository` config. */
    public getPkName?(): string;

    /**
     * Optional. Returns the name of the context the adapter was configured with, which the repository uses when its
     * own config doesn't have a `contextName`.
     */
    public getContextName?(): string | undefined;

    /**
     * Optional. Returns the scalar fields and the relations of the entity, which is what lets `VSRepository`
     * validate the field names of dynamic methods (including the `OrderBy` of the name) when it resolves them,
     * instead of failing on the first call. Adapters that don't implement it can't be used with
     * `validateDynamicMethods` enabled.
     *
     * The relations are also what lets `VSRepository` apply soft delete to the related records.
     *
     * It is called once per repository, in its constructor.
     */
    public getEntityFields?(): VSRepoEntityFields;

    /**
     * Returns the placeholder the database/driver expects for the parameter at `index` (0-based position
     * in `args`), e.g. `$1` for Postgres or `?` for SQLite/MySQL. Used to compile `VSql` fragments,
     * `vsPlaceholders` strings and the raw query builder.
     */
    public abstract getPlaceholder(index: number): string;

    /**
     * Returns a value that identifies the entity (e.g. its class, or the model name). It is compared by identity
     * (as a `Map` key) with the `entityReference` of the relations reported by `getEntityFields()`, so both must
     * return the same value for the same entity, whatever the adapter instance.
     */
    public abstract getEntityReference(): unknown;
}
