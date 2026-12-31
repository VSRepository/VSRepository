<a id="top"></a>

# Base methods, configuration & soft-delete

🇺🇸 English | [🇧🇷 Português](./base-methods.pt-BR.md)

[← Back to the table of contents](./README.md)

## Constructor config

`VSRepoConfig<Entity, PKType>`, passed to `super(...)` inside your repository's constructor:

| Option                   | Type                            | Description                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------ | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `adapter`                | `VSRepoAdapter<Entity>`         | **Required.** The adapter instance that translates repository calls into calls against the underlying ORM/database.                                                                                                                                                                                                                                                                                                  |
| `pkName`                 | `KeysOfType<Entity, PKType>`    | Optional. Name of the field that represents the entity's primary key. When omitted, the repository falls back to the adapter's `getPkName()`. If the adapter does not implement it either, the constructor throws a `VSRepoError`.                                                                                                                                                                                   |
| `defaultOrdering`        | `Ordering<Entity>`              | Optional. Default ordering applied automatically to queries that accept `order`, unless overridden per call.                                                                                                                                                                                                                                                                                                         |
| `logLevel`               | `VSLogLevel`                    | Optional. Minimum severity printed by the internal logger. Defaults to `VSLogLevel.WARN`; use `VSLogLevel.NONE` to disable logging completely.                                                                                                                                                                                                                                                                       |
| `lazyDynamicMethods`     | `boolean`                       | Optional. Defaults to `false`. When `true`, postpones resolving `@DynamicMethod`/`@QueryMethod` methods — the repository itself must call `resolveDynamicMethods()` manually later. See [Lazily resolving dynamic methods](./dynamic-methods.md#lazily-resolving-dynamic-methods).                                                                                                                                   |
| `vsPlaceholders`         | `boolean`                       | Optional. Defaults to `true`. Raw SQL strings passed to `query()` and `@QueryMethod` use VSRepository's own placeholders (`?1`, `?2`, ...) instead of your adapter's native syntax. Pass `false` to write the native syntax instead. See [Agnostic placeholders with `vsPlaceholders`](./query-methods.md#agnostic-placeholders-with-vsplaceholders).                                                                |
| `validateDynamicMethods` | `boolean \| "warn"`             | Optional. Defaults to `true`. Validates the field names of dynamic methods against the entity (via the adapter's `getEntityFields()`) when they are resolved: `true` throws listing every problem, `"warn"` only logs them (but, like `true`, still throws if the adapter doesn't implement `getEntityFields()`) and `false` disables it. See [Validating field names](./dynamic-methods.md#validating-field-names). |
| `mergeConfig`            | `MergeConfig<Entity>`           | Optional. Default configuration used by `merge()`/`combine()`, merged over the global one; a call can override parts of it with `options.mergeConfig`. See [Merging records with `merge`](#merging-records-with-merge).                                                                                                                                                                                              |
| `relationsConfig`        | `VSRepoRelationsConfig<Entity>` | Optional. Default behavior of the relations of the entity when they are loaded or used as a filter, such as hiding soft-deleted related records. See [Soft-delete in loaded relations](#soft-delete-in-loaded-relations).                                                                                                                                                                                            |
| `registerEntity`         | `boolean`                       | Optional. Defaults to `true`. Whether this repository represents its entity in the context, so that other repositories can apply soft-delete to it when they load it as a relation. See [Registered entities](#registered-entities).                                                                                                                                                                                 |
| `contextName`            | `string`                        | Optional. Name of the context the repository belongs to. Defaults to the context of the adapter, or to the default context if it doesn't have one. See [Contexts](#contexts).                                                                                                                                                                                                                                        |

### Global configuration

`VSRepository.setGlobalConfig()` sets defaults shared by every repository. Per-repository config takes precedence, and only repositories created **after** the call are affected, so call it once at startup, before instantiating any repository:

```typescript
VSRepository.setGlobalConfig({
    logLevel: VSLogLevel.INFO,
    softDeleteField: "deletedAt",
    vsPlaceholders: true,
    validateDynamicMethods: true,
    lazyDynamicMethods: false,
    mergeConfig: { nullBehavior: "ignore" },
});
```

| Field                    | Description                                                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `softDeleteField`        | Soft-delete field used by `@EnableSoftDelete()` when it doesn't specify one itself.                                                                                                        |
| `logLevel`               | Default for the `logLevel` option.                                                                                                                                                         |
| `lazyDynamicMethods`     | Default for the `lazyDynamicMethods` option.                                                                                                                                               |
| `vsPlaceholders`         | Default for the `vsPlaceholders` option.                                                                                                                                                   |
| `validateDynamicMethods` | Default for the `validateDynamicMethods` option.                                                                                                                                           |
| `mergeConfig`            | Default `undefinedBehavior` and `nullBehavior` for `merge()`/`combine()`. Repository and call configs are merged over it, see [Merging records with `merge`](#merging-records-with-merge). |

#### Contexts

Each context has its own global configuration and its own [registered entities](#registered-entities), so an application with several databases can keep them apart. Pass the name of the context as the second argument of `setGlobalConfig()`, and set the `contextName` of its repositories:

```typescript
VSRepository.setGlobalConfig({ softDeleteField: "deletedAt" }); // default context
VSRepository.setGlobalConfig({ softDeleteField: "removed_at" }, "analytics"); // "analytics" context

class EventRepository extends VSRepository<Event, string> {
    constructor() {
        super({ adapter, contextName: "analytics" });
    }
}
```

Contexts don't inherit from each other: a repository of `"analytics"` ignores the global configuration of the default context. `contextName` can be omitted if the adapter already reports its context.

---

## Base methods

Available automatically on every `VSRepository` subclass. `where` is a [`VSRepoWhere`](./where.md) filter — the same one used by dynamic methods and the query builder. See [Filters](./where.md) for every operator.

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

**Deleting** (permanent — for soft-delete see [below](#soft-delete))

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

## Soft-delete

Soft-delete is a **first-class, built-in concept**, enabled per repository with the `@EnableSoftDelete` class decorator. Pass the (nullable date) field that marks a record as deleted:

```typescript
@EnableSoftDelete("deletedAt")
class UserRepository extends VSRepository<User, string> {
    constructor() {
        super({ adapter });
    }
}
```

If the field is the same across your repositories, set it once with `VSRepository.setGlobalConfig({ softDeleteField: "deletedAt" })` and use `@EnableSoftDelete()` with no argument. Enabling soft-delete without a field — in the decorator or globally — makes the constructor throw a `VSRepoError`.

> [!WARNING]
>
> If your ORM has a native soft-delete, choose a single one for each entity: the native one or the one of VSRepository. Mixing both can lead to unexpected behavior: a filter that the ORM adds by itself (such as the one of TypeORM's `@DeleteDateColumn`) would hide the removed records even with `see: "all"`, and break `restore`.

This unlocks eight extra methods:

| Method                                     | Effect                                                       |
| ------------------------------------------ | ------------------------------------------------------------ |
| `softDelete(where, options?)`              | Sets `deletedAt` to the current date on the matching record. |
| `softRemove(id, options?)`                 | Same as `softDelete`, by primary key.                        |
| `softDeleteMany(where, options?)`          | Same, in batch — returns how many records were affected.     |
| `softDeleteManyReturning(where, options?)` | Same as `softDeleteMany`, but returns the updated records.   |
| `restore(where, options?)`                 | Sets `deletedAt` back to `null` on the matching record.      |
| `recover(id, options?)`                    | Same as `restore`, by primary key.                           |
| `restoreMany(where, options?)`             | Same, in batch — returns how many records were affected.     |
| `restoreManyReturning(where, options?)`    | Same as `restoreMany`, but returns the updated records.      |

Calling any of them on a repository without `@EnableSoftDelete` throws a `VSRepoError`. `delete`, `remove` and the other delete methods stay **permanent**, even with soft-delete enabled.

Every method accepts a `see` option controlling visibility of soft-deleted rows — including the eight methods above:

```typescript
await userRepository.find({}, { see: "active" }); // default — only non-deleted records
await userRepository.find({}, { see: "removed" }); // only soft-deleted records
await userRepository.find({}, { see: "all" }); // everything, ignoring soft-delete
```

The default for `see` is `"active"` on every method, **except** the eight soft-delete methods, whose default is `"all"` — so by default they find the record whether or not it is already removed (for example, `restore` has to find a record that is already soft-deleted):

```typescript
await userRepository.recover(id); // same as { see: "all" } — finds the record even if removed
await userRepository.recover(id, { see: "removed" }); // only restores it if it is soft-deleted
await userRepository.softRemove(id, { see: "active" }); // only removes it if it is still active
```

This matters most in the `*ManyReturning` methods: by default, `softDeleteManyReturning` also returns the records that were already removed, with a new date. Pass `see` to get only the ones changed by the call.

### Soft-delete in loaded relations

The `see` of a call only applies to the records of the repository itself. By default, the relations loaded through `select`/`relations` bring **every** related record, including the soft-deleted ones. To change that, set the default of each relation with `relationsConfig`, in the constructor config:

```typescript
@EnableSoftDelete("deletedAt")
class PostRepository extends VSRepository<Post, string> {
    constructor() {
        super({ adapter });
    }
}

class UserRepository extends VSRepository<User, string> {
    constructor() {
        super({ adapter, relationsConfig: { posts: { see: "active" } } });
    }
}

await userRepository.find({}, { relations: { posts: true } }); // only the non-deleted posts of each user
```

A call can override it, or filter a relation that isn't configured, with the `see` of `relationsOptions`:

```typescript
await userRepository.find({}, { relations: { posts: true }, relationsOptions: { posts: { see: "all" } } });
```

| Field          | Default | Description                                                                                          |
| -------------- | ------- | ---------------------------------------------------------------------------------------------------- |
| `see`          | `"all"` | Which related records are loaded: `"active"`, `"removed"` or `"all"`.                                |
| `applyOnMerge` | `false` | Whether `see` also applies to the relations loaded by `merge()` and `combine()`. See the note below. |

- The precedence is: `see` of the call's `relationsOptions`, then `see` of `relationsConfig`, then `"all"`.
- Nested relations follow the `relationsConfig` of the repository of the entity that owns them: in `{ posts: { comments: true } }`, `comments` follows the `relationsConfig` of `PostRepository`.
- It works on base methods, [dynamic methods](./dynamic-methods.md) and the [query builder](./query-builder.md).
- Only to-many relations and to-one relations that can be `null`/`undefined` accept it.
- It is also the default visibility of the [relation filters](#soft-delete-in-relation-filters) of the `where`.

With `"active"` or `"removed"`, the repository of the related entity must be [registered](#registered-entities) in the same context and have `@EnableSoftDelete`. Otherwise, the call that loads the relation throws a `VSRepoError` of type `VSRepoErrorType.RELATIONS`.

> [!WARNING]
>
> `merge()` and `combine()` ignore the `see` of `relationsConfig` by default, because their result is meant to be saved: the related records hidden by `see` would be missing from it, and an adapter that replaces the whole list on write could disconnect or delete them. Only set `applyOnMerge: true` if that isn't a problem for the relation. A `see` passed in the `relationsOptions` of the call always applies.

> [!WARNING]
>
> Be careful when saving a record that was loaded with hidden relations. A hidden to-one relation comes as `null` and a hidden item is missing from its list, and `save()` can't tell that apart from a relation you removed on purpose. Depending on the adapter and its configuration, the hidden records can be disconnected or **permanently deleted**. The same goes for relations filtered with `where`.

If you aren't changing the relation, leave it out of what you save, for example with `patch(id, { name: "Maria" })`. If you are, see the next section.

#### Saving records with hidden relations

`see` only affects what is read: on write, the adapter receives exactly the relation you pass. There are three ways to change a relation without losing its hidden records. The examples use `relationsConfig: { posts: { see: "active" } }`.

**1. Merge the changes before saving.** Use it when the data comes from outside, such as a request from a client that only saw the active records. Since `applyOnMerge` is `false` by default, `merge()` and `combine()` load every related record, and the `to-many` strategy keeps the ones missing from the received list:

```typescript
const merged = await userRepository.combine(
    id,
    { name: "Maria", posts: [{ id: postId, title: "New title" }] },
    {
        relations: { posts: true }, // without it, the stored posts aren't loaded
        mergeConfig: { fields: { posts: { strategy: "to-many", pk: "id" } } },
    },
);

if (merged) await userRepository.save(merged);
```

- Without a strategy for the field, the received list **replaces** the loaded one, and the hidden records are lost again. See [Merging records with `merge`](#merging-records-with-merge).
- `to-many` only updates and adds: an item missing from the received list isn't removed. To remove one, use one of the other two ways.
- A hidden to-one relation arrives as `null`, which overwrites the stored one. Leave the field out, or pass `nullBehavior: "ignore"`, which ignores every `null` of the received data.

**2. Load every related record before changing the list.** Use it when the code itself edits the list:

```typescript
const user = await userRepository.getOrThrow(id, {
    relations: { posts: true },
    relationsOptions: { posts: { see: "all" } },
});

user.posts = user.posts.map(post => {...});
await userRepository.save(user);
```

**3. Change the relation in its own repository.** It is the simplest and safest way when you only need to add, edit or remove related records, since the list of the parent isn't written:

```typescript
await postRepository.create({ title: "New post", authorId: id });
await postRepository.patch(postId, { title: "New title" });
await postRepository.softRemove(postId);
```

To change the parent too, run both writes in the same [transaction](./transactions.md).

#### Registered entities

When a repository is instantiated, it registers its entity in its [context](#contexts). This is how the other repositories find the soft-delete field and the `relationsConfig` of the entities they load as relations, so the repository of the related entity must be instantiated before the query runs (the order between the repositories doesn't matter).

An entity can only be registered by one repository class per context: a second one, with a different class name, makes the constructor throw a `VSRepoError`. If you have more than one repository for the same entity, set `registerEntity: false` in the others:

```typescript
class UserReportRepository extends VSRepository<User, string> {
    constructor() {
        super({ adapter, registerEntity: false }); // UserRepository is the one that represents User
    }
}
```

---

### Soft-delete in relation filters

The `see` of a relation also applies when it is used as a filter, through `_some`, `_every`, `_none`, `_with` and `_without`. With `relationsConfig: { posts: { see: "active" } }`:

```typescript
await userRepository.find({ posts: { _some: { published: true } } }); // at least one non-deleted post is published
await userRepository.find({ posts: { _every: { published: true } } }); // every non-deleted post is published
await userRepository.find({ posts: { _none: {} } }); // no post, or only soft-deleted ones
```

To give the filters a visibility of their own, use `whereSee`, in `relationsConfig` or in the `relationsOptions` of a call:

```typescript
super({ adapter, relationsConfig: { posts: { see: "active", whereSee: "all" } } });

await userRepository.find(
    { posts: { _some: { published: true } } },
    { relationsOptions: { posts: { whereSee: "all" } } },
);
```

- The precedence is: `whereSee` of the call, `see` of the call, `whereSee` of `relationsConfig`, `see` of `relationsConfig`, then `"all"`.
- It applies to every operation that receives a `where`: reads, writes, aggregations, `softDelete`/`restore`, dynamic methods and the query builder. Raw SQL isn't affected.
- The relation doesn't have to be loaded.
- Required to-one relations accept `whereSee`, but not `see`: `relationsConfig: { author: { whereSee: "active" } }`.
- It is added to the filter, even if the filter already uses the soft-delete field: with `"active"`, `{ posts: { _some: { deletedAt: { not: null } } } }` matches nothing. Use `whereSee: "all"` in that call.
- Nested filters follow the `relationsConfig` of the repository of the entity that owns each relation.
- It has the same requirements, and throws the same error, as the `see` of a loaded relation.
- `merge()` applies it regardless of `applyOnMerge`, since it only affects which record is found.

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
