<a id="top"></a>

🇺🇸 English | [🇧🇷 Português](./raw-query-builder.pt-BR.md)

[← Back to the table of contents](./README.md)

# Raw query builder

`createRawQueryBuilder(db?)` returns a fluent, ORM-agnostic SQL builder for hand-written **`SELECT`** queries. It's available on every `VSRepository` instance and goes through the same adapter as every other method:

```typescript
import { VSql } from "vsrepo";

const rows = await invoiceRepository
    .createRawQueryBuilder()
    .select("i.id", "i.total", "u.name")
    .from("invoice", "i")
    .innerJoin("user", "u", "u.id = i.user_id")
    .where(VSql.sql`u.active = ${true}`)
    .andWhere("i.deleted_at is null")
    .groupBy("i.id", "u.name")
    .having(VSql.sql`count(*) > ${1}`)
    .orderBy("i.total", "desc")
    .limit(20)
    .offset(0)
    .execute<{ id: string; total: number; name: string }[]>();
```

Nothing reaches the database until [`execute()`](#running-the-query) is called. The builder is **mutable**: every chained call changes the same instance and returns it, so use [`clone()`](#reusing-and-cloning-a-builder) to derive variations from a common base.

`toSql()`/`execute()` compile the query through the adapter's `getPlaceholder()` — the same mechanism as [`VSql`](./query-methods.md#parameterized-fragments-with-vsql) — so the placeholders follow your database's native syntax. The generated SQL uses lowercase keywords (`select`, `from`, `where`, ...).

## Building the query

Every clause accepts a raw, trusted string (an identifier for `select`/`from`/`groupBy`/`orderBy`, or a plain condition for `on`/`where`/`having`, passed through as-is — never pass user-controlled input) or a [`VSql`](./query-methods.md#parameterized-fragments-with-vsql) fragment for anything parameterized or aliased. Conditions can also be [grouped](#grouping-conditions-with-vsbrackets):

| Method                                                                 | Description                                                                                                                                                                                                               |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `select(...columns)`                                                   | Columns/expressions to select, replacing any previous `select`. No arguments is equivalent to `SELECT *`.                                                                                                                 |
| `selectDistinct(...columns)`                                           | Same as `select`, but adds `DISTINCT`. Requires at least one column — it throws a `VSRepoError` otherwise. Calling `select()` afterwards turns `DISTINCT` off again.                                                      |
| `from(target, alias?)`                                                 | The `FROM` target, replacing any previous one. See [Subqueries](#subqueries).                                                                                                                                             |
| `innerJoin/leftJoin/rightJoin/fullJoin(target, alias, on)`             | Adds a join. `target` accepts the same values as `from()`; `on` accepts the same values as `where()`.                                                                                                                     |
| `where(condition)` / `andWhere(condition)`                             | Adds a `WHERE` condition. The first call sets the filter; every later `where`/`andWhere` is `AND`-combined with it, each wrapped in parentheses. `condition` can also be a [group](#grouping-conditions-with-vsbrackets). |
| `orWhere(condition)`                                                   | `OR`-combines `condition` with the existing `WHERE` filter.                                                                                                                                                               |
| `groupBy(...columns)`                                                  | Adds columns to `GROUP BY`. Each call appends.                                                                                                                                                                            |
| `having(condition)` / `andHaving(condition)` / `orHaving(condition)`   | Same `AND`/`OR` semantics as `where`/`andWhere`/`orWhere`, for `HAVING`.                                                                                                                                                  |
| `orderBy(column, direction?)` / `orderBy(orders)`                      | Adds columns to `ORDER BY`. Pass one column with an optional `"asc"`/`"desc"` direction, or a list of `[column, direction]` tuples to order by several at once. Each call appends.                                        |
| `limit(limit)`                                                         | Maximum number of rows. Must be a non-negative integer.                                                                                                                                                                   |
| `offset(offset)`                                                       | Number of rows to skip. Must be a non-negative integer.                                                                                                                                                                   |
| `with(name, query, columns?)` / `withRecursive(name, query, columns?)` | Adds a `WITH` (CTE). See [CTEs with `with()`/`withRecursive()`](#ctes-with-withwithrecursive).                                                                                                                            |

## Grouping conditions with `VSBrackets`

`where`, `having` (and their `and`/`or` variants) and the `on` of the joins also accept a group of conditions, compiled inside parentheses: a function that receives an empty `VSBrackets` and returns the one to use, or an instance of it, which can be reused in several queries:

```typescript
// where (u.active = true) and ((u.name = $1) or (u.email = $2))
qb.where("u.active = true").andWhere(b => b.where(VSql.sql`u.name = ${term}`).orWhere(VSql.sql`u.email = ${term}`));

// The same, with an instance
const search = new VSBrackets().where(VSql.sql`u.name = ${term}`).orWhere(VSql.sql`u.email = ${term}`);

qb.where("u.active = true").andWhere(search);
```

| Method                                     | Description                                                                                                                              |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `where(condition)` / `andWhere(condition)` | Adds a condition, `AND`-combined with the previous ones. It accepts the same values as the builder's, so groups can be nested.           |
| `orWhere(condition)`                       | Adds a condition, `OR`-combined with the previous ones.                                                                                  |
| `not(condition)`                           | Adds a negated condition, `AND`-combined with the previous ones.                                                                         |
| `exists(subquery)`                         | Adds an `EXISTS`, `AND`-combined with the previous ones. Accepts a builder, a subquery function or a `VSql` ([Subqueries](#subqueries)). |
| `toVSql()`                                 | Compiles the group into a `VSql`, without the outer parentheses.                                                                         |

```typescript
// where (u.active = true) and ((not ((u.role = 'admin') or (u.role = 'owner'))))
qb.where("u.active = true").andWhere(b => b.not(n => n.where("u.role = 'admin'").orWhere("u.role = 'owner'")));

// where ((exists (select 1 from invoice i where (i.user_id = u.id))))
qb.where(b => b.exists(sub => sub.select("1").from("invoice", "i").where("i.user_id = u.id")));

// not exists
qb.where(b => b.not(n => n.exists(sub => sub.select("1").from("invoice", "i").where("i.user_id = u.id"))));
```

- To `OR`-combine a `not` or an `exists`, nest it: `b.where(...).orWhere(n => n.not(...))`. They change the group and return it, so `b.orWhere(b.not(...))` would add the group to itself, and throws.
- Each condition is compiled when it's added: changing a `VSBrackets` later doesn't affect the queries it was already added to.
- An empty group throws a `VSRepoError`. If all of its conditions are optional, only add the group when there is at least one.
- `exists` doesn't accept a function in a group created with `new VSBrackets()`, which has no sub-builder to give to it. Pass a builder or a `VSql` instead.

## Subqueries

`from()` and every `join()` accept, besides a raw table name or a `VSql` fragment, another `VSRawQueryBuilder` (compiled inline and wrapped in parentheses) or a **subquery function** — `sub => sub.select(...)...` — which receives a fresh builder sharing this one's `db`/adapter/logger, so you don't have to call `createRawQueryBuilder()` again for it:

```typescript
// Subquery builder passed directly
const recentInvoices = invoiceRepository
    .createRawQueryBuilder()
    .select("*")
    .from("invoice")
    .where(VSql.sql`created_at > now() - interval '7 days'`);

const perUser = await invoiceRepository
    .createRawQueryBuilder()
    .select("user_id", VSql.sql`count(*) AS total`)
    .from(recentInvoices)
    .groupBy("user_id")
    .execute();

// Subquery function, inline
const qb = userRepository
    .createRawQueryBuilder()
    .select("u.id")
    .from("user", "u")
    .innerJoin(sub => sub.select("user_id").from("invoice").groupBy("user_id"), "i", VSql.sql`i.user_id = u.id`);
```

A subquery can also be spliced directly into a `VSql` fragment anywhere — most commonly inside a `WHERE ... IN (...)` — via [`toVSql()`](#running-the-query):

```typescript
const usersWithInvoices = await userRepository
    .createRawQueryBuilder()
    .select("*")
    .from("user")
    .where(VSql.sql`id IN (${invoiceRepository.createRawQueryBuilder().select("user_id").from("invoice").toVSql()})`)
    .execute();
```

## CTEs with `with()`/`withRecursive()`

`with(name, query, columns?)` adds a `WITH` (common table expression) that any later `from()`/`join()`/subquery in the same builder can reference by `name`, just like a real table. Each call adds one CTE; call it again to add more — they're all listed under a single `WITH`, in the order added. `query` accepts the same values as a [subquery](#subqueries) (a `VSRawQueryBuilder`, a subquery function, or a `VSql` fragment), and `columns` is an optional explicit column list, rendered as `name(col1, col2) AS (...)`:

```typescript
const rows = await invoiceRepository
    .createRawQueryBuilder()
    .with("big_spenders", qb => qb.select("user_id").from("invoice").groupBy("user_id").having("sum(total) > 1000"))
    .select("u.*")
    .from("user", "u")
    .innerJoin("big_spenders", "bs", "bs.user_id = u.id")
    .execute();
```

`withRecursive(name, query, columns?)` is the same, but marks the whole `WITH` clause as `RECURSIVE` — required by the SQL standard for a CTE that references itself in its own body. Since a single `SELECT` builder can't express a `UNION`, the recursive body is usually a `VSql` fragment:

```typescript
const orgChart = await employeeRepository
    .createRawQueryBuilder()
    .withRecursive(
        "subordinates",
        VSql.sql`
            SELECT id, manager_id, 1 AS depth FROM employee WHERE id = ${managerId}
            UNION ALL
            SELECT e.id, e.manager_id, s.depth + 1 FROM employee e
            INNER JOIN subordinates s ON e.manager_id = s.id
        `,
        ["id", "manager_id", "depth"],
    )
    .select("*")
    .from("subordinates")
    .orderBy("depth")
    .execute();
```

One recursive CTE is enough to make the whole clause `WITH RECURSIVE`, even when combined with other, non-recursive ones added via `with()`.

## Running the query

| Method         | Returns      | Description                                                                                                                                                                                                                                                                             |
| -------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `toVSql()`     | `VSql`       | Compiles every clause into a single `VSql` fragment, in the order `WITH` → `SELECT` → `FROM` → `JOIN`s → `WHERE` → `GROUP BY` → `HAVING` → `ORDER BY` → `LIMIT` → `OFFSET`. Nothing runs — splice the result into another fragment as a subquery, or pass it to `VSRepository.query()`. |
| `toSql()`      | `string`     | Compiles down to a plain SQL string, rendered with the adapter's own placeholder syntax (`$1`, `$2`, ... or `?`). Values are **not** interpolated — use `toVSql()` (`.compile()`) if you also need them.                                                                                |
| `execute<T>()` | `Promise<T>` | Compiles and runs the query through the adapter, returning whatever `adapter.query()` resolves to for this SQL (typically the matching rows). `T` defaults to `any`.                                                                                                                    |

`toVSql()` throws a `VSRepoError` if no `from()` target was set (`select()` alone defaults to `SELECT *`, so it's never the one missing). `toSql()` and `execute()` call `toVSql()`, so they throw for the same reason.

## Transactions and `setDb()`

`createRawQueryBuilder(db?)` accepts the client or transaction to run in. Since nothing runs until `execute()` is called, you can also build the query first and choose where it runs later with `setDb()`:

```typescript
const qb = invoiceRepository.createRawQueryBuilder().select("*").from("invoice");

await invoiceRepository.transaction(async tx => {
    return qb.setDb(tx).execute(); // runs inside the transaction
});
```

`setDb()` returns the builder itself, so it can be chained (`qb.setDb(tx).execute()`). It's also handy together with `clone()` to run the same query against another client without touching the original builder.

## ORM-specific options with `adapterOptions()`

`adapterOptions(options)` sets ORM-specific options that are forwarded untouched to `adapter.query()` when `execute()` runs, and are kept by `clone()`. What it accepts depends on the adapter you use (see [`adapterOptions`](./base-methods.md#adapteroptions)).

```typescript
await invoiceRepository
    .createRawQueryBuilder()
    .select("*")
    .from("invoice")
    .adapterOptions({ timeoutMs: 5_000 })
    .execute();
```

## Reusing and cloning a builder

`clone()` returns an independent builder with the same clauses (including any CTEs) and `db`. Changes made to either one afterwards don't affect the other:

```typescript
const base = userRepository
    .createRawQueryBuilder()
    .select("id")
    .from("user")
    .where(VSql.sql`active = ${true}`);

const withAdmins = await base.clone().andWhere("is_admin = true").execute();
const withMinAge = await base
    .clone()
    .andWhere(VSql.sql`age > ${18}`)
    .execute();
```

## Validation and errors

Arguments are validated as soon as they're passed to a chained method, not when the query runs. An invalid one throws a `VSRepoError` with `type: VSRepoErrorType.QUERY_BUILDER`, whose message starts with the offending argument, and leaves the builder unchanged. `limit` and `offset` must be non-negative integers. Every raw string accepted as an identifier, condition, alias or CTE name/column (as opposed to a `VSql` fragment) must be non-empty/non-blank — an empty one would otherwise silently compile into broken SQL (a trailing comma, an empty `WHERE ()`, ...) instead of failing where you called it:

- `select`/`groupBy`/`orderBy` columns, and `where`/`andWhere`/`orWhere`/`having`/`andHaving`/`orHaving`/`on` conditions, when passed as a string
- `from`/join `alias`, when given
- `with`/`withRecursive`'s `name`, and every item of its optional `columns`

This is a presence check only — the library never parses or otherwise validates the _content_ of a raw SQL string.

```typescript
import { VSRepoError, VSRepoErrorType } from "vsrepo";

try {
    userRepository.createRawQueryBuilder().limit(-1);
} catch (error) {
    if (error instanceof VSRepoError && error.type === VSRepoErrorType.QUERY_BUILDER) {
        console.error(error.message);
    }
}
```

Errors thrown by the adapter while the query runs (e.g. `VSRepoAdapterError`) are not wrapped — they reach you unchanged.

## Raw query builder logs

The builder uses the repository's logger, so it follows the same `logLevel` (see [Logging](./logging.md#logging)):

- `DEBUG` logs, before `execute()` runs, the compiled query and its args. The `db` is never logged.

[⬆️ Back to top](#top)
