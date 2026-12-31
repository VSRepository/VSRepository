<a id="top"></a>

# Base methods

🇺🇸 English | [🇧🇷 Português](./base-methods.pt-BR.md)

[← Back to the table of contents](./README.md)

Available automatically on every `VSRepository` subclass. `where` is a [`VSRepoWhere`](./where.md) filter — the same one used by dynamic methods and the query builder. See [Filters](./where.md) for every operator. The options of the constructor are in [Configuration](./configuration.md).

**Reading**

| Method                             | Description                                                                                                                               |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `find(where?, options?)`           | Returns every record matching `where` (all records if omitted); accepts `pagination` and `order` in `options`.                            |
| `findAndCount(where?, options?)`   | Same as `find`, but also returns the total of matching records — see [Finding records and their total](#finding-records-and-their-total). |
| `findOne(where?, options?)`        | Returns the first record matching `where`, or `null`.                                                                                     |
| `findOneOrThrow(where?, options?)` | Same as `findOne`, but throws if nothing matches.                                                                                         |
| `get(id, options?)`                | Fetches a record by primary key, or `null`.                                                                                               |
| `getOrThrow(id, options?)`         | Fetches a record by primary key, throwing if not found.                                                                                   |
| `count(where?, options?)`          | Counts the records matching `where` (all records if omitted).                                                                             |
| `exists(where?, options?)`         | Checks whether at least one record matches `where`, returning `boolean`.                                                                  |
| `has(id, options?)`                | Checks whether a record with the given primary key exists, returning `boolean`.                                                           |

**Writing**

| Method                                      | Description                                                                                                                                                                                                                |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `create(obj, options?)`                     | Creates a record and returns it.                                                                                                                                                                                           |
| `createMany(objs, options?)`                | Creates several records at once, returning how many records were affected, as a `number`. Pass `ignoreConflicts: true` to skip rows that violate a unique constraint.                                                      |
| `createManyReturning(objs, options?)`       | Same as `createMany`, but returns the created records.                                                                                                                                                                     |
| `save(obj \| objs, options?)`               | Creates or updates (upsert) a record — or, given an array, several records in one call.                                                                                                                                    |
| `upsert(where, create, update, options?)`   | Updates the record matching `where` with `update`, or creates it with `create` if none matches.                                                                                                                            |
| `update(where, obj, options?)`              | Updates the record matching `where` and returns it.                                                                                                                                                                        |
| `updateMany(where, obj, options?)`          | Updates every record matching `where`, returning how many records were affected.                                                                                                                                           |
| `updateManyReturning(where, obj, options?)` | Same as `updateMany`, but returns the updated records.                                                                                                                                                                     |
| `patch(id, obj, options?)`                  | Same as `update`, by primary key.                                                                                                                                                                                          |
| `merge(where, obj, options?)`               | Fetches the record matching `where` and returns it deep-merged, in memory, with the given object — does **not** persist anything; `null` if none matches. See [Merging records with `merge`](#merging-records-with-merge). |
| `combine(id, obj, options?)`                | Same as `merge`, but fetches the record by primary key instead of a `where` — `null` if none matches. See [Merging records with `merge`](#merging-records-with-merge).                                                     |

**Deleting** (permanent — for soft-delete see [Soft-delete](./soft-delete.md))

| Method                                 | Description                                                                                  |
| -------------------------------------- | -------------------------------------------------------------------------------------------- |
| `delete(where, options?)`              | Permanently deletes the record matching `where` and returns it.                              |
| `remove(id, options?)`                 | Same as `delete`, by primary key.                                                            |
| `deleteMany(where, options?)`          | Permanently deletes every record matching `where`, returning how many records were affected. |
| `deleteManyReturning(where, options?)` | Same as `deleteMany`, but returns the deleted records.                                       |

**Numeric operations** — see [Atomic and aggregate methods](#atomic-and-aggregate-methods)

| Method                                                                                                                                  | Description                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `increment(field, value, where, options?)`                                                                                              | Atomically adds `value` to a numeric field of the record matching `where`.                  |
| `decrement(field, value, where, options?)`                                                                                              | Atomically subtracts `value` from a numeric field.                                          |
| `multiply(field, value, where, options?)`                                                                                               | Atomically multiplies a numeric field by `value`.                                           |
| `divide(field, value, where, options?)`                                                                                                 | Atomically divides a numeric field by `value`.                                              |
| `incrementMany` / `decrementMany` / `multiplyMany` / `divideMany` `(field, value, where, options?)`                                     | Same as above, for every record matching `where`, returning how many records were affected. |
| `incrementManyReturning` / `decrementManyReturning` / `multiplyManyReturning` / `divideManyReturning` `(field, value, where, options?)` | Same as the `*Many` methods, but return the updated records.                                |
| `sum(field, where?, options?)`                                                                                                          | Sums a numeric field across every matching record; `null` if none match.                    |
| `average(field, where?, options?)`                                                                                                      | Arithmetic mean of a numeric field; `null` if none match.                                   |
| `min(field, where?, options?)`                                                                                                          | Minimum value of a numeric field; `null` if none match.                                     |
| `max(field, where?, options?)`                                                                                                          | Maximum value of a numeric field; `null` if none match.                                     |

**Infrastructure**

| Method                       | Description                                                                                                                                                                                          |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `transaction(fn, options?)`  | Runs `fn` inside a native transaction of the underlying ORM.                                                                                                                                         |
| `getDbClient()`              | Returns the ORM client instance.                                                                                                                                                                     |
| `getAdapter()`               | Returns the adapter, optionally typed as a specific adapter class (`getAdapter<MyAdapter>()`).                                                                                                       |
| `query<T>(query, options?)`  | Executes a raw SQL statement directly against the database — accepts a plain string or a `VSql` fragment. See [Ad-hoc raw queries with `query()`](./query-methods.md#ad-hoc-raw-queries-with-query). |
| `createQueryBuilder(db?)`    | Creates a fluent [query builder](./query-builder.md#query-builder) for queries assembled at runtime.                                                                                                 |
| `createRawQueryBuilder(db?)` | Creates a fluent [raw query builder](./raw-query-builder.md#raw-query-builder) for hand-written `SELECT` queries.                                                                                    |

```typescript
const active = await userRepository.find({ active: true }, { order: { name: "asc" }, pagination: { limit: 20 } });
const user = await userRepository.findOne({ email: "joao@email.com" });

await userRepository.create({ name: "Maria", email: "maria@email.com" });
await userRepository.save([{ name: "Ana" }, { name: "Bia" }]); // several records in one call
await userRepository.update({ email: "maria@email.com" }, { active: false });
await userRepository.deleteMany({ active: false });
```

### When no record is found

| Methods                                                                                                               | Result                                                                                             |
| --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `findOne`, `get`, `merge`, `combine`, `sum`, `average`, `min`, `max`                                                  | `null`                                                                                             |
| `find`, `updateManyReturning`, `deleteManyReturning` and the other `*ManyReturning`                                   | `[]`                                                                                               |
| `count`, `updateMany`, `deleteMany` and the other `*Many`                                                             | `0`                                                                                                |
| `exists`, `has`                                                                                                       | `false`                                                                                            |
| `save`, `upsert`                                                                                                      | Create the record.                                                                                 |
| `findOneOrThrow`, `getOrThrow`, `update`, `patch`, `delete`, `remove`, `increment`, `decrement`, `multiply`, `divide` | Throw a `VSRepoAdapterError` with the code `NOT_FOUND`. See [Error handling](./error-handling.md). |

With [soft-delete](./soft-delete.md) enabled, a removed record counts as not found by default; use `see` to change that. The exception is `save`, which looks only at the primary key and updates the record even if it is removed.

### Finding records and their total

`findAndCount(where?, options?)` fetches the records matching `where` **and** the total number of matching records in a single call — the usual building block of a paginated listing. It resolves to a [`PaginatedResult`](./utility-types.md): `{ result: Entity[]; count: number }`.

- `result` honors `order`, `pagination` and the repository's `defaultOrdering` (just like `find`).
- `count` ignores `order` and `pagination` on purpose: it's the total of records matching `where`, so you can compute the number of pages.
- Both queries use the same resolved `where` (including the soft-delete/`see` filter), the same `db` and the same `adapterOptions`, and run one after the other.

```typescript
const pageSize = 20;

const { result, count } = await userRepository.findAndCount(
    { active: true },
    { order: { createdAt: "desc" }, pagination: { limit: pageSize, offset: 40 } },
);

const totalPages = Math.ceil(count / pageSize);
```

The same operation is available as a [dynamic method](./dynamic-methods.md#available-prefixes) (`findAndCountBy`, `findAndCountWhere`) and, for queries assembled at runtime, as [`getResultAndCount()`](./query-builder.md#pagination-with-getresultandcount) on the query builder.

### Merging records with `merge`

`merge(where, obj, options?)` fetches the record matching `where` and combines it, **in memory**, with `obj`. Nothing is persisted — pass the result to `save` or `patch` to write it. `defaultOrdering` is applied unless `options.order` is set, which matters when more than one record matches.

`combine(id, obj, options?)` is the primary-key counterpart: it fetches the record by `id` instead of a `where` and otherwise behaves exactly like `merge`.

```typescript
const user = await userRepository.combine(1, { name: "Maria" });
```

Without any configuration, every field of `obj` overwrites the stored one: nested objects and arrays are **replaced**, not merged; `undefined` values are skipped; and `null` values are written. The fetched record is the one mutated and returned, and `obj` isn't modified, except for class instances in it: they are never copied, so one that comes first in a `to-many` list where its `pk` is repeated gets the values of the next ones.

To change this, pass a [`MergeConfig`](./utility-types.md). It can be set at three levels, each one **merged** over the previous (a property set in a more specific level wins, the ones it doesn't set are inherited):

1. Globally, with `VSRepository.setGlobalConfig({ mergeConfig })` — only `undefinedBehavior` and `nullBehavior`, since `fields` depends on the entity. Only repositories created **after** the call are affected.
2. In the repository's constructor config (`mergeConfig`, for every call of that repository).
3. In the method options (`options.mergeConfig`, for that call only).

The merge is deep, so `fields` entries of different levels are combined too: a field configured in the repository and another one configured in the call both apply. If the same field is configured in two levels, their properties are merged.

```typescript
VSRepository.setGlobalConfig({ mergeConfig: { nullBehavior: "ignore" } });

class UserRepository extends VSRepository<User, string> {
    constructor() {
        super({
            adapter,
            mergeConfig: { fields: { tags: { strategy: "concat" } } }, // nullBehavior: "ignore" is inherited
        });
    }
}

// `nullBehavior` is "ignore" (global), `tags` is concatenated (repository) and `undefinedBehavior` is "keep" (call)
await userRepository.merge({ id: "1" }, obj, { mergeConfig: { undefinedBehavior: "keep" } });
```

| Field               | Default    | Description                                                                                                                                                                          |
| ------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `undefinedBehavior` | `"ignore"` | `"ignore"` skips source fields whose value is `undefined`, keeping the stored value; `"keep"` writes the `undefined`.                                                                |
| `nullBehavior`      | `"keep"`   | `"keep"` writes source fields whose value is `null`; `"ignore"` skips them, keeping the stored value.                                                                                |
| `fields`            | none       | Per-field strategies, by field name. Fields that aren't listed are overwritten by the source value. `undefinedBehavior` and `nullBehavior` also apply to the nested entities merged. |

Each entry of `fields` picks a `strategy`. Only the strategies that fit the field's type are accepted:

| Strategy  | Field type        | Behavior                                                                                                                                                                                                                                                                                                                                                      | Extra options                                                                                                                  |
| --------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `to-one`  | Nested entity     | Merges the source object into the stored one instead of replacing it. With `pk`, it replaces the stored one when both have a `pk` value and they differ (compared with `===`), instead of mixing two records. When there is no stored one, or it is replaced, a class instance in the source is kept as is.                                                   | `pk` (recommended when the relation can point to another record); `fields` — strategies for the nested entity (default: none). |
| `to-many` | Array of entities | Matches the items of both lists by `pk`: matched items are merged, items only in the stored list are kept and items only in the source list are appended. Items without a `pk` value can't be matched: the stored ones are kept and the source ones are appended.                                                                                             | `pk` (**required**); `fields` — strategies for each item (default: none).                                                      |
| `concat`  | Array of scalars  | Concatenates the stored and the source lists. Repeated values can be dropped with `deduplicate`.                                                                                                                                                                                                                                                              | `whosFirst`: `"target"` (stored items first) or `"source"`. Default: `"target"`. `deduplicate`: `boolean`. Default: `false`.   |
| `custom`  | Any field         | Stores what `customFn(target, source)` returns. It's only called when the source value isn't `null` or `undefined` (those follow `nullBehavior`/`undefinedBehavior`), and `target` may be `undefined`. `source` is typed as a `DeepPartial` of the field. It's also the only strategy accepted by `CollectionLike` and `ReferenceLike` fields (ORM wrappers). | `customFn` (**required**).                                                                                                     |

```typescript
const user = await userRepository.merge(
    { id: 1 },
    { name: "Maria", tags: ["admin"], address: { city: "Recife" }, posts: [{ id: 2, title: "Edited" }] },
    {
        relations: { address: true, posts: true },
        mergeConfig: {
            nullBehavior: "ignore",
            fields: {
                tags: { strategy: "concat", whosFirst: "source" },
                address: { strategy: "to-one" },
                posts: { strategy: "to-many", pk: "id" },
            },
        },
    },
);

if (user) await userRepository.save(user);
```

If a to-one relation can be changed to another record, configure its `pk`. Without it, the received object is always merged into the stored one, so the fields of the previous record are mixed with the `pk` of the new one:

```typescript
// stored `author`: { id: 1, name: "Ana" }; incoming `author`: { id: 2 }
{ author: { strategy: "to-one" } }; // { id: 2, name: "Ana" }
{ author: { strategy: "to-one", pk: "id" } }; // { id: 2 }
```

By default, `concat` keeps every value, repeated ones included. With `deduplicate: true`, the concatenated list is stripped of repeated values: only the first occurrence of each value is kept, including repeats that were already inside the stored list or inside the source list. Because the first occurrence wins, `whosFirst` also decides where each kept value ends up.

```typescript
// stored `tags`: ["a", "b"]; incoming `tags`: ["a", "c"]
{ tags: { strategy: "concat" } }; // ["a", "b", "a", "c"]
{ tags: { strategy: "concat", deduplicate: true } }; // ["a", "b", "c"]
{ tags: { strategy: "concat", whosFirst: "source", deduplicate: true } }; // ["a", "c", "b"]
```

The record is fetched with the `select`/`relations` from the options, so load the relations you want to merge into: without them there is nothing to match against.

### Method options

Most methods accept an options object as their last argument, with a shape that depends on the method:

| Type                                      | Fields                                                                                                         | Used by                                                                                                                                                                                                          |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MethodOptions<Entity, OrmTypes>`         | `select`, `relations`, `relationsOptions`, `see`, `db`, `pagination`, `order`, `adapterOptions`                | `find`, `findAndCount`, `findOne`, `findOneOrThrow`, `get`, `getOrThrow` — the read methods, which also apply `defaultOrdering` unless `order` is passed.                                                        |
| `SimpleMethodOptions<Entity, OrmTypes>`   | `select`, `relations`, `relationsOptions`, `see`, `db`, `adapterOptions`                                       | Methods that return an `Entity` — `save`, `create`, `update`, `patch`, `upsert`, `delete`, `remove`, `increment`, ..., the `*Returning` methods and the soft-delete single-record methods.                       |
| `MergeOptions<Entity, OrmTypes>`          | `select`, `relations`, `relationsOptions`, `see`, `db`, `pagination`, `order`, `adapterOptions`, `mergeConfig` | `merge`, `combine` — the same fetch options as `MethodOptions`, plus `mergeConfig`.                                                                                                                              |
| `RestrictMethodOptions<Entity, OrmTypes>` | `see`, `relationsOptions`, `db`, `adapterOptions`                                                              | Methods that don't return a shaped `Entity` — `count`, `exists`, `has`, `createMany`, `updateMany`, `deleteMany`, `sum`, `average`, `min`, `max`, the `*Many` numeric methods and the soft-delete batch methods. |

`createMany` and `createManyReturning` also accept `ignoreConflicts`. `transaction`, `query` and `getDbClient` accept their own options or none at all (`transaction` and `query` also accept `adapterOptions`).

#### `adapterOptions`

Every options type above accepts `adapterOptions`: ORM-specific options that the core doesn't interpret and forwards untouched to the adapter method behind the call (for instance, a lock mode or a load strategy). What it accepts is defined by **the adapter you use**, which declares the type through the `adapterOptions` field of its `OrmTypes` and documents each field — check its README.

```typescript
await bookRepository.findOne({ id: 1 }, { adapterOptions: { lockMode: "optimistic", lockVersion: 3 } });
```

- The type comes from the third generic of the repository (`VSRepository<Entity, PKType, OrmTypes>`). Without it, `adapterOptions` is `any`.
- It is a single object shared by all methods: the adapter's documentation says which fields each method honors, and a field that doesn't apply to a method is ignored by it.

---

## Atomic and aggregate methods

Every `VSRepository` subclass gets methods for working with numeric fields, split into two groups:

**Atomic updates** — evaluated server-side against the row's _current_ value (`UPDATE ... SET field = field + value`), not a client-side read-modify-write. The record is selected by a `where`:

```typescript
await userRepository.increment("balance", 50, { id: "user-1" }); // balance = balance + 50
await userRepository.decrement("balance", 50, { id: "user-1" }); // balance = balance - 50
await userRepository.multiply("balance", 2, { id: "user-1" }); // balance = balance * 2
await userRepository.divide("balance", 4, { id: "user-1" }); // balance = balance / 4
```

All four return the updated `Entity` and accept `SimpleMethodOptions<Entity, OrmTypes>` (`select`, `relations`, `relationsOptions`, `see`, `db`, `adapterOptions`) as their last argument.

Each one has a `*Many` variant that applies the operation to **every** record matching `where` and returns how many records were affected, accepting `RestrictMethodOptions<Entity, OrmTypes>` (`see`, `relationsOptions`, `db`, `adapterOptions`):

```typescript
await productRepository.incrementMany("stock", 10, { category: "books" });
await productRepository.multiplyMany("price", 1.1, {}); // every active product
```

Each `*Many` variant also has a `*ManyReturning` counterpart (`incrementManyReturning`, `decrementManyReturning`, `multiplyManyReturning` and `divideManyReturning`) that returns the updated records (`Entity[]`) instead of how many were affected, accepting `SimpleMethodOptions<Entity, OrmTypes>` like the single-record methods:

```typescript
await productRepository.incrementManyReturning("stock", 10, { category: "books" });
await productRepository.multiplyManyReturning("price", 1.1, {}, { select: { id: true, price: true } });
```

**Aggregates** — computed across every record matching an (optional) `where`:

```typescript
await userRepository.sum("balance"); // total balance across every active record
await userRepository.sum("balance", { active: true }); // ...restricted by a where
await userRepository.average("balance");
await userRepository.min("balance");
await userRepository.max("balance");
```

All four return `number | null` — `null` when no record matches, mirroring SQL's `SUM()`/`AVG()`/`MIN()`/`MAX()`, which return `NULL` (not `0`) over an empty set. They accept `RestrictMethodOptions<Entity, OrmTypes>` (`see`, `relationsOptions`, `db` and `adapterOptions` only — no `select`/`relations`, since the result is a plain number, not a shaped `Entity`).

Both groups respect soft-delete/`see` the same way every other base method does — `sum("balance")` only totals non-deleted records by default, pass `{ see: "all" }` or `{ see: "removed" }` to change that.

### Which fields are eligible

`field` is constrained to `NumericKeys<Entity>` — keys whose (non-nullable) value type is a `number`, a `bigint`, or a `DecimalLike` object:

```typescript
type Product = { id: string; name: string; price: Decimal; stock: number | null };

await productRepository.increment("price", new Decimal(10.5), { id }); // ok — Decimal-like
await productRepository.increment("stock", 5, { id }); // ok — nullable numeric fields are included
await productRepository.increment("name", 1, { id }); // compile error — "name" isn't numeric
```

`value` is typed as `NonNullable<Entity[Field]>` — it must match the field's own type exactly. A `Decimal` field expects a `Decimal` instance, not a plain `number`/`string`:

```typescript
await productRepository.increment("price", new Decimal(10.5), { id }); // ok
await productRepository.increment("price", 10.5, { id }); // compile error — wrap it: new Decimal(10.5)
```

Note that several ORMs (Drizzle, MikroORM, TypeORM) represent `decimal`/`numeric` columns as plain `string` by default, to avoid floating-point precision loss — a `string` field does **not** satisfy `NumericKeys<Entity>` out of the box. Configure the column in a numeric mode (or a transformer) on those ORMs if you want the field to be usable with these methods.

[⬆️ Back to top](#top)
