<a id="top"></a>

🇺🇸 English | [🇧🇷 Português](./writing-an-adapter.pt-BR.md)

[← Back to the table of contents](./README.md)

# Writing your own adapter

Because the core is ORM-agnostic and ships without a bundled adapter, adding support for an ORM/database — whether that's a stopgap for your own project or a candidate for a future `@vsrepo/*-adapter` package — means implementing the `VSRepoAdapter<T>` abstract class.

## What you're implementing

Before the contract itself, it's worth being clear about **what an adapter actually does**: its scope is well defined, but that doesn't mean the work is small — depending on the ORM, writing a complete adapter can take a lot of work.

`VSRepository` owns all of the abstraction. Given a call like `userRepository.get("user-1", { relations: { address: true } })`, the repository:

- resolves the primary key into a `VSRepoWhere<T>` (`{ id: "user-1" }`),
- merges in the soft-delete filter implied by `@EnableSoftDelete`/`see`,
- logs the operation at `DEBUG`,
- and then calls one method on your adapter, with the resolved `where` and options.

Everything above is ORM-agnostic and shared by every adapter. What remains for you is the last step — and that is where most of the effort lives: turning a `VSRepoWhere<T>` plus an `AdapterMethodOptions<T>` into a real read or write against your database, and turning the result back into a `T`. Your adapter is the **only** code in the stack that knows your ORM exists.

The types you'll meet throughout the contract are all documented in [Utility types](./utility-types.md):

| Type                      | Role in the contract                                                                                                                           |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `VSRepoWhere<T>`          | The already-resolved filter. It must be converted to the ORM equivalent for your adapter.                                                      |
| `AdapterMethodOptions<T>` | The per-call options: `select`, `relations`, `relationsOptions`, `order`, `pagination`, `adapterOptions` and the client or transaction (`db`). |
| `DeepPartial<T>`          | A partial entity for writes — a nested `DeepPartial` of a relation is a nested partial, not a full object.                                     |
| `NumericKeys<T>`          | Constrains the atomic/aggregate `field` argument to numeric (or `DecimalLike`) columns.                                                        |

## The `VSRepoAdapter` contract

The contract is the abstract class `VSRepoAdapter<T>`. This is an overview — the exact signatures and JSDoc for every method live in [`src/VSRepoAdapter.ts`](https://github.com/VSRepository/VSRepository/blob/main/src/VSRepoAdapter.ts), which is the source of truth for the contract:

| Group                     | Methods                                                                                                 | Role                                                                                                                                                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Infrastructure            | `runInTransaction`, `getDbClient`, `query`, `getPlaceholder`, `getEntityReference`                      | The ORM's native transaction, access to the ORM client, raw SQL execution (used by `query()`/`@QueryMethod`), the placeholder syntax and the value that identifies the entity.                                       |
| Reads                     | `findOne`, `findOneOrThrow`, `findMany`, `count`, `exists`                                              | Receive an already-resolved `VSRepoWhere<T>` and `AdapterMethodOptions<T>`. The `find*` methods also receive `order` and `pagination`.                                                                               |
| Writes                    | `save`, `saveMany`, `create`, `createMany`, `createManyReturning`, `upsert`                             | Creation and upsert. `createMany`/`createManyReturning` accept `ignoreConflicts`.                                                                                                                                    |
| Updates and deletes       | `update`, `updateMany`, `updateManyReturning`, `delete`, `deleteMany`, `deleteManyReturning`            | Variants that return the entity, a list, or just the number of affected records.                                                                                                                                     |
| Atomic                    | `incrementOne`/`decrementOne`/`multiplyOne`/`divideOne` and their `*Many` and `*ManyReturning` variants | Arithmetic update evaluated server-side against the row's current value, restricted to `NumericKeys<T>`. `*One` returns the entity, `*Many` the number of affected records and `*ManyReturning` the updated records. |
| Aggregations              | `sum`, `average`, `min`, `max`                                                                          | Return `number \| null` — `null` when no record matches the filter.                                                                                                                                                  |
| Optional (not `abstract`) | `getPkName?()`                                                                                          | Declares the entity's primary-key field so `pkName` can be omitted from the repository config.                                                                                                                       |
| Optional (not `abstract`) | `getEntityFields?()`                                                                                    | Returns the entity's scalar fields and relations, so the field names of dynamic methods can be validated (`validateDynamicMethods`) and soft-delete can be applied to loaded relations.                              |
| Optional (not `abstract`) | `getContextName?()`                                                                                     | Returns the context the adapter was configured with, used by the repositories that don't set a `contextName`.                                                                                                        |
| Optional static           | `setGlobalConfig?(config, contextName?)`                                                                | Configures adapter-specific defaults shared by adapter instances. See below.                                                                                                                                         |
| Optional static           | `resetContext?(contextName?)`                                                                           | Discards the static state the adapter class keeps for a context. See below.                                                                                                                                          |
| Optional static           | `execInTransaction?(db, fn, options?)`                                                                  | Opens a transaction directly from a database client when the underlying ORM supports it. See below.                                                                                                                  |
| Optional static           | `detachDbClient?(db)`                                                                                   | Returns a client outside of any active transaction, for ORMs with an implicit transaction context. See below.                                                                                                        |

`AdapterMethodOptions.relationsOptions` tells the adapter how to load the relations requested through `select`/`relations`: an object keyed by relation field, where each relation may carry `where` (on to-many relations and on to-one relations that can be `null`/`undefined`), `order` and `pagination` (only on to-many relations) and a nested `relationsOptions` for its own relations. Translate it to your ORM's nested read arguments (for instance, Prisma's `include: { posts: { where, orderBy, skip, take } }`) in both the `select` and the `relations` paths. The `see` of a relation never reaches the adapter: the core resolves it into the `where` of that relation, so there is nothing to do about soft-delete here. If your ORM doesn't support it, throw a `VSRepoAdapterError` with `AdapterErrorCode.NOT_SUPPORTED`, and document it. See [Filtering, ordering and paginating relations with `relationsOptions`](./select-and-relations.md#filtering-ordering-and-paginating-relations-with-relationsoptions).

### Supporting `adapterOptions`

Callers can pass an `adapterOptions` object in the options of any method (and in `query()`, `transaction()` and the query builders). The core never interprets it: it reaches your method as `options.adapterOptions`, in `AdapterMethodOptions`, `AdapterQueryOptions` and `VSRepoTransactionOptions`, typed as `any` on the contract. Use it for what is specific to your ORM and has no generic equivalent (lock modes, load strategies, query hints...). To support it:

1. Declare the type in the adapter's `OrmTypes`, so callers get it type-checked through `VSRepository<Entity, PKType, OrmTypes>`.
2. Read `options.adapterOptions` in the methods that make use of it, and ignore the fields that don't apply to a given method.
3. Document every field in your README/JSDoc, saying which methods honor it.

```typescript
export type MyOrmTypes = {
    dbClient: MyClient;
    dbTransaction: MyTransaction;
    adapterOptions?: { lockMode?: "optimistic" | "pessimistic"; lockVersion?: number };
};
```

The optional `getPkName()` lets the adapter declare the entity's primary-key field to the repository. When instantiating a `VSRepository`, you can omit `pkName` from the constructor config and it will be read from `adapter.getPkName()`. If you omit it and the adapter doesn't implement `getPkName()`, the constructor throws a `VSRepoError`.

The optional `getEntityFields()` returns the structure of the entity at runtime, which the core doesn't know (it only knows the entity's types). `VSRepository` calls it once, in its constructor, to check that the fields in the names of the dynamic methods exist (see [Validating field names](./dynamic-methods.md#validating-field-names)) and to find the entity of each relation (see [`getEntityReference()`](#identifying-the-entity-with-getentityreference)). Because `validateDynamicMethods` is enabled by default, an adapter that doesn't implement it makes the repositories that have dynamic methods throw a `VSRepoError` that explains how to fix it. It returns a `VSRepoEntityFields`:

```typescript
type VSRepoRelationField = {
    entityReference?: unknown; // the related entity, as its own adapter returns from getEntityReference()
    kind?: "to-one" | "to-many";
    scalarFields?: () => readonly string[]; // lazy: avoids infinite recursion on circular relations
};

type VSRepoEntityFields = {
    scalarFields: readonly string[]; // every non-relation field that can be filtered or ordered by
    relations?: Readonly<Record<string, VSRepoRelationField>>;
};
```

Only `scalarFields` is required. A validation never reports something it can't prove, so anything the adapter doesn't know can be left out: without `relations` ("unknown", which is different from `{}`) the relation checks are skipped, without `kind` the cardinality check (`Some`/`Every`/`None` need to-many, `With`/`Without` need to-one) is skipped, and without `scalarFields` the field after the modifier (`findByAddressWithCity`) isn't checked. Without `entityReference`, `see` can't be applied to the relation. Embedded objects are described as `"to-one"` relations.

### Identifying the entity with `getEntityReference()`

`getEntityReference()` is **required**: it returns a value that identifies the entity of the adapter, such as its class or the model name. The repository registers itself under that value, and the `entityReference` of each relation reported by `getEntityFields()` is looked up in that registry to find the repository of the related entity, which knows its soft-delete field (see [Soft-delete in loaded relations](./soft-delete.md#soft-delete-in-loaded-relations)).

The values are compared by identity (as a `Map` key), so both must be the same for the same entity, whatever the adapter instance: return a string or the class itself, never an object created on each call.

```typescript
class MyOrmAdapter<T> extends VSRepoAdapter<T> {
    getEntityReference() {
        return this.config.model; // "user"
    }

    getEntityFields() {
        return {
            scalarFields: ["id", "name"],
            relations: { posts: { kind: "to-many" as const, entityReference: "post" } },
        };
    }
}
```

An adapter that doesn't implement it makes the constructor of its repositories throw a `VSRepoError`, unless they set `registerEntity: false`.

### Global configuration and contexts

The optional static `setGlobalConfig(config, contextName?)` hook is for defaults owned by the adapter implementation, such as a database client, schema or logging configuration. The core does not call this method automatically and does not interpret `config`; the adapter defines its shape and behavior. Call it on the adapter class before creating adapter instances:

```typescript
MyOrmAdapter.setGlobalConfig({ client, schema: "app" });
```

This hook is separate from `VSRepository.setGlobalConfig()`, which configures repository behavior such as logging, soft-delete and merge defaults.

The optional static `resetContext(contextName?)` hook discards everything the adapter class keeps for a context, including its global configuration. You only need it if the class keeps more than the configuration, such as a registry or a cache per context.

Instances that already exist must keep working, with the state they were created with. The core does not call this method automatically, not even in `VSRepository.resetContext()`. `@vsrepo/nestjs` calls it once per application, before `setGlobalConfig()`, so an application doesn't inherit what a previous one in the same process left.

`contextName` is the context the configuration applies to; without it, it applies to the default one. An adapter that supports contexts should also implement the optional `getContextName()`, which returns the context the instance was configured with: `VSRepository` uses it when its own config doesn't have a `contextName` (see [Contexts](./configuration.md#contexts)).

It must also accept the context as a `contextName` field in the config of its [constructor](#the-adapters-constructor), with exactly that name: `forFeature()` of `@vsrepo/nestjs` creates the adapters with `new Adapter(dbClient, { ...config, contextName })`. The constructor uses it to pick the global configuration of the context, and `getContextName()` returns it. `contextName` is `undefined` in the default context.

### The adapter's constructor

The constructor of an adapter takes **two parameters**, in this order:

1. **The ORM client**: the object the adapter talks to the database through — for example, the `PrismaClient` in the Prisma 7 adapter, or the `EntityManager` in the MikroORM adapter.
2. **The adapter's configuration**: which model/entity this adapter instance handles, plus any adapter-specific option (log level, a primary-key name, ...). Its shape is defined by the adapter.

Both official adapters follow it, and `VSRepository` receives the instance through the `adapter` option:

```typescript
// Prisma 7: the PrismaClient, then the config
new Prisma7Adapter(prisma, { modelName: "user", pkName: "id" });

// MikroORM: the EntityManager, then the config
new MikroOrmAdapter(orm.em, { entity: User });
```

Keeping the client apart from the configuration lets one client be shared by many adapters, one per model/entity, each with its own config. Override the type-only `configType` property with the type of the **second** parameter — the configuration, **not** the client:

```typescript
type MyOrmAdapterConfig = { model: string; schema?: string };

class MyOrmAdapter<T> extends VSRepoAdapter<T> {
    declare configType?: MyOrmAdapterConfig;

    constructor(
        private readonly client: MyOrmClient, // 1st parameter: the ORM client
        config: MyOrmAdapterConfig, // 2nd parameter: the adapter's configuration
    ) {
        super();
        // validate the client and the config here
    }
}

new MyOrmAdapter<User>(client, { model: "user" });
```

The optional static `execInTransaction(db, fn, options)` hook is for ORMs that can open a
transaction directly from an existing database client. Expose it when the ORM supports that
operation; otherwise, the adapter does not need to implement it. If `db` is already a
transaction, the hook must open a **nested** transaction (a save point) inside it instead, rolling
back only the save point if `fn` throws. Its `options` are the `VSRepoTransactionOptions` without
`db`, since `db` is already the first argument.

The optional static `detachDbClient(db)` hook returns a database client that works outside of any
active transaction, derived from `db` (the root client or a transaction client). It is meant for ORMs
with an implicit transaction context, like MikroORM, where the root client keeps resolving to the
active transaction while one is open (`em.getContext()` returns the transaction of the async context).
`@vsrepo/nestjs` uses it to open an independent transaction (the `REQUIRES_NEW` propagation) and to run
code outside of the active one (`NOT_SUPPORTED`). Adapters of ORMs without such a context, like Prisma,
don't need it: `@vsrepo/nestjs` uses the root client itself when it's missing. The returned client must
not take part in any transaction, must use a connection of its own when it runs a query, and must not
see uncommitted changes of the active transaction. `execInTransaction()` receiving it must open a new,
independent transaction.

`runInTransaction(fn, options)` receives the `VSRepoTransactionOptions` untouched, including `options.db`: when it is set, open the transaction on that client instead of the adapter's own, and when it is an existing transaction, create a nested transaction (a save point) inside it, rolling back only the save point if `fn` throws. The core never fills `db` in, so it is `undefined` when the caller didn't pass it.

`getPlaceholder(index)` is **required**: it declares the placeholder syntax your database/driver expects for the Nth (0-based) bound parameter in a raw query — e.g. PostgreSQL returns `` `$${index + 1}` `` (`$1`, `$2`, ...), while SQLite/MySQL ignore `index` and always return `"?"`. It's what makes the parameterized query features work: `VSql` fragments, VSRepository's own `?1`, `?2`, ... placeholders (`vsPlaceholders`, on by default) and the raw query builder all compile through it. The core exports ready-made implementations — `getPostgresPlaceholder`, `getSqlitePlaceholder`, `getMySqlPlaceholder`, `getSqlServerPlaceholder`, `getCockroachPlaceholder` and `getVsPlaceholder`. See [Query methods](./query-methods.md#parameterized-fragments-with-vsql).

`VSRepository` never talks to the ORM directly — it only calls these methods with an already-resolved `VSRepoWhere<T>` and `AdapterMethodOptions<T>`. Once an adapter implements this contract, every base method, dynamic method, and query method works against it automatically — but getting to a correct, complete implementation takes careful translation of each method's behavior to the ORM.

Two rules cover the method bodies:

- **Don't rebuild the filter — but do translate it.** The `where` is already resolved and already carries the soft-delete filter. Translating its _shape_ into your ORM's vocabulary is your job, and is the subject of the next section.
- **Wrap every ORM error — never let it escape raw.** Anything the ORM/driver throws must be caught and rethrown as a `VSRepoAdapterError`, with the raw error kept in `originalError` and the failure classified by an `AdapterErrorCode` (see [`VSRepoAdapterError` and `AdapterErrorCode`](./error-handling.md#vsrepoadaptererror-and-adaptererrorcode)). Swallowing it, or letting the ORM's own error class reach the caller, breaks the guarantee that callers never depend on a single ORM's error shape:

    ```typescript
    import { VSRepoAdapterError, AdapterErrorCode } from "vsrepo";

    try {
        return await this.orm.user.create({ data: obj });
    } catch (err) {
        throw new VSRepoAdapterError(
            "adapter create failed",
            mapOrmError(err), // the ORM's own error → a stable AdapterErrorCode
            err, // the original error, preserved in `originalError`
        );
    }
    ```

For full, working implementations, see the external [`VSRepoPrisma7Adapter`](https://github.com/VSRepository/VSRepoPrisma7Adapter) and [`VSRepoMikroOrmAdapter`](https://github.com/VSRepository/VSRepoMikroOrmAdapter) repos.

## Relation persistence depends on the adapter

The core doesn't know how to persist relations: a `save`/`create`/`update`/`upsert` with a relation field in the payload (for example, `{ name: "Ana", address: { city: "Recife" } }`) reaches the adapter exactly like that, and it's up to the adapter to decide how to turn it into ORM writes — nested `create`/`connectOrCreate`/`disconnect` in Prisma, writes through the Unit of Work in MikroORM (`em.create`/`em.assign` followed by `flush`, with cascading following the entity mapping), and so on.

It is of great importance that your adapter implements something similar: without it, whoever uses the adapter has to persist every relation by hand, item by item, and loses much of what `VSRepository` gives them. It is **not mandatory** — an adapter that forwards the payload to the ORM without handling relations still fulfills the contract — but if you choose not to implement it, state that clearly in the adapter's documentation.

## Translating the generic arguments into your ORM

`VSRepoWhere<T>`, for example, is a **generic, ORM-agnostic filter** — it is not the query syntax of any particular ORM. The repository resolves it for you; turning it into something your ORM understands is adapter's job.

Take `{ name: { equals: "Ana", contains: "an", ignoreCase: true }, age: { between: [18, 65] } }`:

```typescript
// Prisma 7 — `equals` survives, `between` expands, `ignoreCase` becomes a mode
{ name: { equals: "Ana", contains: "an", mode: "insensitive" }, age: { gte: 18, lte: 65 } }

// MikroORM — operators get a `$` prefix, `between` expands, and `ignoreCase` turns the filters of `name` into extra
// conditions, `lower(name) = lower('Ana')` and `lower(name) like lower('%an%')`, because there is no native equivalent
{ age: { $gte: 18, $lte: 65 } }
```

Same input, two different outputs, and neither is a pass-through: `between: [min, max]` has to become `gte: min, lte: max` (`$gte`/`$lte` in MikroORM) in both, `equals` only keeps its name in Prisma, and `ignoreCase` is a built-in `mode` in Prisma but has to be emulated with `lower()` in MikroORM. Operators that already match your ORM's keys (`gt`, `gte`, `lt`, `lte`, `in`, `notIn`) _can_ be forwarded untouched — the ones that don't, must be rewritten.

`ignoreCase` applies to every text operator of the field, not only to `contains` and `like`: `equals`, `not` (including the operators inside it), `in`, `notIn`, `gt`, `gte`, `lt` and `lte`. A `findByNameIgnoreCase` dynamic method, for example, reaches the adapter as `{ name: { equals: "ana", ignoreCase: true } }`.

The logical operators (`AND`/`OR`/`NOT`) and the relation operators (`_some`/`_every`/`_none`/`_with`/`_without`) can be nested in each other at any depth, as in `{ posts: { _every: { OR: [{ published: true }, { author: { _with: { name: "Ana" } } }] } } }`. The filter of a relation operator is a whole `VSRepoWhere`, so translate it with the same recursive function you use for the top level.

### Empty filters, `null` and native soft-delete

Every adapter must give the same result for the cases below, which the ORMs don't always agree on:

| Filter                          | Result                                                                                                         |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `{}`, or a field `undefined`    | No restriction.                                                                                                |
| `AND: []`, `NOT: []`, `NOT: {}` | No restriction.                                                                                                |
| `OR: []`, `in: []`              | Matches nothing.                                                                                               |
| `OR: [{}, { age: 10 }]`         | The empty items are ignored: it is the same as `OR: [{ age: 10 }]`. With only empty items, it matches nothing. |
| `_some: {}`, `_with: {}`        | There is at least one related record.                                                                          |
| `_none: {}`, `_without: {}`     | There is no related record.                                                                                    |
| `_every: {}`                    | No restriction.                                                                                                |
| `_without: { ... }`             | Also matches the records without the relation.                                                                 |

A relation operator with `{}` has a meaning of its own, so it never counts as an empty item: `OR: [{ posts: { _every: {} } }]` matches every record. An `OR: []` matches nothing at any level, also next to other filters, and `not` negates all of its operators together (`not: { gt: 1, lt: 5 }` is `NOT (> 1 AND < 5)`).

Comparisons follow SQL with `null`: neither `{ age: { not: 10 } }` nor `{ NOT: { age: 10 } }` matches a record whose `age` is `null`. For the same reason, `_every` doesn't count a related record with `null` in the field as a failure: `{ posts: { _every: { likes: { gte: 5 } } } }` matches a user that has a post with `likes: null`. To require a value, the user writes `{ likes: { gte: 5, not: null } }`.

The same goes for the field of a to-one related record: `{ author: { _without: { name: "Bob" } } }` and `{ NOT: { author: { _with: { name: "Bob" } } } }` don't match a post whose author has `name: null`. Reads and writes must give the same result, otherwise a `deleteMany` would delete records that `findMany` doesn't show. Be careful with `NOT EXISTS (... name = 'Bob')`, which matches that post: put the negation inside the relation (the author doesn't exist, or exists and `NOT name = 'Bob'`).

**Choose a single soft-delete for each entity**: the native one of your ORM, if it has one, or the one of VSRepository (`@EnableSoftDelete`). Mixing both can lead to unexpected behavior: a filter that the ORM adds by itself (such as the one of TypeORM's `@DeleteDateColumn`) would hide the removed records even with `see: "all"`, and break `restore`. This goes for the loaded relations and the relation filters too.

### Options your ORM doesn't support

When an option can't be honored, throw a `VSRepoAdapterError` with `AdapterErrorCode.NOT_SUPPORTED` before writing anything, instead of ignoring it: the caller would think it was applied. Examples are `ignoreConflicts` in a database without it, an `isolationLevel` that the database doesn't have, or `timeoutMs` when the ORM can't abort the transaction safely. The exception is the `isolationLevel` of a nested transaction, which can be ignored, since a save point always uses the level of the outer one. Document every limitation.

## Logging from your adapter

`vsrepo` exports the same `VSLogger` class the core uses internally, so your adapter can log in the same format/style (timestamps, colored level labels) instead of rolling its own:

```typescript
import { VSLogger, VSLogLevel, VSRepoAdapterError, AdapterErrorCode } from "vsrepo";

export class MyOrmAdapter<T> extends VSRepoAdapter<T> {
    private readonly logger = new VSLogger(VSLogLevel.WARN, "MyOrmAdapterLogger");

    async findOne(where: VSRepoWhere<T>, options?: AdapterMethodOptions<T>) {
        try {
            // ... talk to the ORM ...
            return result;
        } catch (err) {
            this.logger.logError("adapter findOne failed", err);
            throw new VSRepoAdapterError("adapter findOne failed", AdapterErrorCode.UNKNOWN, err);
        }
    }
}
```

The logger only observes the failure; the `VSRepoAdapterError` is what the caller actually receives, which is the wrapping the rule above requires.

| Method                                 | Description                                                                                |
| -------------------------------------- | ------------------------------------------------------------------------------------------ |
| `new VSLogger(logLevel, name)`         | Creates a logger; `name` prefixes every line.                                              |
| `logDebug/logInfo/logWarn(text, obj?)` | Logs at the given level if `logLevel` allows it; `obj` is appended as pretty-printed JSON. |
| `logError(text, err?)`                 | Logs at `ERROR`; if `err` is an `Error`, only `name`/`message`/`stack`/`cause` are logged. |
| `getLogLevel()`                        | Returns the logger's configured `VSLogLevel`.                                              |

This is purely a convenience for adapter authors — nothing in the core requires your adapter to use it.

## Publishing an adapter

An adapter doesn't live in this repository, and it doesn't have to be official to be useful. There are two paths, and they're genuinely different: **publishing your own** is entirely under your control, while **becoming an official `@vsrepo/*-adapter`** is a gated process with a validation bar.

### Publishing your own adapter

Publishing your own adapter is entirely under your control: pick the name and the scope, host it wherever you want, and release it on your own schedule.

That path never closes. If the adapter later proves itself, you can ask for it to be reviewed and promoted to an official `@vsrepo/*-adapter` — which is exactly what the next subsection covers.

### Becoming an official adapter

An official adapter is published under the `@vsrepo` scope on npm, which the project controls. Publishing to that scope goes through npm's staged publishing, so your repository needs a workflow that can publish it:

- a `npm-publish` environment, which is where access is granted and reviewed;
- `npm stage publish --tag <dist-tag>`, which stages the release instead of publishing straight to `latest`; the workflow derives the dist-tag from the git tag (`v1.2.0` → `latest`, `v1.2.0-beta.1` → `beta`).

That's the same pipeline the core itself uses — see [`.github/workflows/publish.yml`](https://github.com/VSRepository/VSRepository/blob/main/.github/workflows/publish.yml). Access is granted once the checklist below passes.

| Requirement       | What it means                                                                                                                                                                                                          |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full contract     | Every abstract method of `VSRepoAdapter`, including the atomic operations (`incrementOne`, `decrementOne`, `multiplyOne`, `divideOne` and their `*Many` variants) and the aggregates (`sum`, `average`, `min`, `max`). |
| Contract tests    | A fake client plus a suite asserting _which_ adapter methods the repository calls and _with which arguments_.                                                                                                          |
| Integration tests | **Tests against a real database**, exercising the SQL your adapter actually generates.                                                                                                                                 |
| Peer dependencies | The ORM and the core `vsrepo` declared as `peerDependencies`.                                                                                                                                                          |
| Independent repo  | Its own repository, versioned and released independently of the core.                                                                                                                                                  |
| Maturity dist-tag | `latest` once the adapter is production-ready; `alpha`/`beta` while it isn't. Never publish a work-in-progress as `latest`.                                                                                            |
| Registration      | A PR adding a row to the official table in [Adapter status](./adapters.md#adapter-status).                                                                                                                             |

To request it, open an issue with the link to your repository and a short note on which ORM versions you support.

If you want to contribute a new official adapter **directly** — rather than maintaining your own adapter and asking for it to be promoted later — get in touch at [joaodev.azevedo@outlook.com](mailto:joaodev.azevedo@outlook.com).

[⬆️ Back to top](#top)
