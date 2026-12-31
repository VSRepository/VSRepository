<div align="center">
  <img src="https://res.cloudinary.com/ddbfifdxd/image/upload/w_200,q_auto,f_auto/v1786386427/VS_logo_TextoAbaixo_yev4tq.png" alt="VSRepository Logo" width="200"/>

  <p style="margin-top: 12px;">
    <img src="https://img.shields.io/npm/v/vsrepo?style=flat-square" alt="npm version"/>
    <img src="https://img.shields.io/npm/l/vsrepo?style=flat-square" alt="npm license"/>
    <img src="https://img.shields.io/npm/dt/vsrepo?style=flat-square" alt="npm downloads"/>
    <img src="https://img.shields.io/badge/inspired%20by-Spring%20Data%20JPA-E6DB33F?style=flat-square" alt="inspired by Spring Data JPA"/>
  </p>
</div>

# VSRepository

🇺🇸 You're reading the English version. [🇧🇷 Ler em português](./README.pt-BR.md)

VSRepository is an **ORM-agnostic repository pattern library for TypeScript**. Inspired by **Spring Data JPA**, it provides a consistent abstraction layer with support for **derived query methods**, **query builders**, **native soft-delete**, **raw SQL query methods**, **atomic and aggregate operations** and **native ORM transactions**. All of this is powered by **adapters**, allowing VSRepository to work with different ORMs.

VSRepository lets you create typed repositories with:

- Automatic **base methods**: `find`, `findAndCount`, `findOne`, `findOneOrThrow`, `get`, `getOrThrow`, `save`, `create`, `createMany`, `update`, `updateMany`, `upsert`, `patch`, `merge`, `combine`, `delete`, `deleteMany`, `remove`, `count`, `exists`, `has`, plus atomic (`increment`, `decrement`, ...) and aggregate (`sum`, `max`, ...) methods
- **Native soft-delete** with `@EnableSoftDelete`: `softDelete`, `softRemove`, `softDeleteMany`, `softDeleteManyReturning`, `restore`, `recover`, `restoreMany`, `restoreManyReturning`
- **Dynamic methods** inferred from a `declare` field name via the `@DynamicMethod` decorator: `findOneByEmail`, `findByStatusPaginated`, `updateById`
- **Raw SQL query methods** via the `@QueryMethod` decorator, parameterized `VSql` fragments for ad-hoc `query()` calls, and agnostic `?1`, `?2` placeholders
- Ad-hoc **`select`/`relations`** per call
- Strong **TypeScript** typing across the repository API
- Native ORM **transactions**, shared across repositories
- An **ORM-agnostic core** — the same repository class works with any `VSRepoAdapter` implementation

---

## Installation

VSRepository is installed as the core package plus one adapter package for your ORM, for example:

> Version 3 of `VSRepository` is under development, use the **dev** tag to access it.

```bash
npm i vsrepo@dev @vsrepo/prisma7-adapter@dev
```

---

## Basic usage

> **New here?** Follow [Getting started](./docs/getting-started.md): from an empty folder to a working repository, with **Prisma 7** or **MikroORM 7**. To see a complete application, check out [VSRepoExample](https://github.com/VSRepository/VSRepoExample).

The example below assumes a project that already has Prisma 7 set up, with a `User` model.

### Creating a repository

```typescript
// src/repositories/user.repository.ts
import { VSRepository, DynamicMethod } from "vsrepo";
import { Prisma7Adapter } from "@vsrepo/prisma7-adapter";
import prisma from "../configs/db.js";
import type { User } from "../../generated/prisma/client.js";

class UserRepository extends VSRepository<User, string> {
    constructor() {
        super({
            adapter: new Prisma7Adapter(prisma, { modelName: "user", pkName: "id" }),
        });
    }

    @DynamicMethod()
    declare findByName: (name: string) => Promise<User[]>;

    @DynamicMethod()
    declare findOneByEmail: (email: string) => Promise<User | null>;
}

export default new UserRepository();
```

> The core API (`VSRepository`, `VSRepoAdapter`, `DynamicMethod`, `QueryMethod`, `VSRepoError`, enums and types) is imported from the single `vsrepo` entry point. The concrete adapter comes from a **separate** package (`@vsrepo/*-adapter`). On Prisma 7, install the published [`@vsrepo/prisma7-adapter`](https://github.com/VSRepository/VSRepoPrisma7Adapter); on MikroORM 7, the published [`@vsrepo/mikro-orm-adapter`](https://github.com/VSRepository/VSRepoMikroOrmAdapter).

### Using the repository

```typescript
import userRepository from "./repositories/user.repository.js";

const user = await userRepository.save({
    name: "Joao",
    email: "joao@email.com",
    password: "password",
});

const found = await userRepository.get(user.id);
const all = await userRepository.find();
const byName = await userRepository.findByName("Joao");

await userRepository.patch(user.id, { name: "Joao Pedro" });
await userRepository.remove(user.id);
```

---

## Documentation

The sections above (installation, basic usage) are the essentials to get you started. Everything about a specific feature — with more detail and more examples — lives in its own guide under [`docs/`](./docs/README.md), each available in English and in [Português](./docs/README.pt-BR.md):

### Guides

| Guide                                                        | Covers                                                                                                                                                          |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Getting started](./docs/getting-started.md)                 | From an empty folder to a working repository, step by step, with Prisma 7 or MikroORM 7.                                                                        |
| [Adapter status](./docs/adapters.md)                         | Which ORM adapters exist today, what "ORM-agnostic by design" means in practice, and how to install, write or publish your own.                                 |
| [Base methods](./docs/base-methods.md)                       | The automatic CRUD methods, `merge`, the method options and the atomic/aggregate methods (`increment`, `sum`, ...).                                             |
| [Soft-delete](./docs/soft-delete.md)                         | Native soft-delete (`@EnableSoftDelete`), the `see` option, and soft-delete in loaded relations and relation filters.                                           |
| [Configuration](./docs/configuration.md)                     | Constructor config, global configuration and contexts.                                                                                                          |
| [`select` and `relations`](./docs/select-and-relations.md)   | Ad-hoc field selection and eager relation loading on any call, and `InferMethodReturn` to narrow the return type accordingly.                                   |
| [Filters (`where`)](./docs/where.md)                         | Every filter operator, `AND`/`OR`/`NOT`, relation filters, and how `null` and empty filters behave.                                                             |
| [Dynamic methods](./docs/dynamic-methods.md)                 | `findByEmail`-style methods parsed from a `declare`d method name: prefixes, field filters, logical operators, relation filters, ordering/pagination.            |
| [Query methods (raw SQL)](./docs/query-methods.md)           | Raw SQL via `@QueryMethod`, parameterized `VSql` fragments and the agnostic `?1`/`?2` placeholders (`vsPlaceholders`).                                          |
| [Query builder](./docs/query-builder.md)                     | The fluent `createQueryBuilder()` API for queries assembled at runtime.                                                                                         |
| [Raw query builder](./docs/raw-query-builder.md)             | The fluent `createRawQueryBuilder()` API for hand-written `SELECT` queries.                                                                                     |
| [Transactions](./docs/transactions.md)                       | Running several repositories against the same native ORM transaction.                                                                                           |
| [NestJS integration](./docs/nestjs.md)                       | The `@vsrepo/nestjs` module: registering the adapter once, injecting repositories, multiple databases and `@Transactional()`.                                   |
| [Utility types](./docs/utility-types.md)                     | The exported helper types (`InferMethodType`, `InferMethodReturn`, `KeysOfType`, ...) and where each one is used.                                               |
| [Writing your own adapter](./docs/writing-an-adapter.md)     | What an adapter is responsible for, and how to implement the `VSRepoAdapter` contract for a new ORM or database.                                                |
| [Error handling](./docs/error-handling.md)                   | `VSRepoError`, `VSRepoErrorType`, and `VSRepoAdapterError`/`AdapterErrorCode`.                                                                                  |
| [Logging](./docs/logging.md)                                 | `logLevel`, and the log format used by the repository and the query builder.                                                                                    |
| [Contributing](./CONTRIBUTING.md)                            | Repository layout, the key scripts, conventions and CI — plus the contribution flow itself (issues, pull requests, review).                                     |
| [Migrating from v2 to v3](./docs/migrating-from-v2-to-v3.md) | Everything that changed between v2 and v3 — base methods, soft-delete, dynamic methods, query methods, adapters and requirements — as a step-by-step checklist. |
| [Migrating from v1 to v2](./docs/migrating-from-v1-to-v2.md) | Everything that changed between v1 and v2 — API, config, renamed suffixes, removed features — in a single reference for migrating existing repositories.        |

---

## Adapter status

VSRepository is **ORM-agnostic by design**: the core package (`vsrepo`) ships only the repository class, the decorators, the name-parsing engine, error handling and logging — no production adapter. ORM support lives in separate, independently versioned `@vsrepo/*-adapter` packages, so each one can follow its own ORM's release cycle.

| Adapter                                | Status                                                                                                                                         |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Prisma 7 (`@vsrepo/prisma7-adapter`)   | 🟢 **Released** — published to npm, with tests. [Source and docs](https://github.com/VSRepository/VSRepoPrisma7Adapter).                       |
| MikroORM (`@vsrepo/mikro-orm-adapter`) | 🟢 **Released** — published to npm, with tests. Built on MikroORM 7. [Source and docs](https://github.com/VSRepository/VSRepoMikroOrmAdapter). |
| Other ORMs (Prisma 8, TypeORM, etc.)   | 🟡 **Planned, not published yet.** Write your own in the meantime — it's fully supported.                                                      |
| Custom adapters                        | 🟢 Fully supported — implement `VSRepoAdapter` yourself, in your own project or package.                                                       |

The full status and how to install each one: [Adapter status](./docs/adapters.md). To publish your own, see [Publishing your own adapter](./docs/writing-an-adapter.md#publishing-your-own-adapter).

---

## Requirements

- Node.js 22.12+
- In a CommonJS project with TypeScript, use `"module": "nodenext"` or `"node20"`
- TypeScript, with **legacy/experimental decorators** enabled (required by `@DynamicMethod`/`@QueryMethod`):

```json
{
    "compilerOptions": {
        "experimentalDecorators": true
    }
}
```

- `reflect-metadata` (peer dependency, imported internally — you don't need to import it yourself)
- At least one working `VSRepoAdapter` for your database — install the published [`@vsrepo/prisma7-adapter`](https://github.com/VSRepository/VSRepoPrisma7Adapter) (Prisma 7) or [`@vsrepo/mikro-orm-adapter`](https://github.com/VSRepository/VSRepoMikroOrmAdapter) (MikroORM 7), or write your own (see [Adapter status](#adapter-status))

---

## Contributing

Contributions are welcome — adapters, bug reports and documentation alike. The core is ORM-agnostic, so ORM-specific work belongs in your own adapter package; see the scope rules before opening a PR.

- **[CONTRIBUTING.md](./CONTRIBUTING.md)** — how to report a bug, request a feature, and submit a pull request.
- **[SECURITY.md](./SECURITY.md)** — how to report a vulnerability privately.
