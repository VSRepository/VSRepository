<a id="top"></a>

🇧🇷 Português | [🇺🇸 English](./transactions.md)

[← Voltar para o Sumário](./README.pt-BR.md)

# Transações

Os métodos base, os métodos dinâmicos e o `query()` aceitam `db` em `options` para participar de uma transação compartilhada:

```typescript
await userRepository.transaction(async tx => {
    const usuario = await userRepository.save({ name: "Maria", email: "maria@email.com" }, { db: tx });

    await userLogsRepository.save({ action: "Usuário criado", data: { userId: usuario.id } }, { db: tx });
});
```

Os métodos declarados com `@QueryMethod` não têm um argumento `options`: passe `withDb(tx)` como último argumento (veja [Argumentos e transações](./query-methods.pt-BR.md#argumentos-e-transações)):

```typescript
import { withDb } from "vsrepo";

await userRepository.transaction(async tx => {
    await userRepository.patch(id, { active: true }, { db: tx }); // método base
    await userRepository.findByEmailAndType("joao@email.com", "admin", withDb(tx)); // @QueryMethod
});
```

Repositories diferentes podem compartilhar a mesma transação, desde que seus adapters apontem para a mesma conexão do ORM por trás deles.

`transaction()` aceita um `VSRepoTransactionOptions` opcional como segundo argumento:

```typescript
import { VSRepoIsolationLevel } from "vsrepo";

await userRepository.transaction(
    async tx => {
        await userRepository.save({ name: "Maria", email: "maria@email.com" }, { db: tx });
    },
    { isolationLevel: VSRepoIsolationLevel.SERIALIZABLE, timeoutMs: 5000 },
);
```

| Option           | Type                   | Descrição                                                                                       |
| ---------------- | ---------------------- | ----------------------------------------------------------------------------------------------- |
| `isolationLevel` | `VSRepoIsolationLevel` | Nível de isolamento usado na transação. O padrão é o default do ORM por trás dela.              |
| `timeoutMs`      | `number`               | Tempo máximo (em ms) que a transação pode rodar antes de ser abortada.                          |
| `adapterOptions` | definido pelo adapter  | Options específicas do ORM repassadas intactas ao adapter. O que aceita depende do seu adapter. |
| `db`             | client ou transaction  | Client em que a transação será aberta, ou uma transação existente para aninhá-la.               |

`VSRepoIsolationLevel` espelha os níveis de isolamento SQL: `READ_UNCOMMITTED`, `READ_COMMITTED`, `REPEATABLE_READ`, `SERIALIZABLE` e `SNAPSHOT`. O suporte a um determinado nível depende do adapter/ORM e do banco de dados por trás dele.

## Escolhendo o client e transações aninhadas

Por padrão, o `transaction()` abre a transação no client do próprio repository. A option `db` muda isso, e aceita uma de duas coisas:

- **Um client do banco**: a transação é aberta nesse client em vez do client do repository, o que é útil quando o mesmo repository precisa trabalhar com outra conexão (uma réplica, outro tenant, ...):

    ```typescript
    await userRepository.transaction(
        async tx => {
            await userRepository.save({ name: "Maria", email: "maria@email.com" }, { db: tx });
        },
        { db: otherClient },
    );
    ```

- **Uma transação existente**: a nova transação é criada **aninhada** nela, o que em bancos SQL significa um save point. Se o callback aninhado lançar um erro, só o que foi feito dentro dele sofre rollback (até o save point); a transação externa pode capturar o erro e seguir em frente:

    ```typescript
    await userRepository.transaction(async tx => {
        const usuario = await userRepository.save({ name: "Maria", email: "maria@email.com" }, { db: tx });

        try {
            await userLogsRepository.transaction(
                async nestedTx => {
                    await userLogsRepository.save(
                        { action: "Usuário criado", data: { userId: usuario.id } },
                        { db: nestedTx },
                    );

                    await sendWelcomeEmail(usuario); // se isso lançar um erro, só o log acima sofre rollback
                },
                { db: tx },
            );
        } catch (err) {
            // o save point sofreu rollback, mas o `usuario` continua fazendo parte da transação externa
        }
    });
    ```

O core apenas repassa o `db` ao adapter, que é quem abre a transação ou o save point, então como as transações aninhadas se comportam (e se são suportadas) depende do adapter/ORM por trás dele. As outras options (`isolationLevel`, `timeoutMs`, `adapterOptions`) são repassadas junto com ele.

## Valor de retorno e propagação de erro

O `transaction()` retorna o que o callback retornar, então dá para calcular um resultado dentro da transação e usá-lo logo em seguida:

```typescript
const pedido = await orderRepository.transaction(async tx => {
    const criado = await orderRepository.save({ userId, total }, { db: tx });

    await orderItemsRepository.save(
        items.map(item => ({ ...item, orderId: criado.id })),
        { db: tx },
    );

    return criado;
});

console.log(pedido.id);
```

Se o callback lançar um erro, ele se propaga para fora do `transaction()` sem alterações, e é o adapter/ORM por trás dele quem desfaz a transação — o `VSRepository` em si não captura nem embrulha esse erro:

```typescript
try {
    await userRepository.transaction(async tx => {
        await userRepository.save({ name: "Maria", email: "maria@email.com" }, { db: tx });

        if (!(await algumaVerificacaoExterna())) {
            throw new Error("validação falhou"); // desfaz o save acima
        }
    });
} catch (err) {
    // a transação já foi desfeita quando isso roda
}
```

## Query builder dentro de uma transação

Um [query builder](./query-builder.pt-BR.md#query-builder) — ou um [raw query builder](./raw-query-builder.pt-BR.md#transações-e-setdb) — pode ser apontado para uma transação da mesma forma — seja criando ele com `createQueryBuilder(tx)`, seja de forma lazy com `setDb(tx)` depois que a transação já começou, o que permite montar a query antes mesmo de a transação existir:

```typescript
const qb = userRepository.createQueryBuilder().where({ active: true });

await userRepository.transaction(async tx => {
    qb.setDb(tx);
    return qb.getResult();
});
```

O [raw query builder](./raw-query-builder.pt-BR.md#raw-query-builder) funciona exatamente igual: crie-o com `createRawQueryBuilder(tx)` ou aponte-o para a transação depois, com `setDb(tx)`, e chame `execute()` dentro do callback:

```typescript
const rawQb = userRepository.createRawQueryBuilder().select("id", "name").from("user");

await userRepository.transaction(async tx => {
    rawQb.setDb(tx);
    return rawQb.execute();
});
```

## Transações no NestJS

Em uma aplicação NestJS, o módulo [`@vsrepo/nestjs`](./nestjs.pt-BR.md) adiciona um decorator `@Transactional()`: todo repository chamado enquanto o método decorado executa usa a mesma transação, sem precisar passar `{ db: tx }`. Veja [Integração com NestJS](./nestjs.pt-BR.md#transações).

[⬆️ Voltar ao topo](#top)
