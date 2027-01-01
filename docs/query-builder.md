<a id="top"></a>

🇺🇸 English | [🇧🇷 Português](./query-builder.pt-BR.md)

[← Back to the table of contents](./README.md)

# Query builder

`createQueryBuilder(db?)` returns a fluent builder for queries whose shape is only known at runtime — optional filters, user-controlled ordering and pagination, and so on — where declaring a `@DynamicMethod` for every combination would be impractical. It's available on every `VSRepository` instance and goes through the same adapter as every other method:

```typescript
const { result, count } = await userRepository
    .createQueryBuilder()
    .where({ active: true, balance: { gte: 100 } })
    .relations({ address: true })
    .orderBy({ createdAt: "desc" })
    .limit(20)
    .offset(40)
    .getResultAndCount();
```

Nothing reaches the database until a **terminal method** (`getResult()`, `getCount()`, ...) is called. The builder is **mutable**: every chained call changes the same instance and returns it, so use [`clone()`](#reusing-and-cloning-a-builder) to derive variations from a common base.

For manually constructed SQL queries — see the [Raw query builder](./raw-query-builder.md) instead.

## Building the query

| Method                               | Description                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `select(select)`                     | Fields (and nested relation fields) to select — same shape as in [`select` and `relations`](./select-and-relations.md#select-and-relations). Replaces any previous `select`.                                                                                                                                                                   |
| `relations(relations)`               | Relations to eagerly load. Replaces any previous `relations`.                                                                                                                                                                                                                                                                                  |
| `relationsOptions(relationsOptions)` | Filter (`where` and `see`), ordering (`order`) and pagination (`pagination`) of the related records loaded by `select`/`relations` — see [`relationsOptions`](./select-and-relations.md#filtering-ordering-and-paginating-relations-with-relationsoptions). It doesn't load the relations by itself. Replaces any previous `relationsOptions`. |
| `where(where)`                       | The filter: the same [`VSRepoWhere`](./where.md) used by the rest of the library (field operators, relation filters and `AND`/`OR`/`NOT`). Replaces any previous filter.                                                                                                                                                                       |
| `orderBy(order)`                     | An object or an array of objects with `"asc"`/`"desc"` (lower or upper case). Scalar fields and to-one relations (as a nested ordering) can be ordered. Replaces any previous ordering.                                                                                                                                                        |
| `limit(limit)`                       | Maximum number of records. Must be a non-negative integer.                                                                                                                                                                                                                                                                                     |
| `offset(offset)`                     | Number of records to skip. Must be a non-negative integer.                                                                                                                                                                                                                                                                                     |
| `after(position?)`                   | Only for [`getCursorResult()`](#cursor-pagination-with-getcursorresult): paginates forwards, returning the records after `position` (a cursor string or an object with the `orderBy` values). Without a position, the page starts at the first record. Replaces any previous `after()`/`before()`.                                             |
| `before(position?)`                  | Only for [`getCursorResult()`](#cursor-pagination-with-getcursorresult): paginates backwards, returning the records before `position`. Without a position, the page ends at the last record. Replaces any previous `after()`/`before()`.                                                                                                       |
| `adapterOptions(options)`            | ORM-specific options forwarded as-is to the adapter by every terminal method (see [`adapterOptions`](./base-methods.md#adapteroptions)). What it accepts depends on your adapter. Replaces any previous value.                                                                                                                                 |
| `see(mode)`                          | Soft-delete visibility: `"active"` (default), `"removed"` or `"all"`. See [Soft-delete with `see()`](#soft-delete-with-see).                                                                                                                                                                                                                   |

Calling `where()` again replaces the previous filter, and the [soft-delete](#soft-delete-with-see) filter is added on top of it when the query runs. Since the builder is mutable, a filter that depends on optional inputs is easiest to build as an object first:

```typescript
import type { VSRepoWhere } from "vsrepo";

async function search(filters: { name?: string; onlyActive?: boolean; page: number }) {
    const where: VSRepoWhere<User> = {};

    if (filters.name) where.name = { contains: filters.name, ignoreCase: true };
    if (filters.onlyActive) where.active = true;

    return userRepository
        .createQueryBuilder()
        .where(where)
        .orderBy({ createdAt: "desc" })
        .limit(20)
        .offset((filters.page - 1) * 20)
        .getResultAndCount();
}
```

## Getting results

| Method                      | Returns                               | Adapter call                              | Sent to the adapter                                                                                                                                                                                                                                                 |
| --------------------------- | ------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getResult()`               | `Entity[]`                            | `findMany`                                | `where`, `select`, `relations`, `relationsOptions`, `order`, `pagination`, `adapterOptions`                                                                                                                                                                         |
| `getOneResult()`            | `Entity \| null`                      | `findOne`                                 | `where`, `select`, `relations`, `relationsOptions`, `order`, `pagination`, `adapterOptions`                                                                                                                                                                         |
| `getOneResultOrThrow()`     | `Entity` (throws if not found)        | `findOneOrThrow`                          | `where`, `select`, `relations`, `relationsOptions`, `order`, `pagination`, `adapterOptions`                                                                                                                                                                         |
| `getCount()`                | `number`                              | `count`                                   | `where`, `adapterOptions`                                                                                                                                                                                                                                           |
| `getExistence()`            | `boolean`                             | `exists`                                  | `where`, `adapterOptions`                                                                                                                                                                                                                                           |
| `getResultAndCount()`       | `{ result: Entity[]; count: number }` | `findMany` + `count`                      | `findMany`: `where`, `select`, `relations`, `relationsOptions`, `order`, `pagination`, `adapterOptions` — `count`: `where`, `adapterOptions`                                                                                                                        |
| `getCursorResult(options?)` | `CursorResult<Entity>`                | `findMany` (+ `count` with `count: true`) | `findMany`: `where` (with the cursor's filter), `select`, `relations`, `relationsOptions`, `order` (inverted when going backward), `pagination` (`limit` is the page size + 1), `adapterOptions` — `count`: `where` (without the cursor's filter), `adapterOptions` |

Every terminal method also applies the [`see`](#soft-delete-with-see) mode to the `where` and runs on the builder's `db` (see [`setDb()`](#transactions-and-setdb)). Notes:

- Results are typed as the whole `Entity`, just like the base methods — `select`, `relations` and `relationsOptions` change what is loaded, not the type. See [Strict return typing with `InferMethodReturn`](./select-and-relations.md#strict-return-typing-with-infermethodreturn) if you want it narrowed.
- `getCount()` and `getExistence()` only send the `where` (plus the `db` and `adapterOptions`): `order`, `limit`/`offset`, `select`, `relations` and `relationsOptions` are ignored, so a builder that has pagination still counts every matching record.
- There is no `distinct` support in this builder — for `select distinct`, use [`selectDistinct()`](./raw-query-builder.md#building-the-query) on the raw query builder.

## Pagination with `getResultAndCount()`

Fetches a page and the total number of matching records in one call, like MikroORM's `getResultAndCount()`. `result` honors `order`, `limit` and `offset`; `count` ignores `order` and `pagination` on purpose — it's the total of records matching the `where`, so you can compute the number of pages. The two queries run one after the other, with the same resolved `where` and the same `db`.

```typescript
const pageSize = 20;

const { result, count } = await userRepository
    .createQueryBuilder()
    .where({ active: true })
    .orderBy({ createdAt: "desc" })
    .limit(pageSize)
    .offset((page - 1) * pageSize)
    .getResultAndCount();

const totalPages = Math.ceil(count / pageSize);
```

## Cursor pagination with `getCursorResult()`

Fetches a page using cursor (keyset) pagination, like MikroORM's `findByCursor()`. Instead of skipping records with `offset`, each page starts right after (or right before) a position given by the values of the `orderBy` fields, so deep pages stay fast and no record is repeated or lost when the data changes between pages.

```typescript
const qb = userRepository
    .createQueryBuilder()
    .where({ active: true })
    .orderBy([{ createdAt: "desc" }, { id: "desc" }])
    .limit(20);

const page1 = await qb.getCursorResult();
const page2 = await qb.after(page1.endCursor).getCursorResult();
const previous = await qb.before(page2.startCursor).getCursorResult();
```

The page size comes from the builder's `limit()` (required), and the direction from `after()`/`before()`. Since the builder is mutable, each of them replaces the previous one: **the last one called prevails**. With neither, it paginates forwards from the first record.

| Method              | Description                                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `limit(n)`          | The page size. Required.                                                                                                       |
| `after(position?)`  | Paginates forwards: returns the records after this position. Without it (or with `null`), the page starts at the first record. |
| `before(position?)` | Paginates backwards: returns the records before this position. Without it (or with `null`), the page ends at the last record.  |

`getCursorResult()` has a single, optional, option:

| Option  | Description                                                                                                                               |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `count` | Also counts the records matching the filter and returns it as `totalCount`. Defaults to `false`: the count only runs when you ask for it. |

`after()` and `before()` accept a cursor string (the `startCursor`/`endCursor` of a previous page) or an object with the value of every `orderBy` field. Keys that aren't in the `orderBy` are ignored, so the last item of a page can be passed as is:

```typescript
await qb.after(lastUser).getCursorResult();
await qb.after({ createdAt: new Date("2026-12-01"), id: 42 }).getCursorResult();
```

It returns a `CursorResult<Entity>`:

| Field         | Description                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------- |
| `items`       | The records of the page, always in the order given by `orderBy` (also when going backwards).                  |
| `startCursor` | Cursor of the first item, or `null` if the page is empty.                                                     |
| `endCursor`   | Cursor of the last item, or `null` if the page is empty.                                                      |
| `hasNextPage` | Whether there are records after the page. When going backwards it only tells that a position was given.       |
| `hasPrevPage` | Whether there are records before the page. When going forwards it only tells that a position was given.       |
| `totalCount`  | Total of records matching the filter, ignoring the cursor and the page size. Only present with `count: true`. |

How it works and what to keep in mind:

- The cursor becomes a filter (`OR` of comparisons over the `orderBy` fields) that is merged, with `AND`, with the `where` and the [soft-delete](#soft-delete-with-see) filter. The page asks the adapter for one record more than the page size, only to know whether there are more of them, so there's no extra query for it.
- An `orderBy` is required, and it must be deterministic: no tiebreaker is added, so end it with a unique field (e.g. the primary key), otherwise records with the same values can be skipped between pages.
- The cursor string is base64url-encoded and tied to the `orderBy` it was generated with: using it with another `orderBy` throws. `Date` and `bigint` values survive the round trip as-is; decimal values are kept as strings and compared as strings, so they keep full precision.
- **Security:** the cursor is only base64url-encoded and carries the `orderBy` field values, so treat it as untrusted input and don't order by sensitive fields. A forged cursor can't bypass the `where`, but an invalid one throws a `VSRepoError`.
- Only scalar fields of the entity, except binaries, can be in the `orderBy` (ordering by to-one relations isn't supported), and their values can't be `null`.
- The `orderBy` fields must be in the loaded records, since the cursors are made of them: if you use `select`, include them.
- `offset()` isn't supported, and `limit()` is required: it's the page size. `after()`/`before()` only affect `getCursorResult()`.

## Soft-delete with `see()`

On a repository with [soft-delete enabled](./soft-delete.md) (`@EnableSoftDelete`), the builder only sees non-deleted records by default, like every other method. Use `see()` to change that — it applies to every terminal method (both queries of `getResultAndCount()` included):

```typescript
await userRepository.createQueryBuilder().getResult(); // default — only non-deleted records
await userRepository.createQueryBuilder().see("removed").getResult(); // only soft-deleted records
await userRepository.createQueryBuilder().see("all").getResult(); // everything, ignoring soft-delete
```

Repositories without `@EnableSoftDelete` ignore `see()`.

`see()` doesn't affect the related records loaded by `select`/`relations`: use `relationsConfig` or the `see` of `relationsOptions()` for them (see [Soft-delete in loaded relations](./soft-delete.md#soft-delete-in-loaded-relations)). The same goes for the relation filters of `where()`, which also have `whereSee` (see [Soft-delete in relation filters](./soft-delete.md#soft-delete-in-relation-filters)).

## Transactions and `setDb()`

`createQueryBuilder(db?)` accepts the client or transaction to run in. Since nothing runs until a terminal method is called, you can also build the query first and choose where it runs later with `setDb()`:

```typescript
const qb = userRepository.createQueryBuilder().where({ active: true }).orderBy({ createdAt: "desc" });

await userRepository.transaction(async tx => {
    qb.setDb(tx); // from here on, the builder runs inside the transaction
    const users = await qb.getResult();

    await userLogsRepository.save({ action: "Users listed", data: { count: users.length } }, { db: tx });
});
```

`setDb()` returns the builder itself, so it can be chained (`qb.setDb(tx).getResult()`). It's also handy together with `clone()` to run the same query against another client without touching the original builder.

## Reusing and cloning a builder

`clone()` returns an independent builder with the same filter, options, `see` mode and `db`. Changes made to either one afterwards don't affect the other:

```typescript
const active = userRepository.createQueryBuilder().where({ active: true });

const total = await active.clone().getCount();
const firstPage = await active.clone().orderBy({ name: "asc" }).limit(10).getResult();
```

## Validation and errors

`limit` and `offset` are validated as soon as they're passed, not when the query runs: a value that isn't a non-negative integer throws a `VSRepoError` with `type: VSRepoErrorType.QUERY_BUILDER`, whose message starts with the offending argument, and leaves the builder unchanged.

```typescript
import { VSRepoError, VSRepoErrorType } from "vsrepo";

try {
    userRepository.createQueryBuilder().limit(-1);
} catch (error) {
    if (error instanceof VSRepoError && error.type === VSRepoErrorType.QUERY_BUILDER) {
        console.error(error.message);
    }
}
```

`getCursorResult()` validates its arguments when it runs, also with a `VSRepoError` of the `QUERY_BUILDER` type: a missing `limit()` (page size) or `orderBy`, an `offset`, an invalid or mismatched cursor, and `null` values (or fields missing from the records) in the `orderBy` fields.

Errors thrown by the adapter while the query runs (e.g. `VSRepoAdapterError`) are not wrapped — they reach you unchanged.

## Query builder logs

The builder uses the repository's logger, so it follows the same `logLevel` (see [Logging](./logging.md#logging)):

- `DEBUG` logs each terminal method with the resolved query: the `see` mode, the final `where` (already including the soft-delete filter) and the options sent to the adapter. The `db` is never logged.

For example, `.where({ active: true }).orderBy({ createdAt: "desc" }).limit(20).getResultAndCount()` on a repository with soft-delete enabled prints this at `DEBUG`:

```text
2026-09-21T05:02:02.089Z [DEBUG] [UserRepositoryLogger] Running VSQueryBuilder's 'getResultAndCount':
{
  "see": "active",
  "where": {
    "active": true,
    "deletedAt": null
  },
  "options": {
    "order": {
      "createdAt": "desc"
    },
    "pagination": {
      "limit": 20
    }
  }
}
```

[⬆️ Back to top](#top)
