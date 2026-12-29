import { VSRepoError } from "../../errors/VSRepoError.js";
import { ClientOrTransaction } from "../../types/utils/client-or-transaction.type.js";
import { CompiledQuery } from "../../types/utils/compiled-query.type.js";
import { OrderTuple } from "../../types/utils/order-tuple.type.js";
import { SortDirection } from "../../types/utils/ordering.type.js";
import { VSRawQueryBuilderCteQuery } from "../../types/vsrepo/vs-raw-query-builder-cte-query.type.js";
import { VSRawQueryBuilderTarget } from "../../types/vsrepo/vs-raw-query-builder-target.type.js";
import { VSRepoAdapterOptions } from "../../types/vsrepo/vsrepo-adapter-options.type.js";
import { VSRepoOrmTypes } from "../../types/vsrepo/vsrepo-orm-types.type.js";
import { VSRepoAdapter } from "../../VSRepoAdapter.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import { VSLogger } from "./vs-logger.util.js";
import { VSql } from "./vs-sql.util.js";

type JoinType = "inner" | "left" | "right" | "full";
type Connector = "and" | "or";

interface JoinClause {
    type: JoinType;
    target: VSql;
    on: VSql;
}

interface Condition {
    connector: Connector;
    sql: VSql;
}

interface CteClause {
    name: string;
    columns?: string[];
    query: VSql;
}

/**
 * Fluent, SQL-agnostic builder for hand-written `select` queries.
 *
 * Nothing reaches the database until `execute()` is called. The builder is mutable: use `clone()` to
 * derive variations. Plain strings are inserted into the SQL as-is (like `VSql.raw`), so never pass
 * user-controlled input in them; use a `VSql.sql` fragment for values.
 *
 * @example
 * ```typescript
 * const rows = await orderRepository
 *     .createRawQueryBuilder()
 *     .select("u.id", "u.name")
 *     .from("user", "u")
 *     .where(VSql.sql`u.active = ${true}`)
 *     .orderBy("u.created_at", "desc")
 *     .limit(20)
 *     .execute<{ id: string; name: string }[]>();
 * ```
 *
 * @publicApi
 */
export class VSRawQueryBuilder<OrmTypes extends VSRepoOrmTypes = VSRepoOrmTypes> {
    private cteClauses: CteClause[] = [];
    private recursiveWith = false;
    private selectColumns: VSql[] = [];
    private distinctSelectMode = false;
    private fromTarget?: VSql;
    private joinClauses: JoinClause[] = [];
    private whereConditions: Condition[] = [];
    private groupByColumns: VSql[] = [];
    private havingConditions: Condition[] = [];
    private orderByClauses: VSql[] = [];
    private limitValue?: number;
    private offsetValue?: number;
    private adapterOptionsValue?: any;

    /**
     * @internal
     */
    constructor(
        private db: ClientOrTransaction<OrmTypes>,
        private readonly adapter: VSRepoAdapter<any>,
        private readonly logger: VSLogger,
    ) {}

    private static validateNonEmptyString(value: string, context: string): void {
        if (value.trim().length === 0) {
            throw new VSRepoError(
                `${context}: Invalid value: Expected a non-empty string but received ${value}`,
                VSRepoErrorType.QUERY_BUILDER,
            );
        }
    }

    /** Converts a raw string into a `VSql.raw` fragment (validating it isn't empty/blank first,
     * since that would silently compile into broken SQL — e.g. a trailing comma or an empty
     * `where ()`) or passes an already-built `VSql` fragment through untouched.
     *
     * @param context Name of the calling method/argument, used in the `VSRepoError` message. */
    private static toFragment(value: string | VSql, context: string): VSql {
        if (typeof value !== "string") {
            return value;
        }

        VSRawQueryBuilder.validateNonEmptyString(value, context);

        return VSql.raw(value);
    }

    private newSubBuilder(): VSRawQueryBuilder<VSRepoOrmTypes> {
        return new VSRawQueryBuilder(this.db, this.adapter, this.logger);
    }

    private resolveSubquery(value: VSRawQueryBuilder | ((sub: VSRawQueryBuilder) => VSRawQueryBuilder | VSql)): VSql {
        const result = typeof value === "function" ? value(this.newSubBuilder()) : value;

        return result instanceof VSRawQueryBuilder ? result.toVSql() : result;
    }

    private resolveTarget(target: VSRawQueryBuilderTarget, context: string, alias?: string): VSql {
        const base =
            target instanceof VSRawQueryBuilder || typeof target === "function"
                ? VSql.sql`(${this.resolveSubquery(target)})`
                : VSRawQueryBuilder.toFragment(target, context);

        if (alias === undefined) {
            return base;
        }

        VSRawQueryBuilder.validateNonEmptyString(alias, "alias");

        return VSql.sql`${base} ${VSql.raw(alias)}`;
    }

    private resolveCteQuery(query: VSRawQueryBuilderCteQuery): VSql {
        return query instanceof VSql ? query : this.resolveSubquery(query);
    }

    private static combine(conditions: Condition[]): VSql {
        let result = VSql.sql`(${conditions[0]!.sql})`;

        for (let i = 1; i < conditions.length; i++) {
            const { connector, sql } = conditions[i]!;
            result = connector === "and" ? VSql.sql`${result} and (${sql})` : VSql.sql`${result} or (${sql})`;
        }

        return result;
    }

    private static validateNonNegativeInt(value: number, name: "limit" | "offset"): void {
        if (!Number.isInteger(value) || value < 0) {
            throw new VSRepoError(
                `${name}: Invalid value: Expected >=0 but received ${value}`,
                VSRepoErrorType.QUERY_BUILDER,
            );
        }
    }

    /**
     * Sets the columns to select, replacing any previous `select`.
     *
     * @param columns Raw column strings or `VSql` fragments. With no arguments, selects `*`.
     */
    select(...columns: (string | VSql)[]): this {
        this.selectColumns = columns.length
            ? columns.map(column => VSRawQueryBuilder.toFragment(column, "select"))
            : [VSql.raw("*")];

        this.distinctSelectMode = false;

        return this;
    }

    /**
     * Sets the columns for a distinct select, replacing any previous `select`.
     */
    selectDistinct(...columns: (string | VSql)[]): this {
        if (!columns.length) {
            throw new VSRepoError(
                `At least one column must be provided to selectDistinct`,
                VSRepoErrorType.QUERY_BUILDER,
            );
        }

        this.selectColumns = columns.map(column => VSRawQueryBuilder.toFragment(column, "select"));

        this.distinctSelectMode = true;

        return this;
    }

    /**
     * Sets the `from` target, replacing any previous one.
     *
     * @param target Table name, `VSql` fragment, or another builder (or a function receiving one),
     * which is compiled as a parenthesized subquery.
     * @param alias Optional alias, written right after the target (raw, trusted text).
     */
    from(target: VSRawQueryBuilderTarget, alias?: string): this {
        this.fromTarget = this.resolveTarget(target, "from", alias);

        return this;
    }

    private addCte(name: string, query: VSRawQueryBuilderCteQuery, columns?: string[]): this {
        VSRawQueryBuilder.validateNonEmptyString(name, "with");

        if (columns) {
            for (let i = 0; i < columns.length; i++) {
                const column = columns[i]!;
                VSRawQueryBuilder.validateNonEmptyString(column, `with columns[${i}]`);
            }
        }

        this.cteClauses.push({ name, columns, query: this.resolveCteQuery(query) });

        return this;
    }

    /**
     * Adds a CTE (`with`). Each call adds one, in the order added.
     *
     * @param name Name the CTE is referenced by (raw, trusted text).
     * @param query The CTE body: a builder, a function receiving a sub-builder, or a `VSql` fragment.
     * @param columns Optional column list, rendered as `name(col1, col2) as (...)`.
     *
     * @example
     * ```typescript
     * qb.with("big_spenders", sub => sub.select("user_id").from("order").groupBy("user_id").having("sum(total) > 1000"))
     *     .select("u.*")
     *     .from("user", "u")
     *     .innerJoin("big_spenders", "bs", "bs.user_id = u.id");
     * ```
     */
    with(name: string, query: VSRawQueryBuilderCteQuery, columns?: string[]): this {
        return this.addCte(name, query, columns);
    }

    /**
     * Same as `with`, but makes the whole `with` clause `recursive`, as required by a CTE that references itself
     * (usually a `VSql` fragment with a `union all`).
     *
     * @example
     * ```typescript
     * qb.withRecursive(
     *     "subordinates",
     *     VSql.sql`
     *         select id, manager_id from employee where id = ${managerId}
     *         union all
     *         select e.id, e.manager_id from employee e join subordinates s on e.manager_id = s.id
     *     `,
     * ).from("subordinates");
     * ```
     */
    withRecursive(name: string, query: VSRawQueryBuilderCteQuery, columns?: string[]): this {
        this.addCte(name, query, columns);
        this.recursiveWith = true;

        return this;
    }

    private addJoin(type: JoinType, target: VSRawQueryBuilderTarget, alias: string, on: string | VSql): this {
        this.joinClauses.push({
            type,
            target: this.resolveTarget(target, "join", alias),
            on: VSRawQueryBuilder.toFragment(on, "on"),
        });

        return this;
    }

    /** Adds an `inner join` on `target`, aliased as `alias`, using the `on` condition. */
    innerJoin(target: VSRawQueryBuilderTarget, alias: string, on: string | VSql): this {
        return this.addJoin("inner", target, alias, on);
    }

    /** Adds a `left join` on `target`, aliased as `alias`, using the `on` condition. */
    leftJoin(target: VSRawQueryBuilderTarget, alias: string, on: string | VSql): this {
        return this.addJoin("left", target, alias, on);
    }

    /** Adds a `right join` on `target`, aliased as `alias`, using the `on` condition. */
    rightJoin(target: VSRawQueryBuilderTarget, alias: string, on: string | VSql): this {
        return this.addJoin("right", target, alias, on);
    }

    /** Adds a `full join` on `target`, aliased as `alias`, using the `on` condition. */
    fullJoin(target: VSRawQueryBuilderTarget, alias: string, on: string | VSql): this {
        return this.addJoin("full", target, alias, on);
    }

    /**
     * Adds a `where` condition. Conditions are `and`-combined, each wrapped in parentheses;
     * use `orWhere` to `or`-combine instead.
     */
    where(condition: string | VSql): this {
        this.whereConditions.push({ connector: "and", sql: VSRawQueryBuilder.toFragment(condition, "where") });

        return this;
    }

    /** Alias for `where`. */
    andWhere(condition: string | VSql): this {
        this.whereConditions.push({ connector: "and", sql: VSRawQueryBuilder.toFragment(condition, "andWhere") });

        return this;
    }

    /** Adds a `where` condition `or`-combined with the previous ones. */
    orWhere(condition: string | VSql): this {
        this.whereConditions.push({ connector: "or", sql: VSRawQueryBuilder.toFragment(condition, "orWhere") });

        return this;
    }

    /** Adds columns to `group by`. Each call appends. */
    groupBy(...columns: (string | VSql)[]): this {
        this.groupByColumns.push(...columns.map(column => VSRawQueryBuilder.toFragment(column, "groupBy")));

        return this;
    }

    /**
     * Adds a `having` condition. Same semantics as `where`: `and`-combined by default,
     * use `orHaving` to `or`-combine.
     */
    having(condition: string | VSql): this {
        this.havingConditions.push({ connector: "and", sql: VSRawQueryBuilder.toFragment(condition, "having") });

        return this;
    }

    /** Alias for `having`. */
    andHaving(condition: string | VSql): this {
        this.havingConditions.push({ connector: "and", sql: VSRawQueryBuilder.toFragment(condition, "andHaving") });

        return this;
    }

    /** Adds a `having` condition `or`-combined with the previous ones. */
    orHaving(condition: string | VSql): this {
        this.havingConditions.push({ connector: "or", sql: VSRawQueryBuilder.toFragment(condition, "orHaving") });

        return this;
    }

    /**
     * Adds columns to `order by`, either one column with an optional direction or a list of
     * `[column, direction]` tuples. Each call appends.
     */
    orderBy(column: string | VSql, direction?: SortDirection): this;
    /** Adds a list of `[column, direction]` tuples to `order by`. */
    orderBy(orders: OrderTuple[]): this;
    orderBy(columnOrOrders: string | VSql | OrderTuple[], direction?: SortDirection): this {
        const orders: OrderTuple[] = Array.isArray(columnOrOrders) ? columnOrOrders : [[columnOrOrders, direction]];
        const clauses: VSql[] = [];

        for (let i = 0; i < orders.length; i++) {
            const order = orders[i]!;
            const direction = order[1]?.toLowerCase();

            if (direction !== undefined && direction !== "asc" && direction !== "desc") {
                throw new VSRepoError(`Invalid 'orderBy' direction`, VSRepoErrorType.QUERY_BUILDER);
            }

            const base = VSRawQueryBuilder.toFragment(order[0], "orderBy");

            clauses.push(direction ? VSql.sql`${base} ${VSql.raw(direction)}` : base);
        }

        // only after all of them are valid, so an error doesn't leave the builder with part of them
        this.orderByClauses.push(...clauses);

        return this;
    }

    /**
     * Sets the maximum number of rows to return, replacing any previous `limit`.
     */
    limit(limit: number): this {
        VSRawQueryBuilder.validateNonNegativeInt(limit, "limit");
        this.limitValue = limit;

        return this;
    }

    /**
     * Sets how many rows to skip, replacing any previous `offset`.
     */
    offset(offset: number): this {
        VSRawQueryBuilder.validateNonNegativeInt(offset, "offset");
        this.offsetValue = offset;

        return this;
    }

    /**
     * Sets the client or transaction the query runs on, replacing the one given to `createRawQueryBuilder()`.
     * It only matters when `execute()` runs, so a builder can be created first and pointed at a transaction later.
     *
     * @example
     * ```typescript
     * const qb = orderRepository.createRawQueryBuilder().select("*").from("order");
     *
     * await orderRepository.transaction(async tx => qb.setDb(tx).execute());
     * ```
     */
    setDb(db: ClientOrTransaction<OrmTypes>): this {
        this.db = db;

        return this;
    }

    /**
     * Sets the ORM-specific options forwarded to the adapter when the query runs, replacing any
     * previous `adapterOptions`.
     */
    adapterOptions(adapterOptions: VSRepoAdapterOptions<OrmTypes>): this {
        this.adapterOptionsValue = adapterOptions;

        return this;
    }

    /** Returns an independent builder with the same clauses, `db` and `adapterOptions`. */
    clone(): VSRawQueryBuilder<OrmTypes> {
        const copy = new VSRawQueryBuilder<OrmTypes>(this.db, this.adapter, this.logger);

        copy.recursiveWith = this.recursiveWith;
        copy.cteClauses = [...this.cteClauses];
        copy.selectColumns = [...this.selectColumns];
        copy.fromTarget = this.fromTarget;
        copy.joinClauses = [...this.joinClauses];
        copy.whereConditions = [...this.whereConditions];
        copy.groupByColumns = [...this.groupByColumns];
        copy.havingConditions = [...this.havingConditions];
        copy.orderByClauses = [...this.orderByClauses];
        copy.limitValue = this.limitValue;
        copy.offsetValue = this.offsetValue;
        copy.distinctSelectMode = this.distinctSelectMode;
        copy.adapterOptionsValue = this.adapterOptionsValue;

        return copy;
    }

    private compileCteClause(): VSql {
        const ctes = this.cteClauses.map(({ name, columns, query }) => {
            const columnList = columns?.length ? VSql.sql`(${VSql.raw(columns.join(", "))}) ` : VSql.empty;

            return VSql.sql`${VSql.raw(name)} ${columnList}as (${query})`;
        });

        return VSql.sql`with ${this.recursiveWith ? VSql.raw("recursive ") : VSql.empty}${VSql.join(ctes, ", ")}`;
    }

    /**
     * Compiles the builder into a `VSql` fragment, to use as a subquery or pass to `VSRepository.query()`.
     * Clauses are emitted as: `with`, `select`, `from`, joins, `where`, `group by`, `having`, `order by`, `limit`, `offset`.
     */
    toVSql(): VSql {
        if (!this.fromTarget) {
            throw new VSRepoError("'from' is required before calling 'toVSql'", VSRepoErrorType.QUERY_BUILDER);
        }

        const select = this.selectColumns.length ? VSql.join(this.selectColumns, ", ") : VSql.raw("*");
        const distinctFragment = this.distinctSelectMode ? VSql.raw("distinct ") : VSql.empty;

        let query = VSql.sql`select ${distinctFragment}${select} from ${this.fromTarget}`;

        for (const { type, target, on } of this.joinClauses) {
            query = VSql.sql`${query} ${VSql.raw(`${type} join`)} ${target} on ${on}`;
        }

        if (this.whereConditions.length) {
            query = VSql.sql`${query} where ${VSRawQueryBuilder.combine(this.whereConditions)}`;
        }

        if (this.groupByColumns.length) {
            query = VSql.sql`${query} group by ${VSql.join(this.groupByColumns, ", ")}`;
        }

        if (this.havingConditions.length) {
            query = VSql.sql`${query} having ${VSRawQueryBuilder.combine(this.havingConditions)}`;
        }

        if (this.orderByClauses.length) {
            query = VSql.sql`${query} order by ${VSql.join(this.orderByClauses, ", ")}`;
        }

        if (this.limitValue !== undefined) {
            query = VSql.sql`${query} limit ${this.limitValue}`;
        }

        if (this.offsetValue !== undefined) {
            query = VSql.sql`${query} offset ${this.offsetValue}`;
        }

        if (this.cteClauses.length) {
            query = VSql.sql`${this.compileCteClause()} ${query}`;
        }

        return query;
    }

    private compileForAdapter(): CompiledQuery {
        return this.toVSql().compile(index => this.adapter.getPlaceholder(index));
    }

    /**
     * Compiles the builder into a SQL string using the adapter's placeholders (e.g. `$1`).
     * Parameter values aren't included: use `toVSql().compile()` to get them too.
     */
    toSql(): string {
        return this.compileForAdapter().query;
    }

    /**
     * Compiles and runs the query through the adapter.
     *
     * @template T Shape of the returned rows.
     */
    async execute<T = any>(): Promise<T> {
        const { query: text, args } = this.compileForAdapter();

        this.logger.logDebug(`Running VSRawQueryBuilder's 'execute':`, { query: text, args });

        return await this.adapter.query<T>(text, {
            args,
            db: this.db,
            modifying: false,
            adapterOptions: this.adapterOptionsValue,
        });
    }
}
