<a id="top"></a>

🇧🇷 Português | [🇺🇸 English](./nestjs.md)

[← Voltar para o Sumário](./README.pt-BR.md)

# Integração com NestJS

O [`@vsrepo/nestjs`](https://github.com/VSRepository/VSRepositoryNestJS) é o módulo NestJS do VSRepository. Assim como os adapters, ele vive em um repositório e pacote próprios, versionados de forma independente do core, então o core (`vsrepo`) nunca depende do NestJS.

> [!NOTE]
>
> O `@vsrepo/nestjs` é uma **versão inicial** (`0.1.0`) que mira a v3 do VSRepository, que ainda está em desenvolvimento, então a API dele pode mudar.

Ele é agnóstico de ORM, como o próprio VSRepository: funciona com qualquer `VSRepoAdapter`. Os exemplos abaixo usam o [`@vsrepo/prisma7-adapter`](https://github.com/VSRepository/VSRepoPrisma7Adapter).

O que ele oferece:

- **Registro uma única vez.** O `VSRepositoryModule.forRoot` registra o client do banco e a classe do adapter uma vez, e o `forFeature` fornece o adapter de cada entidade por injeção de dependência.
- **`VSRepositoryBase`.** Uma classe base para repositories que injeta o adapter e a config do `VSRepository`, então o repository não precisa de construtor nem de `@Inject`.
- **Vários bancos.** Todos os pontos de entrada aceitam um `contextName`, então vários bancos (contextos) podem conviver na mesma aplicação.
- **`@Transactional()`.** Os repositories compartilham uma transação sem precisar passar `{ db: tx }` por aí.

## Instalação

```bash
npm install @vsrepo/nestjs vsrepo@dev
```

Você também precisa de um adapter para o seu ORM. Com Prisma 7:

```bash
npm install @prisma/client @vsrepo/prisma7-adapter@dev
```

## Exemplo rápido

Registre o contexto uma vez, no módulo raiz:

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

Forneça o adapter de cada entidade no módulo dono dela:

```typescript
@Module({
    imports: [VSRepositoryModule.forFeature<Prisma7Adapter<User>>("User", { modelName: "user", pkName: "id" })],
    providers: [UserRepository, UserService],
})
export class UserModule {}
```

Estenda o `VSRepositoryBase` no lugar do `VSRepository`. Os [métodos dinâmicos](./dynamic-methods.pt-BR.md) e o resto da API do repository funcionam normalmente:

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

## Transações

O `@Transactional()` roda um método dentro de uma transação nativa do ORM. Todo repository do contexto usado enquanto o método executa participa dela, sem `{ db: tx }`:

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

A transação sofre commit quando o método resolve e rollback quando ele lança um erro. Para usar o `@Transactional()`, o adapter precisa implementar o hook estático opcional `execInTransaction()` (o adapter do Prisma 7 implementa). Sem ele, o `repository.transaction()` continua funcionando como descrito em [Transações](./transactions.pt-BR.md).

## Documentação completa

Todo o resto — `forRootAsync`, `lazyConfig`, múltiplos contextos, transações aninhadas, `VSRepoTransactionManager` e os helpers de injeção — está documentado no [README do `VSRepositoryNestJS`](https://github.com/VSRepository/VSRepositoryNestJS/blob/main/README.pt-BR.md).

[⬆️ Voltar ao topo](#top)
