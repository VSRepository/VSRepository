import { VSRepoError } from "../../errors/VSRepoError.js";
import { VSRawQueryBuilderCondition } from "../../types/vsrepo/vs-raw-query-builder-condition.type.js";
import { VSRawQueryBuilderCteQuery } from "../../types/vsrepo/vs-raw-query-builder-cte-query.type.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import { toFragment } from "./to-fragment.util.js";
import { VSRawQueryBuilder } from "./vs-raw-query-builder.util.js";
import { VSql } from "./vs-sql.util.js";

type Connector = "and" | "or";
type NewSubBuilder = () => VSRawQueryBuilder;

export interface Condition {
    connector: Connector;
    sql: VSql;
}

export function combineConditions(conditions: Condition[]): VSql {
    let result = VSql.sql`(${conditions[0]!.sql})`;

    for (let i = 1; i < conditions.length; i++) {
        const { connector, sql } = conditions[i]!;
        result = connector === "and" ? VSql.sql`${result} and (${sql})` : VSql.sql`${result} or (${sql})`;
    }

    return result;
}

/**
 * Compiles a condition into a fragment, without the parentheses around it.
 *
 * @param context Name of the calling method/argument, used in the `VSRepoError` message.
 * @param newSubBuilder Creates the builder given to the functions of `exists()` in a group created here.
 * @param parent Group the condition is being added to, which can't be the condition itself.
 */
export function resolveCondition(
    condition: VSRawQueryBuilderCondition,
    context: string,
    newSubBuilder?: NewSubBuilder,
    parent?: VSBrackets,
): VSql {
    const conditionIsFn = typeof condition === "function";
    const resolved = conditionIsFn ? condition(new VSBrackets(newSubBuilder)) : condition;

    if (resolved instanceof VSBrackets) {
        if (resolved === parent) {
            throw new VSRepoError(
                `${context}: Invalid value: A VSBrackets can't be added to itself. ` +
                    `To nest a condition, use a function: ${context}(b => b.not(...))`,
                VSRepoErrorType.QUERY_BUILDER,
            );
        }

        return resolved.toVSql();
    }

    if (conditionIsFn) {
        throw new VSRepoError(
            `${context}: Invalid value: Expected the function to return a VSBrackets`,
            VSRepoErrorType.QUERY_BUILDER,
        );
    }

    return toFragment(resolved, context);
}

/**
 * Group of conditions for the raw query builder, compiled inside parentheses. Give an instance to `where`, `having`,
 * `on`, ..., or a function that receives a new one. Each condition is compiled when it's added, so changing a group
 * later doesn't affect the queries it was already added to.
 *
 * Plain strings are inserted into the SQL as-is, so never pass user-controlled input in them; use a `VSql.sql`
 * fragment for values.
 *
 * @example
 * ```typescript
 * const search = new VSBrackets().where(VSql.sql`u.name = ${term}`).orWhere(VSql.sql`u.email = ${term}`);
 *
 * // where (u.active = true) and ((u.name = $1) or (u.email = $2))
 * qb.where("u.active = true").andWhere(search);
 *
 * // the same, with a function
 * qb.where("u.active = true").andWhere(b =>
 *     b.where(VSql.sql`u.name = ${term}`).orWhere(VSql.sql`u.email = ${term}`),
 * );
 * ```
 *
 * @publicApi
 */
export class VSBrackets {
    private readonly conditions: Condition[] = [];
    private readonly newSubBuilder?: NewSubBuilder;

    constructor();
    /**
     * @internal
     */
    constructor(newSubBuilder?: NewSubBuilder);
    constructor(newSubBuilder?: NewSubBuilder) {
        this.newSubBuilder = newSubBuilder;
    }

    private add(connector: Connector, condition: VSRawQueryBuilderCondition, context: string): this {
        this.conditions.push({ connector, sql: resolveCondition(condition, context, this.newSubBuilder, this) });

        return this;
    }

    /** Adds a condition `and`-combined with the previous ones, wrapped in parentheses. */
    where(condition: VSRawQueryBuilderCondition): this {
        return this.add("and", condition, "where");
    }

    /** Alias for `where`. */
    andWhere(condition: VSRawQueryBuilderCondition): this {
        return this.add("and", condition, "andWhere");
    }

    /** Adds a condition `or`-combined with the previous ones, wrapped in parentheses. */
    orWhere(condition: VSRawQueryBuilderCondition): this {
        return this.add("or", condition, "orWhere");
    }

    /**
     * Adds a negated condition (`not (...)`), `and`-combined with the previous ones. To `or`-combine it, nest it:
     * `orWhere(b => b.not(...))`.
     */
    not(condition: VSRawQueryBuilderCondition): this {
        const sql = resolveCondition(condition, "not", this.newSubBuilder, this);

        this.conditions.push({ connector: "and", sql: VSql.sql`not (${sql})` });

        return this;
    }

    /**
     * Adds an `exists (...)`, `and`-combined with the previous conditions. To negate or `or`-combine it, nest it:
     * `not(b => b.exists(...))`, `orWhere(b => b.exists(...))`.
     *
     * @param subquery A builder, a `VSql` fragment, or a function receiving a sub-builder. The function is only
     * accepted in the groups received from the raw query builder, not in the ones created with `new VSBrackets()`.
     *
     * @example
     * ```typescript
     * // where ((exists (select 1 from invoice i where (i.user_id = u.id))))
     * qb.where(b => b.exists(sub => sub.select("1").from("invoice", "i").where("i.user_id = u.id")));
     * ```
     */
    exists(subquery: VSRawQueryBuilderCteQuery): this {
        this.conditions.push({ connector: "and", sql: VSql.sql`exists (${this.resolveSubquery(subquery)})` });

        return this;
    }

    private resolveSubquery(subquery: VSRawQueryBuilderCteQuery): VSql {
        const subqueryIsFn = typeof subquery === "function";

        if (subqueryIsFn && !this.newSubBuilder) {
            throw new VSRepoError(
                "exists: Invalid value: A VSBrackets created with 'new' has no sub-builder to give to the function. " +
                    "Pass a VSRawQueryBuilder or a VSql instead",
                VSRepoErrorType.QUERY_BUILDER,
            );
        }

        const resolved = subqueryIsFn ? subquery(this.newSubBuilder!()) : subquery;

        if (resolved instanceof VSql) return resolved;

        if (resolved instanceof VSRawQueryBuilder) return resolved.toVSql();

        throw new VSRepoError(
            "exists: Invalid value: Expected a VSRawQueryBuilder or a VSql",
            VSRepoErrorType.QUERY_BUILDER,
        );
    }

    /** Compiles the group into a `VSql` fragment, without the outer parentheses. Throws if it has no conditions. */
    toVSql(): VSql {
        if (!this.conditions.length) {
            throw new VSRepoError(
                "VSBrackets: Invalid value: Expected at least one condition but received none",
                VSRepoErrorType.QUERY_BUILDER,
            );
        }

        return combineConditions(this.conditions);
    }
}
