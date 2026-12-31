<a id="top"></a>

🇺🇸 English | [🇧🇷 Português](./getting-started.pt-BR.md)

[← Back to the table of contents](./README.md)

# Getting started

This guide goes from an empty folder to a repository that saves, finds, updates and removes records. It uses SQLite, so you don't need a database server.

1. [Create the project](#1-create-the-project)
2. Set up your ORM and the repository, following one of the options:
    - [Option A: Prisma 7](#option-a-prisma-7)
    - [Option B: MikroORM 7](#option-b-mikroorm-7)
3. [Understand the repository](#3-understand-the-repository)

> [!NOTE]
> Would you rather read a finished application? See [VSRepoExample](#a-complete-example-vsrepoexample).

## 1. Create the project

You need Node.js 22.12 or later. This guide uses ESM, so the project is created with `"type": "module"`:

```bash
mkdir my-app
cd my-app
npm init -y
npm pkg set type=module
npm i -D typescript @types/node
```

Create the `tsconfig.json`:

```json
{
    "compilerOptions": {
        "target": "ES2023",
        "module": "nodenext",
        "moduleResolution": "nodenext",
        "rootDir": "./src",
        "outDir": "./dist",
        "strict": true,
        "skipLibCheck": true,
        "experimentalDecorators": true,
        "emitDecoratorMetadata": true,
        "types": ["node"]
    },
    "include": ["src"]
}
```

- `experimentalDecorators` is required by the decorators of VSRepository, such as `@DynamicMethod()`.
- `emitDecoratorMetadata` is only needed by the MikroORM option. It does no harm with Prisma.
- With `nodenext`, relative imports end in `.js`, even though the file is a `.ts`.
- If the editor shows `No inputs were found in config file`, ignore it for now: the `src` folder doesn't have any `.ts` file yet. The error goes away in the next step.

## 2. Set up the ORM and the repository

### Option A: Prisma 7

**Install the packages:**

```bash
npm i vsrepo@dev @vsrepo/prisma7-adapter@dev reflect-metadata @prisma/client@7 @prisma/adapter-libsql@7
npm i -D prisma@7
```

> [!IMPORTANT]
> Keep the `@dev` tag: VSRepository v3 is still in development, and without the tag npm installs v2, which has a different API.

**`prisma/schema.prisma`**, with the model:

```prisma
generator client {
    provider = "prisma-client"
    output   = "../src/generated/prisma"
}

datasource db {
    provider = "sqlite"
}

model User {
    id     String  @id @default(uuid())
    name   String
    email  String  @unique
    active Boolean @default(true)
}
```

**`prisma.config.ts`**, in the root of the project:

```typescript
import { defineConfig } from "prisma/config";

export default defineConfig({
    schema: "prisma/schema.prisma",
    datasource: { url: "file:./dev.db" },
});
```

**Generate the client and create the database:**

```bash
npx prisma generate
npx prisma db push
```

**`src/db.ts`**, with the Prisma client:

```typescript
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from "./generated/prisma/client.js";

export const prisma = new PrismaClient({
    adapter: new PrismaLibSql({ url: "file:./dev.db" }),
});
```

> `PrismaLibSql` is Prisma's own driver adapter, which connects it to the database. It has nothing to do with the adapter of VSRepository, which connects the repository to Prisma.

**`src/user.repository.ts`**, with the repository:

```typescript
import { DynamicMethod, VSRepository } from "vsrepo";
import { Prisma7Adapter, type Prisma7OrmTypes } from "@vsrepo/prisma7-adapter";
import type { PrismaClient, User } from "./generated/prisma/client.js";
import { prisma } from "./db.js";

class UserRepository extends VSRepository<User, string, Prisma7OrmTypes<PrismaClient>> {
    constructor() {
        super({
            adapter: new Prisma7Adapter(prisma, { modelName: "user", pkName: "id" }),
        });
    }

    @DynamicMethod()
    declare findOneByEmail: (email: string) => Promise<User | null>;
}

export const userRepository = new UserRepository();
```

**`src/index.ts`**, using it:

```typescript
import { prisma } from "./db.js";
import { userRepository } from "./user.repository.js";

const user = await userRepository.save({ name: "Maria", email: "maria@email.com" });
console.log("Saved:", user.name);

const found = await userRepository.findOneByEmail("maria@email.com");
console.log("Found by email:", found?.name);

const active = await userRepository.find({ active: true, name: { startsWith: "Mar" } });
console.log("Active users:", active.length);

await userRepository.patch(user.id, { name: "Maria Silva" });
console.log("Renamed:", (await userRepository.getOrThrow(user.id)).name);

await userRepository.remove(user.id);
console.log("Total after removing:", await userRepository.count());

await prisma.$disconnect();
```

Now [run it](#run-it).

### Option B: MikroORM 7

**Install the packages:**

```bash
npm i vsrepo@dev @vsrepo/mikro-orm-adapter@dev reflect-metadata @mikro-orm/core@7 @mikro-orm/decorators@7 @mikro-orm/libsql@7
```

> [!IMPORTANT]
> Keep the `@dev` tag: VSRepository v3 is still in development, and without the tag npm installs v2, which has a different API.

**`src/user.entity.ts`**, with the entity:

```typescript
import { Entity, PrimaryKey, Property, Unique } from "@mikro-orm/decorators/legacy";

@Entity()
export class User {
    @PrimaryKey()
    id: string = crypto.randomUUID();

    @Property()
    name!: string;

    @Property()
    @Unique()
    email!: string;

    @Property()
    active: boolean = true;
}
```

The decorators come from `@mikro-orm/decorators/legacy`, which are the ones that work with `experimentalDecorators`.

**`src/db.ts`**, with the MikroORM instance:

```typescript
import "reflect-metadata";
import { ReflectMetadataProvider } from "@mikro-orm/decorators/legacy";
import { MikroORM } from "@mikro-orm/libsql";
import { User } from "./user.entity.js";

export const orm = await MikroORM.init({
    entities: [User],
    dbName: "dev.db",
    metadataProvider: ReflectMetadataProvider,
});
```

**`src/user.repository.ts`**, with the repository:

```typescript
import { DynamicMethod, VSRepository } from "vsrepo";
import { MikroOrmAdapter, type MikroOrmTypes } from "@vsrepo/mikro-orm-adapter";
import type { EntityManager } from "@mikro-orm/libsql";
import { orm } from "./db.js";
import { User } from "./user.entity.js";

class UserRepository extends VSRepository<User, string, MikroOrmTypes<EntityManager>> {
    constructor() {
        super({
            adapter: new MikroOrmAdapter(orm.em, { entity: User }),
        });
    }

    @DynamicMethod()
    declare findOneByEmail: (email: string) => Promise<User | null>;
}

export const userRepository = new UserRepository();
```

**`src/index.ts`**, using it:

```typescript
import { RequestContext } from "@mikro-orm/core";
import { orm } from "./db.js";
import { userRepository } from "./user.repository.js";

await orm.schema.update(); // creates the tables; in production, use migrations

await RequestContext.create(orm.em, async () => {
    const user = await userRepository.save({ name: "Maria", email: "maria@email.com" });
    console.log("Saved:", user.name);

    const found = await userRepository.findOneByEmail("maria@email.com");
    console.log("Found by email:", found?.name);

    const active = await userRepository.find({ active: true, name: { startsWith: "Mar" } });
    console.log("Active users:", active.length);

    await userRepository.patch(user.id, { name: "Maria Silva" });
    console.log("Renamed:", (await userRepository.getOrThrow(user.id)).name);

    await userRepository.remove(user.id);
    console.log("Total after removing:", await userRepository.count());
});

await orm.close();
```

MikroORM requires a context for each unit of work, which is what `RequestContext.create()` does here. In a web application, a middleware creates one per request.

### Run it

It is the same for both options:

```bash
npx tsc
node dist/index.js
```

The output:

```text
Saved: Maria
Found by email: Maria
Active users: 1
Renamed: Maria Silva
Total after removing: 0
```

If you use Git, add `node_modules`, `dist`, `dev.db` and, with Prisma, `src/generated` to the `.gitignore`.

## 3. Understand the repository

The repository of both options has the same three parts:

- **The generics**, in `VSRepository<User, string, OrmTypes>`: the type of the entity, the type of its primary key, and the types of your ORM. The third one is optional, but without it the transaction, the `db` option and `getDbClient()` are typed as `any`.
- **The adapter**, passed to `super()`: it translates the calls of the repository to your ORM. It is the only part that changes from one ORM to another.
- **The dynamic methods**: `findOneByEmail` has no body, because VSRepository creates it from its name.

> [!IMPORTANT]
> Don't remove the `declare` of a dynamic method. Without it, TypeScript creates the field with the value `undefined`, which overwrites the method that VSRepository created.

Methods such as `save`, `find`, `patch` and `remove` come ready with the repository: they are the [base methods](./base-methods.md#base-methods).

## Common problems

| What you see                                                             | Cause and solution                                                                                               |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `TS1206: Decorators are not valid here`                                  | `experimentalDecorators` is missing from the `tsconfig.json`.                                                    |
| `TS2835: Relative import paths need explicit file extensions`            | Add `.js` to the end of the relative import.                                                                     |
| `userRepository.findOneByEmail is not a function`                        | The `declare` of the dynamic method is missing.                                                                  |
| `Invalid dynamic method(s)... Did you mean 'email'?`                     | The method name has a field that the entity doesn't have. The message suggests the closest one.                  |
| `UNIQUE_CONSTRAINT_VIOLATION`                                            | A previous run stopped halfway and left the record in the database. Delete `dev.db` and create the tables again. |
| Prisma: `Cannot find module './generated/prisma/client.js'`              | Run `npx prisma generate`.                                                                                       |
| Prisma: an error saying that `ignoreCase` isn't supported                | Prisma doesn't have it on SQLite. See the [adapter's limitations][prisma-limitations].                           |
| MikroORM: `Using global EntityManager instance methods... is disallowed` | The call is outside of a `RequestContext`.                                                                       |
| npm: `packages had install scripts blocked`                              | Recent versions of npm block these scripts by default. This guide works without them.                            |

## A complete example: VSRepoExample

[VSRepoExample](https://github.com/VSRepository/VSRepoExample) is a books API made with NestJS and SQLite, with soft-delete, transactions, query methods and tests. The same API is implemented in four branches, so you can compare them:

| Branch                                                                          | What it shows                                       |
| ------------------------------------------------------------------------------- | --------------------------------------------------- |
| [`raw-prisma`](https://github.com/VSRepository/VSRepoExample/tree/raw-prisma)   | Prisma used directly in the services.               |
| [`prisma-repo`](https://github.com/VSRepository/VSRepoExample/tree/prisma-repo) | Hand-written repositories on top of Prisma.         |
| [`main`](https://github.com/VSRepository/VSRepoExample/tree/main)               | The same repositories with VSRepository, on Prisma. |
| [`mikro-orm`](https://github.com/VSRepository/VSRepoExample/tree/mikro-orm)     | The same API with VSRepository, on MikroORM.        |

## Next steps

- [Base methods](./base-methods.md): everything that is ready in the repository.
- [Soft-delete](./soft-delete.md) and [Configuration](./configuration.md): how to enable soft-delete and adjust the repository.
- [Filters](./where.md): every operator of the `where`, such as `gte`, `contains` and `OR`.
- [Dynamic methods](./dynamic-methods.md): the names you can use, such as `findByNameContains`.
- [`select` and `relations`](./select-and-relations.md): choosing fields and loading relations.
- [Transactions](./transactions.md): several operations that succeed or fail together.
- [NestJS integration](./nestjs.md): using the repositories with dependency injection.
- The documentation of your adapter: [Prisma 7](https://github.com/VSRepository/VSRepoPrisma7Adapter) or [MikroORM](https://github.com/VSRepository/VSRepoMikroOrmAdapter).

[prisma-limitations]: https://github.com/VSRepository/VSRepoPrisma7Adapter#provider-specific-limitations

[⬆️ Back to the top](#top)
