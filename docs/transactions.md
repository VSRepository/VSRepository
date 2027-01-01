<a id="top"></a>

🇺🇸 English | [🇧🇷 Português](./transactions.pt-BR.md)

[← Back to the table of contents](./README.md)

# Transactions

Base methods, dynamic methods and `query()` accept `db` in their `options` to participate in a shared transaction:

```typescript
await userRepository.transaction(async tx => {
    const user = await userRepository.save({ name: "Maria", email: "maria@email.com" }, { db: tx });

    await userLogsRepository.save({ action: "User created", data: { userId: user.id } }, { db: tx });
});
```

Methods declared with `@QueryMethod` don't have an `options` argument: pass `withDb(tx)` as the last argument instead (see [Arguments and transactions](./query-methods.md#arguments-and-transactions)):

```typescript
import { withDb } from "vsrepo";

await userRepository.transaction(async tx => {
    await userRepository.patch(id, { active: true }, { db: tx }); // base method
    await userRepository.findByEmailAndType("joao@email.com", "admin", withDb(tx)); // @QueryMethod
});
```

Different repositories can share the same transaction as long as their adapters point to the same underlying ORM connection.

`transaction()` accepts an optional `VSRepoTransactionOptions` as its second argument:

```typescript
import { VSRepoIsolationLevel } from "vsrepo";

await userRepository.transaction(
    async tx => {
        await userRepository.save({ name: "Maria", email: "maria@email.com" }, { db: tx });
    },
    { isolationLevel: VSRepoIsolationLevel.SERIALIZABLE, timeoutMs: 5000 },
);
```

| Option           | Type                   | Description                                                                                   |
| ---------------- | ---------------------- | --------------------------------------------------------------------------------------------- |
| `isolationLevel` | `VSRepoIsolationLevel` | Isolation level to use for the transaction. Defaults to the underlying ORM's default.         |
| `timeoutMs`      | `number`               | Maximum time (in ms) the transaction is allowed to run before being aborted.                  |
| `adapterOptions` | adapter-defined        | ORM-specific options forwarded as-is to the adapter. What it accepts depends on your adapter. |
| `db`             | client or transaction  | Client to open the transaction on, or an existing transaction to nest it inside.              |

`VSRepoIsolationLevel` mirrors the SQL isolation levels: `READ_UNCOMMITTED`, `READ_COMMITTED`, `REPEATABLE_READ`, `SERIALIZABLE`, and `SNAPSHOT`. Support for a given level depends on the adapter/underlying ORM and database.

## Choosing the client and nested transactions

By default, `transaction()` opens the transaction on the repository's own client. The `db` option changes that, and accepts either of two things:

- **A database client**: the transaction is opened on that client instead of the repository's, which is useful when the same repository has to work against another connection (a replica, another tenant, ...):

    ```typescript
    await userRepository.transaction(
        async tx => {
            await userRepository.save({ name: "Maria", email: "maria@email.com" }, { db: tx });
        },
        { db: otherClient },
    );
    ```

- **An existing transaction**: the new transaction is created **nested** inside it, which on SQL databases means a save point. If the nested callback throws, only the work done inside it is rolled back (to the save point); the outer transaction can catch the error and carry on:

    ```typescript
    await userRepository.transaction(async tx => {
        const user = await userRepository.save({ name: "Maria", email: "maria@email.com" }, { db: tx });

        try {
            await userLogsRepository.transaction(
                async nestedTx => {
                    await userLogsRepository.save(
                        { action: "User created", data: { userId: user.id } },
                        { db: nestedTx },
                    );

                    await sendWelcomeEmail(user); // if this throws, only the log above is rolled back
                },
                { db: tx },
            );
        } catch (err) {
            // the save point was rolled back, but `user` is still part of the outer transaction
        }
    });
    ```

The core only forwards `db` to the adapter, which is the one that opens the transaction or the save point, so how nested transactions behave (and whether they are supported) depends on the adapter/underlying ORM. The other options (`isolationLevel`, `timeoutMs`, `adapterOptions`) are forwarded together with it.

## Return value and error propagation

`transaction()` returns whatever the callback returns, so you can compute a result inside the transaction and use it right after:

```typescript
const order = await orderRepository.transaction(async tx => {
    const created = await orderRepository.save({ userId, total }, { db: tx });

    await orderItemsRepository.save(
        items.map(item => ({ ...item, orderId: created.id })),
        { db: tx },
    );

    return created;
});

console.log(order.id);
```

If the callback throws, the error propagates out of `transaction()` unchanged, and it's the adapter/underlying ORM that rolls the transaction back — `VSRepository` itself doesn't catch or wrap it:

```typescript
try {
    await userRepository.transaction(async tx => {
        await userRepository.save({ name: "Maria", email: "maria@email.com" }, { db: tx });

        if (!(await someExternalCheck())) {
            throw new Error("validation failed"); // rolls back the save above
        }
    });
} catch (err) {
    // the transaction was already rolled back by the time this runs
}
```

## Query builder inside a transaction

A [query builder](./query-builder.md#query-builder) — or a [raw query builder](./raw-query-builder.md#transactions-and-setdb) — can be pointed at a transaction the same way — either by creating it with `createQueryBuilder(tx)`, or lazily with `setDb(tx)` once the transaction has started, which lets you build the query before the transaction even exists:

```typescript
const qb = userRepository.createQueryBuilder().where({ active: true });

await userRepository.transaction(async tx => {
    qb.setDb(tx);
    return qb.getResult();
});
```

The [raw query builder](./raw-query-builder.md#raw-query-builder) works exactly the same way: create it with `createRawQueryBuilder(tx)`, or point it at the transaction later with `setDb(tx)`, and call `execute()` inside the callback:

```typescript
const rawQb = userRepository.createRawQueryBuilder().select("id", "name").from("user");

await userRepository.transaction(async tx => {
    rawQb.setDb(tx);
    return rawQb.execute();
});
```

## Transactions in NestJS

In a NestJS application, the [`@vsrepo/nestjs`](./nestjs.md) module adds a `@Transactional()` decorator: every repository called while the decorated method runs uses the same transaction, with no `{ db: tx }` to pass around. See [NestJS integration](./nestjs.md#transactions).

[⬆️ Back to top](#top)
