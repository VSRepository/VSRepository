import { VSRepoError } from "../../errors/VSRepoError.js";
import { AdapterMethodOptions } from "../../types/adapter/adapter-method-options.type.js";
import { ClientOrTransaction } from "../../types/utils/client-or-transaction.type.js";
import { CursorOptions, CursorPosition } from "../../types/utils/cursor-options.type.js";
import { CursorResult } from "../../types/utils/cursor-result.type.js";
import { Ordering } from "../../types/utils/ordering.type.js";
import { PaginatedResult } from "../../types/utils/paginated-result.type.js";
import { Pagination } from "../../types/utils/pagination.type.js";
import { SeeMode } from "../../types/utils/see-mode.type.js";
import { VSRepoAdapterOptions } from "../../types/vsrepo/vsrepo-adapter-options.type.js";
import { VSRepoOrmTypes } from "../../types/vsrepo/vsrepo-orm-types.type.js";
import { VSRepoRelations } from "../../types/vsrepo/vsrepo-relations.type.js";
import { VSRepoRelationsOptions } from "../../types/vsrepo/vsrepo-relations-options.type.js";
import { VSRepoSelect } from "../../types/vsrepo/vsrepo-select.type.js";
import { VSRepoWhere } from "../../types/vsrepo/vsrepo-where.type.js";
import { VSRepoAdapter } from "../../VSRepoAdapter.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import { RelationsOptionsResolver } from "../resolvers/relations-options.resolver.js";
import { MergeWheresResolver } from "../resolvers/merge-wheres.resolver.js";
import {
    buildKeysetWhere,
    encodeCursor,
    invertCursorOrder,
    normalizeCursorOrder,
    resolveCursorValues,
} from "./cursor.util.js";
import { VSLogger } from "./vs-logger.util.js";

/**
 * Fluent builder for queries whose shape is only known at runtime (optional filters, user-controlled
 * ordering and pagination, ...).
 *
 * Chain the configuration methods and run it with a terminal method. Nothing reaches the database before that.
 *
 * The builder is mutable: every call changes the same instance. Use `clone()` to derive variations.
 * Soft delete is respected as in the repository methods.
 *
 * @example
 * ```typescript
 * const result = await userRepository
 *     .createQueryBuilder()
 *     .where({ active: true, balance: { gte: 100 } })
 *     .relations({ address: true })
 *     .orderBy({ createdAt: "desc" })
 *     .limit(20)
 *     .offset(40)
 *     .getResult();
 * ```
 *
 * @publicApi
 */
export class VSQueryBuilder<Entity, OrmTypes extends VSRepoOrmTypes = VSRepoOrmTypes> {
    private options: Omit<AdapterMethodOptions<Entity>, "db" | "pagination"> = {};
    private pagination?: Pagination;
    private cursor?: { backward: boolean; position?: CursorPosition<Entity> };
    private seeMode: SeeMode = "active";
    private whereFilter?: VSRepoWhere<Entity>;

    /**
     * @internal
     */
    constructor(
        private db: ClientOrTransaction<OrmTypes>,
        private readonly adapter: VSRepoAdapter<Entity>,
        private readonly mergeWheresResolver: MergeWheresResolver<Entity>,
        private readonly logger: VSLogger,
        private readonly relationsOptionsResolver: RelationsOptionsResolver<Entity>,
    ) {}

    private static validateNonNegativeInt(value: number, name: "limit" | "offset"): void {
        if (!Number.isInteger(value) || value < 0) {
            throw new VSRepoError(
                `${name}: Invalid value: Expected >=0 but received ${value}`,
                VSRepoErrorType.QUERY_BUILDER,
            );
        }
    }

    private resolveWhere(): VSRepoWhere<Entity> {
        return this.mergeWheresResolver.resolve(
            this.seeMode,
            this.relationsOptionsResolver.resolveWhere(this.whereFilter, this.options.relationsOptions),
        );
    }

    private resolveOptions(): Omit<AdapterMethodOptions<Entity>, "db" | "pagination"> {
        return { ...this.options, relationsOptions: this.relationsOptionsResolver.resolve(this.options) };
    }

    private async execute<R>(operation: string, params: Record<string, unknown>, run: () => Promise<R>): Promise<R> {
        this.logger.logDebug(`Running VSQueryBuilder's '${operation}':`, { see: this.seeMode, ...params });

        return await run();
    }

    /**
     * Sets the client or transaction the query runs on, replacing the one given to `createQueryBuilder()`.
     * It only matters when a terminal method runs, so a builder can be created first and pointed at a transaction later.
     *
     * @example
     * ```typescript
     * const qb = userRepository.createQueryBuilder().where({ active: true });
     *
     * await userRepository.transaction(async tx => qb.setDb(tx).getResult());
     * ```
     */
    setDb(db: ClientOrTransaction<OrmTypes>): this {
        this.db = db;

        return this;
    }

    /** Returns every matching record. */
    async getResult(): Promise<Entity[]> {
        const where = this.resolveWhere();
        const options = { ...this.resolveOptions(), pagination: this.pagination };

        return this.execute("getResult", { where, options }, () =>
            this.adapter.findMany(where, { ...options, db: this.db }),
        );
    }

    /** Returns the first matching record, or `null` if there is none. */
    async getOneResult(): Promise<Entity | null> {
        const where = this.resolveWhere();
        const options = { ...this.resolveOptions(), pagination: this.pagination };

        return this.execute("getOneResult", { where, options }, () =>
            this.adapter.findOne(where, { ...options, db: this.db }),
        );
    }

    /** Returns the first matching record or throws an error when nothing matches. */
    async getOneResultOrThrow(): Promise<Entity> {
        const where = this.resolveWhere();
        const options = { ...this.resolveOptions(), pagination: this.pagination };

        return this.execute("getOneResultOrThrow", { where, options }, () =>
            this.adapter.findOneOrThrow(where, { ...options, db: this.db }),
        );
    }

    /**
     * Counts the records matching the filter.
     */
    async getCount(): Promise<number> {
        const where = this.resolveWhere();

        return this.execute("getCount", { where }, () =>
            this.adapter.count(where, { db: this.db, adapterOptions: this.options.adapterOptions }),
        );
    }

    /** Checks whether at least one record matches the filter. */
    async getExistence(): Promise<boolean> {
        const where = this.resolveWhere();

        return this.execute("getExistence", { where }, () =>
            this.adapter.exists(where, { db: this.db, adapterOptions: this.options.adapterOptions }),
        );
    }

    /**
     * Fetches a page of records plus the total of records matching the filter.
     * `result` honors `orderBy` and `limit`/`offset`; `count` ignores them, so it's the total
     * you need to compute the number of pages.
     *
     * @example
     * ```typescript
     * const { result, count } = await userRepository
     *     .createQueryBuilder()
     *     .where({ active: true })
     *     .limit(20)
     *     .offset(40)
     *     .getResultAndCount();
     * ```
     */
    async getResultAndCount(): Promise<PaginatedResult<Entity[]>> {
        const where = this.resolveWhere();
        const options = { ...this.resolveOptions(), pagination: this.pagination };

        return this.execute("getResultAndCount", { where, options }, async () => {
            const db = this.db;

            const result = await this.adapter.findMany(where, { ...options, db });
            const count = await this.adapter.count(where, { db, adapterOptions: options.adapterOptions });

            return { result, count };
        });
    }

    /**
     * Fetches a page of records using cursor (keyset) pagination, like MikroORM's `findByCursor()`.
     * Unlike `limit`/`offset`, it doesn't skip records, so it stays fast on deep pages and doesn't repeat
     * or lose records when the data changes between pages.
     *
     * Requires an `orderBy` made of scalar fields of the entity (not null in the records), and the
     * order must be deterministic: end it with a unique field (e.g. the primary key), otherwise records
     * with the same values can be skipped between pages. The fields of the `orderBy` must also be in the result
     * (`select`), since the cursors are made of them.
     *
     * The page size is the builder's `limit()` (required; `offset()` isn't allowed) and the direction is set
     * with `after()` (forwards, the default) or `before()` (backwards): the last one called prevails. They accept
     * the `startCursor`/`endCursor` of a previous page (base64url) or an object with the values of the `orderBy`
     * fields. The count only runs when `count: true` is given, and it ignores the cursor and the page size.
     *
     * @example
     * ```typescript
     * const qb = userRepository
     *     .createQueryBuilder()
     *     .where({ active: true })
     *     .orderBy([{ createdAt: "desc" }, { id: "desc" }])
     *     .limit(20);
     *
     * const page1 = await qb.getCursorResult();
     * const page2 = await qb.after(page1.endCursor).getCursorResult();
     * const previous = await qb.before(page2.startCursor).getCursorResult();
     * ```
     */
    async getCursorResult(options: CursorOptions = {}): Promise<CursorResult<Entity>> {
        const backward = this.cursor?.backward ?? false;
        const position = this.cursor?.position;

        if (this.pagination?.offset !== undefined) {
            throw new VSRepoError("offset: Cursor pagination doesn't support offset", VSRepoErrorType.QUERY_BUILDER);
        }

        const pageSize = this.pagination?.limit;

        if (pageSize === undefined) {
            throw new VSRepoError("limit: The page size is required", VSRepoErrorType.QUERY_BUILDER);
        }

        const fields = normalizeCursorOrder(this.options.order);
        const keyset =
            position === undefined
                ? undefined
                : buildKeysetWhere<Entity>(fields, resolveCursorValues(fields, position), backward);

        const thisWhere = this.resolveWhere();
        const existingAnd = thisWhere.AND;
        const where = keyset
            ? {
                  ...thisWhere,
                  AND: [...(Array.isArray(existingAnd) ? existingAnd : existingAnd ? [existingAnd] : []), keyset],
              }
            : thisWhere;

        const pageOptions = {
            ...this.resolveOptions(),
            order: backward ? invertCursorOrder<Entity>(fields) : this.options.order,
            // one more than the page size, only to know whether there are more records
            pagination: { limit: pageSize + 1 },
        };

        return this.execute("getCursorResult", { where, options: pageOptions }, async () => {
            const db = this.db;

            const records = await this.adapter.findMany(where, { ...pageOptions, db });
            const hasMore = records.length > pageSize;
            const items = hasMore ? records.slice(0, pageSize) : records;

            if (backward) items.reverse();

            const result: CursorResult<Entity> = {
                items,
                startCursor: items.length ? encodeCursor(fields, items[0] as object) : null,
                endCursor: items.length ? encodeCursor(fields, items[items.length - 1] as object) : null,
                hasNextPage: backward ? position !== undefined : hasMore,
                hasPrevPage: backward ? hasMore : position !== undefined,
            };

            if (options.count === true) {
                result.totalCount = await this.adapter.count(thisWhere, {
                    db,
                    adapterOptions: pageOptions.adapterOptions,
                });
            }

            return result;
        });
    }

    /**
     * Returns an independent builder with the same filter, options, `see` mode and `db`.
     *
     * @example
     * ```typescript
     * const active = userRepository.createQueryBuilder().where({ active: true });
     *
     * const total = await active.clone().getCount();
     * const firstPage = await active.clone().orderBy({ name: "asc" }).limit(10).getResult();
     * ```
     */
    clone(): VSQueryBuilder<Entity, OrmTypes> {
        const qbClone = new VSQueryBuilder<Entity, OrmTypes>(
            this.db,
            this.adapter,
            this.mergeWheresResolver,
            this.logger,
            this.relationsOptionsResolver,
        );

        qbClone.options = { ...this.options };
        qbClone.pagination = { ...this.pagination };
        qbClone.cursor = this.cursor && { ...this.cursor };
        qbClone.whereFilter = this.whereFilter;
        qbClone.seeMode = this.seeMode;

        return qbClone;
    }

    /**
     * Sets the fields to select, replacing any previous `select`.
     */
    select(select: VSRepoSelect<Entity>): this {
        this.options.select = select;

        return this;
    }

    /**
     * Sets the relations to load, replacing any previous `relations`.
     */
    relations(relations: VSRepoRelations<Entity>): this {
        this.options.relations = relations;

        return this;
    }

    /**
     * Sets the filter, order and pagination of the related records loaded by `select` or `relations`,
     * replacing any previous `relationsOptions`. It doesn't load the relations by itself, but its `whereSee`
     * (or `see`) also applies to the relation filters of `where()` when they aren't loaded.
     */
    relationsOptions(relationsOptions: VSRepoRelationsOptions<Entity>): this {
        this.options.relationsOptions = relationsOptions;

        return this;
    }

    /**
     * Sets the ORM-specific options forwarded to the adapter by the terminal methods, replacing any
     * previous `adapterOptions`.
     */
    adapterOptions(adapterOptions: VSRepoAdapterOptions<OrmTypes>): this {
        this.options.adapterOptions = adapterOptions;

        return this;
    }

    /**
     * Sets the filter, replacing any previous one. Accepts the same `VSRepoWhere` as the repository methods.
     * Soft-delete visibility (`see`) is applied on top of it.
     */
    where(where: VSRepoWhere<Entity>): this {
        this.whereFilter = where;

        return this;
    }

    /**
     * Sets the ordering, replacing any previous one.
     */
    orderBy(order: Ordering<Entity>): this {
        this.options.order = order;

        return this;
    }

    /**
     * Sets the maximum number of records to return.
     *
     * @param limit Non-negative integer.
     */
    limit(limit: number): this {
        VSQueryBuilder.validateNonNegativeInt(limit, "limit");

        this.pagination ??= {};
        this.pagination.limit = limit;

        return this;
    }

    /**
     * Sets how many records to skip.
     *
     * @param offset Non-negative integer.
     */
    offset(offset: number): this {
        VSQueryBuilder.validateNonNegativeInt(offset, "offset");

        this.pagination ??= {};
        this.pagination.offset = offset;

        return this;
    }

    /**
     * Sets `getCursorResult()` to paginate forwards, returning the records after `position`, and replaces any
     * previous `after()`/`before()`: the last one called prevails. Without a position, the page starts at the first
     * record (which is also the default when neither is called). It only affects `getCursorResult()`.
     *
     * @param position The `startCursor`/`endCursor` of a previous page (base64url) or an object with the values
     * of the `orderBy` fields.
     */
    after(position?: CursorPosition<Entity> | null): this {
        this.cursor = { backward: false, position: position ?? undefined };

        return this;
    }

    /**
     * Sets `getCursorResult()` to paginate backwards, returning the records before `position`, and replaces any
     * previous `after()`/`before()`: the last one called prevails. Without a position, the page ends at the last
     * record. It only affects `getCursorResult()`.
     *
     * @param position The `startCursor`/`endCursor` of a previous page (base64url) or an object with the values
     * of the `orderBy` fields.
     */
    before(position?: CursorPosition<Entity> | null): this {
        this.cursor = { backward: true, position: position ?? undefined };

        return this;
    }

    /**
     * Sets which records the query sees when the repository has soft delete enabled. Applies to every
     * terminal method and defaults to `"active"`. It doesn't affect the loaded relations, which have their own `see`
     * in `relationsOptions()`.
     */
    see(seeMode: SeeMode): this {
        this.seeMode = seeMode;

        return this;
    }
}
