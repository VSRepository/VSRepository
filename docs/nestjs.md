<a id="top"></a>

🇺🇸 English | [🇧🇷 Português](./nestjs.pt-BR.md)

[← Back to the table of contents](./README.md)

# NestJS integration

[`@vsrepo/nestjs`](https://github.com/VSRepository/VSRepositoryNestJS) is the NestJS module for VSRepository. Like the adapters, it lives in its own repository and package, versioned independently from the core, so the core (`vsrepo`) never depends on NestJS.

> [!NOTE]
>
> `@vsrepo/nestjs` is an **early release** (`0.1.0`) that targets VSRepository v3, which is still in development, so its API may change.

It is ORM-agnostic, like VSRepository itself: it works with any `VSRepoAdapter`. The examples below use [`@vsrepo/prisma7-adapter`](https://github.com/VSRepository/VSRepoPrisma7Adapter).

What it gives you:

- **One-time registration.** `VSRepositoryModule.forRoot` registers the database client and the adapter class once, and `forFeature` provides the adapter of each entity through dependency injection.
- **`VSRepositoryBase`.** A base class for repositories that injects the adapter and the `VSRepository` config, so the repository needs no constructor and no `@Inject`.
- **Multiple databases.** Every entry point accepts a `contextName`, so several databases (contexts) can live in the same application.
- **`@Transactional()`.** Repositories share a transaction without passing `{ db: tx }` around.

## Installation

```bash
npm install @vsrepo/nestjs vsrepo@dev
```

You also need an adapter for your ORM. With Prisma 7:

```bash
npm install @prisma/client @vsrepo/prisma7-adapter@dev
```

## Quick example

Register the context once, in the root module:

```typescript
import { Module } from "@nestjs/common";
import { VSRepositoryModule } from "@vsrepo/nestjs";
import { Prisma7Adapter } from "@vsrepo/prisma7-adapter";
import { prisma } from "./prisma";

@Module({
    imports: [VSRepositoryModule.forRoot({ adapter: Prisma7Adapter, dbClient: prisma }), UserModule],
})
export class AppModule {}
```

Provide the adapter of each entity in the module that owns it:

```typescript
@Module({
    imports: [VSRepositoryModule.forFeature<Prisma7Adapter<User>>("User", { modelName: "user", pkName: "id" })],
    providers: [UserRepository, UserService],
})
export class UserModule {}
```

Extend `VSRepositoryBase` instead of `VSRepository`. [Dynamic methods](./dynamic-methods.md) and the rest of the repository API work as usual:

```typescript
import { Injectable } from "@nestjs/common";
import { DynamicMethod, type MethodOptions } from "vsrepo";
import { VSRepositoryBase } from "@vsrepo/nestjs";

@Injectable()
export class UserRepository extends VSRepositoryBase<User, string>({ entityName: "User" }) {
    @DynamicMethod()
    declare findByEmail: (email: string, options?: MethodOptions<User>) => Promise<User[]>;
}
```

## Transactions

`@Transactional()` runs a method inside a native ORM transaction. Every repository of the context used while the method runs takes part in it, with no `{ db: tx }`:

```typescript
@Injectable()
export class OrderService {
    constructor(
        private readonly orderRepository: OrderRepository,
        private readonly itemRepository: ItemRepository,
    ) {}

    @Transactional()
    async checkout(dto: CheckoutDto) {
        const order = await this.orderRepository.create(dto.order, { select: { id: true } });
        await this.itemRepository.createMany(dto.items.map(item => ({ ...item, orderId: order.id })));
    }
}
```

The transaction commits when the method resolves and rolls back when it throws. To use `@Transactional()`, the adapter must implement the optional static `execInTransaction()` hook (the Prisma 7 adapter does). Without it, `repository.transaction()` still works as described in [Transactions](./transactions.md).

## Full documentation

Everything else — `forRootAsync`, `lazyConfig`, multiple contexts, nested transactions, `VSRepoTransactionManager` and the injection helpers — is documented in the [`VSRepositoryNestJS` README](https://github.com/VSRepository/VSRepositoryNestJS#readme).

[⬆️ Back to top](#top)
