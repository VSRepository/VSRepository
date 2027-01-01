# Documentation

🇺🇸 English | [🇧🇷 Português](./README.pt-BR.md)

[← Back to the main README](../README.md)

Detailed guides for each VSRepository feature. New to the library? Start with [Getting started](./getting-started.md). For an overview and the adapter status, see the [main README](../README.md); for a complete application, see [VSRepoExample](https://github.com/VSRepository/VSRepoExample).

## Start here

| Guide                                   | Covers                                                                                   |
| --------------------------------------- | ---------------------------------------------------------------------------------------- |
| [Getting started](./getting-started.md) | From an empty folder to a working repository, step by step, with Prisma 7 or MikroORM 7. |
| [Adapter status](./adapters.md)         | Which ORM adapters exist today and what "ORM-agnostic by design" means in practice.      |

## Everyday use

| Guide                                                 | Covers                                                                                                                                               |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Base methods](./base-methods.md)                     | The automatic CRUD methods, `merge`, the method options and the atomic/aggregate methods (`increment`, `sum`, ...).                                  |
| [Filters (`where`)](./where.md)                       | Every filter operator, `AND`/`OR`/`NOT`, relation filters, and how `null` and empty filters behave.                                                  |
| [`select` and `relations`](./select-and-relations.md) | Ad-hoc field selection and eager relation loading on any call, and `InferMethodReturn` to narrow the return type accordingly.                        |
| [Dynamic methods](./dynamic-methods.md)               | `findByEmail`-style methods parsed from a `declare`d method name: prefixes, field filters, logical operators, relation filters, ordering/pagination. |
| [Soft-delete](./soft-delete.md)                       | Native soft-delete (`@EnableSoftDelete`), the `see` option, and soft-delete in loaded relations and relation filters.                                |
| [Transactions](./transactions.md)                     | Running several repositories against the same native ORM transaction.                                                                                |
| [Error handling](./error-handling.md)                 | `VSRepoError`, `VSRepoErrorType`, and `VSRepoAdapterError`/`AdapterErrorCode`.                                                                       |

## Advanced queries and SQL

| Guide                                         | Covers                                                                                                                 |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [Query builder](./query-builder.md)           | The fluent `createQueryBuilder()` API for queries assembled at runtime.                                                |
| [Query methods (raw SQL)](./query-methods.md) | Raw SQL via `@QueryMethod`, parameterized `VSql` fragments and the agnostic `?1`/`?2` placeholders (`vsPlaceholders`). |
| [Raw query builder](./raw-query-builder.md)   | The fluent `createRawQueryBuilder()` API for hand-written `SELECT` queries.                                            |

## Configuration and reference

| Guide                               | Covers                                                                                                                        |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| [Configuration](./configuration.md) | Constructor config, global configuration and contexts.                                                                        |
| [Logging](./logging.md)             | `logLevel`, and the log format used by the repository and the query builder.                                                  |
| [NestJS integration](./nestjs.md)   | The `@vsrepo/nestjs` module: registering the adapter once, injecting repositories, multiple databases and `@Transactional()`. |
| [Utility types](./utility-types.md) | The exported helper types (`InferMethodType`, `InferMethodReturn`, `KeysOfType`, ...) and where each one is used.             |

## Creating adapters

| Guide                                               | Covers                                                                                                                              |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| [Writing your own adapter](./writing-an-adapter.md) | What an adapter is responsible for, how to implement the `VSRepoAdapter` contract for a new ORM or database, and how to publish it. |

## Migration

| Guide                                                   | Covers                                                                                                                                                          |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Migrating from v2 to v3](./migrating-from-v2-to-v3.md) | Everything that changed between v2 and v3 — base methods, soft-delete, dynamic methods, query methods, adapters and requirements — as a step-by-step checklist. |
| [Migrating from v1 to v2](./migrating-from-v1-to-v2.md) | Everything that changed between v1 and v2 — API, config, renamed suffixes, removed features — and a step-by-step migration.                                     |
