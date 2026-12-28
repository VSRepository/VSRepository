import { VSRepoError } from "../../errors/VSRepoError.js";
import { CompiledQuery } from "../../types/utils/compiled-query.type.js";
import { GetPlaceholderFn } from "../../types/utils/get-placeholder-fn.type.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import { getVsPlaceholder } from "./placeholder-fns.util.js";

/**
 * Composable, ORM-agnostic SQL fragment. Values interpolated with `${...}` are always sent as parameters,
 * and nested `VSql` fragments are spliced in (text and parameters), so fragments compose freely.
 * Build one with `VSql.sql` (or `raw`, `join`, `empty`) and pass it to `VSRepository.query()`
 * or the raw query builder.
 *
 * @example
 * ```typescript
 * const filter = onlyActive ? VSql.sql`AND active = ${true}` : VSql.empty;
 *
 * const users = await userRepository.query<User[]>(
 *     VSql.sql`SELECT * FROM ${VSql.raw('"user"')} WHERE id IN (${VSql.join(ids)}) ${filter}`,
 * );
 * ```
 *
 * @publicApi
 */
export class VSql {
    private constructor(
        private readonly chunks: readonly string[],
        private readonly values: readonly unknown[],
    ) {}

    /**
     * @internal
     */
    static create(chunks: readonly string[], values: readonly unknown[]): VSql {
        return new VSql(chunks, values);
    }

    /**
     * Appends `value` to the in-progress `chunks`/`values` pair: a nested
     * `VSql` is spliced in (its own text merged into the current trailing
     * chunk, its own parameters appended in order), anything else becomes a
     * single new parameter. `chunks` always has `values.length + 1` entries.
     */
    private static appendValue(chunks: string[], values: unknown[], value: unknown): void {
        if (value instanceof VSql) {
            chunks[chunks.length - 1] += value.chunks[0] ?? "";

            for (let i = 0; i < value.values.length; i++) {
                values.push(value.values[i]);
                chunks.push(value.chunks[i + 1] ?? "");
            }
        } else {
            values.push(value);
            chunks.push("");
        }
    }

    /**
     * Compiles the fragment into a SQL string and its positional `args`.
     *
     * @param getPlaceholder Renders the placeholder for the parameter at `index` (0-based position in `args`).
     * Defaults to `getVsPlaceholder` (`?1`, `?2`, ...).
     */
    compile(getPlaceholder: GetPlaceholderFn = getVsPlaceholder): CompiledQuery {
        let text = this.chunks[0] ?? "";

        for (let i = 0; i < this.values.length; i++) {
            text += getPlaceholder(i) + (this.chunks[i + 1] ?? "");
        }

        return { query: text, args: [...this.values] };
    }

    /**
     * Builds a fragment from a tagged template. Each `${value}` becomes a parameter, except nested
     * `VSql` fragments, which are spliced in.
     *
     * @example
     * ```typescript
     * const fragment = VSql.sql`SELECT * FROM "user" WHERE email = ${email}`;
     * ```
     */
    static sql(strings: TemplateStringsArray, ...values: unknown[]): VSql {
        if (strings[0] === undefined) this.throwInvalidEscape();

        const chunks: string[] = [strings[0]];
        const outValues: unknown[] = [];

        for (let i = 0; i < values.length; i++) {
            const chunk = strings[i + 1];
            if (chunk === undefined) this.throwInvalidEscape();

            const value = values[i];
            VSql.appendValue(chunks, outValues, value);

            chunks[chunks.length - 1] += chunk;
        }

        return new VSql(chunks, outValues);
    }

    private static throwInvalidEscape(): never {
        throw new VSRepoError(
            "The SQL template has an invalid escape sequence; write a literal backslash as '\\\\'",
            VSRepoErrorType.VSQL,
        );
    }

    /**
     * Inserts `text` into the query as-is, unparameterized: for identifiers (table/column names) or keywords
     * that can't be bound. `text` is never escaped, so only pass trusted input.
     *
     * @example
     * ```typescript
     * VSql.sql`SELECT * FROM ${VSql.raw('"user"')} WHERE active = ${true}`;
     * ```
     */
    static raw(text: string): VSql {
        if (typeof text !== "string") {
            throw new VSRepoError("'VSql.raw' expects 'text' to be a string", VSRepoErrorType.VSQL);
        }

        return new VSql([text], []);
    }

    /**
     * An empty fragment (no text, no parameters), handy as the "nothing" branch of a conditional.
     *
     * @example
     * ```typescript
     * onlyActive ? VSql.sql`AND active = true` : VSql.empty;
     * ```
     */
    static readonly empty: VSql = new VSql([""], []);

    /**
     * Joins `values` into one fragment, separated by `separator` and wrapped by `prefix`/`suffix`.
     * Each value becomes a parameter, or is spliced in if it's a `VSql`. Commonly used for `IN (...)` lists.
     *
     * @example
     * ```typescript
     * VSql.sql`WHERE id IN (${VSql.join(ids)})`;
     * ```
     */
    static join(values: readonly unknown[], separator = ", ", prefix = "", suffix = ""): VSql {
        if (!Array.isArray(values) || values.length === 0) {
            throw new VSRepoError("'VSql.join' expects 'values' to be a non-empty array", VSRepoErrorType.VSQL);
        }

        const chunks: string[] = [prefix];
        const outValues: unknown[] = [];

        for (let i = 0; i < values.length; i++) {
            const value = values[i];
            VSql.appendValue(chunks, outValues, value);
            chunks[chunks.length - 1] += i === values.length - 1 ? suffix : separator;
        }

        return new VSql(chunks, outValues);
    }
}
