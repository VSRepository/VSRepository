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

VSRepository is an **ORM-agnostic repository pattern library for TypeScript**, inspired by **Spring Data JPA**. You write the repository once, and an **adapter** connects it to your ORM.

VSRepository lets you create typed repositories with:

- Ready-made **base methods**: CRUD, batch, atomic (`increment`) and aggregate (`sum`) operations
- **Dynamic methods** created from their name, such as `findOneByEmail`
- **Native soft-delete** with `@EnableSoftDelete`
- **`select` and `relations`** on each call
- **Query builders** for queries assembled at runtime
- **Raw SQL** with `@QueryMethod` and placeholders that work on any database
- Native ORM **transactions**, shared between repositories
- An **ORM-agnostic core**: the same API with any adapter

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
import { Prisma7Adapter, type Prisma7OrmTypes } from "@vsrepo/prisma7-adapter";
import prisma from "../configs/db.js";
import type { PrismaClient, User } from "../../generated/prisma/client.js";

class UserRepository extends VSRepository<User, string, Prisma7OrmTypes<PrismaClient>> {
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

`VSRepository` takes three generics:

| Generic    | In the example                  | What it is                                                                                         |
| ---------- | ------------------------------- | -------------------------------------------------------------------------------------------------- |
| `Entity`   | `User`                          | The type of the entity, used in filters, data and return values.                                   |
| `PKType`   | `string`                        | The type of the primary key, used in methods such as `get(id)` and `remove(id)`.                   |
| `OrmTypes` | `Prisma7OrmTypes<PrismaClient>` | The types of your ORM, exported by the adapter. On MikroORM, it is `MikroOrmTypes<EntityManager>`. |

`OrmTypes` is optional, but without it `getDbClient()`, the transaction, `db` and `adapterOptions` are typed as `any`.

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

The guides go from basic to advanced. To see what each one covers, check the [table of contents](./docs/README.md).

| When                            | Guides                                                                                                                                                                                                                                                                                                                 |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Start here**                  | [Getting started](./docs/getting-started.md) · [Adapter status](./docs/adapters.md)                                                                                                                                                                                                                                    |
| **Everyday use**                | [Base methods](./docs/base-methods.md) · [Filters (`where`)](./docs/where.md) · [`select` and `relations`](./docs/select-and-relations.md) · [Dynamic methods](./docs/dynamic-methods.md) · [Soft-delete](./docs/soft-delete.md) · [Transactions](./docs/transactions.md) · [Error handling](./docs/error-handling.md) |
| **Advanced queries and SQL**    | [Query builder](./docs/query-builder.md) · [Query methods (raw SQL)](./docs/query-methods.md) · [Raw query builder](./docs/raw-query-builder.md)                                                                                                                                                                       |
| **Configuration and reference** | [Configuration](./docs/configuration.md) · [Logging](./docs/logging.md) · [NestJS integration](./docs/nestjs.md) · [Utility types](./docs/utility-types.md)                                                                                                                                                            |
| **Creating adapters**           | [Writing your own adapter](./docs/writing-an-adapter.md)                                                                                                                                                                                                                                                               |
| **Migration**                   | [Migrating from v2 to v3](./docs/migrating-from-v2-to-v3.md) · [Migrating from v1 to v2](./docs/migrating-from-v1-to-v2.md)                                                                                                                                                                                            |
| **Contributing**                | [Contributing](./CONTRIBUTING.md)                                                                                                                                                                                                                                                                                      |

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
