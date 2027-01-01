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

🇧🇷 Você está lendo a versão em português. [🇺🇸 Read in English](./README.md)

O VSRepository é uma **biblioteca de repository pattern agnóstica de ORM para TypeScript**, inspirada no **Spring Data JPA**. Você escreve o repository uma vez, e um **adapter** o conecta ao seu ORM.

O VSRepository permite criar repositories tipados com:

- **Métodos base** prontos: CRUD, operações em lote, atômicas (`increment`) e de agregação (`sum`)
- **Métodos dinâmicos** criados a partir do nome, como `findOneByEmail`
- **Soft-delete nativo** com `@EnableSoftDelete`
- **`select` e `relations`** em cada chamada
- **Query builders** para consultas montadas em tempo de execução
- **SQL raw** com `@QueryMethod` e placeholders que funcionam em qualquer banco
- **Transações** nativas do ORM, compartilhadas entre repositories
- Um **núcleo agnóstico de ORM**: a mesma API com qualquer adapter

---

## Instalação

O VSRepository é instalado como o pacote core mais um pacote de adapter para o seu ORM, por exemplo:

> A v3 do `VSRepository` está em desenvolvimento, use a tag **dev** para usá-la.

```bash
npm i vsrepo@dev @vsrepo/prisma7-adapter@dev
```

---

## Uso básico

> **Chegou agora?** Siga os [Primeiros passos](./docs/getting-started.pt-BR.md): de uma pasta vazia até um repository funcionando, com **Prisma 7** ou **MikroORM 7**. Para ver uma aplicação completa, veja o [VSRepoExample](https://github.com/VSRepository/VSRepoExample).

O exemplo abaixo supõe um projeto que já tem o Prisma 7 configurado, com um model `User`.

### Criando um repository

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

`VSRepository` recebe três generics:

| Generic    | No exemplo                      | O que é                                                                                      |
| ---------- | ------------------------------- | -------------------------------------------------------------------------------------------- |
| `Entity`   | `User`                          | O tipo da entidade, usado nos filtros, nos dados e nos retornos.                             |
| `PKType`   | `string`                        | O tipo da chave primária, usado em métodos como `get(id)` e `remove(id)`.                    |
| `OrmTypes` | `Prisma7OrmTypes<PrismaClient>` | Os tipos do seu ORM, exportados pelo adapter. No MikroORM, é `MikroOrmTypes<EntityManager>`. |

O `OrmTypes` é opcional, mas sem ele `getDbClient()`, a transação, `db` e `adapterOptions` ficam como `any`.

> A API do core (`VSRepository`, `VSRepoAdapter`, `DynamicMethod`, `QueryMethod`, `VSRepoError`, enums e tipos) é importada do entry point único `vsrepo`. O adapter concreto vem de um pacote **separado** (`@vsrepo/*-adapter`). No Prisma 7, instale o [`@vsrepo/prisma7-adapter`](https://github.com/VSRepository/VSRepoPrisma7Adapter) já publicado; no MikroORM 7, o [`@vsrepo/mikro-orm-adapter`](https://github.com/VSRepository/VSRepoMikroOrmAdapter), também publicado.

### Usando o repository

```typescript
import userRepository from "./repositories/user.repository.js";

const usuario = await userRepository.save({
    name: "Joao",
    email: "joao@email.com",
    password: "password",
});

const encontrado = await userRepository.get(usuario.id);
const todos = await userRepository.find();
const porNome = await userRepository.findByName("Joao");

await userRepository.patch(usuario.id, { name: "Joao Pedro" });
await userRepository.remove(usuario.id);
```

---

## Documentação

As seções acima (instalação, uso básico) são o essencial para começar. Tudo sobre uma funcionalidade específica — com mais detalhe e mais exemplos — vive em um guia próprio dentro de [`docs/`](./docs/README.pt-BR.md), cada um disponível em português e em [English](./docs/README.md):

### Guias

Os guias vão do básico ao avançado. Para ver o que cada um cobre, acesse o [sumário](./docs/README.pt-BR.md).

| Quando                        | Guias                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Comece aqui**               | [Primeiros passos](./docs/getting-started.pt-BR.md) · [Status dos adapters](./docs/adapters.pt-BR.md)                                                                                                                                                                                                                                                               |
| **Uso diário**                | [Métodos base](./docs/base-methods.pt-BR.md) · [Filtros (`where`)](./docs/where.pt-BR.md) · [`select` e `relations`](./docs/select-and-relations.pt-BR.md) · [Métodos dinâmicos](./docs/dynamic-methods.pt-BR.md) · [Soft-delete](./docs/soft-delete.pt-BR.md) · [Transações](./docs/transactions.pt-BR.md) · [Tratamento de erros](./docs/error-handling.pt-BR.md) |
| **Consultas avançadas e SQL** | [Query builder](./docs/query-builder.pt-BR.md) · [Query methods (SQL raw)](./docs/query-methods.pt-BR.md) · [Raw query builder](./docs/raw-query-builder.pt-BR.md)                                                                                                                                                                                                  |
| **Configuração e referência** | [Configuração](./docs/configuration.pt-BR.md) · [Logging](./docs/logging.pt-BR.md) · [Integração com NestJS](./docs/nestjs.pt-BR.md) · [Tipos utilitários](./docs/utility-types.pt-BR.md)                                                                                                                                                                           |
| **Criando adapters**          | [Escrevendo seu próprio adapter](./docs/writing-an-adapter.pt-BR.md)                                                                                                                                                                                                                                                                                                |
| **Migração**                  | [Migrando da v2 para a v3](./docs/migrating-from-v2-to-v3.pt-BR.md) · [Migrando da v1 para a v2](./docs/migrating-from-v1-to-v2.pt-BR.md)                                                                                                                                                                                                                           |
| **Contribuição**              | [Contribuindo](./CONTRIBUTING.pt-BR.md)                                                                                                                                                                                                                                                                                                                             |

---

## Status dos adapters

O VSRepository é **agnóstico de ORM por design**: o pacote core (`vsrepo`) traz apenas a classe de repository, os decoradores, o engine de parsing de nomes, o tratamento de erros e o logging — nenhum adapter de produção. O suporte a ORM vive em pacotes `@vsrepo/*-adapter` separados e versionados de forma independente, então cada um pode acompanhar o ciclo de releases do seu próprio ORM.

| Adapter                                | Status                                                                                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Prisma 7 (`@vsrepo/prisma7-adapter`)   | 🟢 **Lançado** — publicado no npm, com testes. [Código e docs](https://github.com/VSRepository/VSRepoPrisma7Adapter).                            |
| MikroORM (`@vsrepo/mikro-orm-adapter`) | 🟢 **Lançado** — publicado no npm, com testes. Feito sobre o MikroORM 7. [Código e docs](https://github.com/VSRepository/VSRepoMikroOrmAdapter). |
| Outros ORMs (Prisma 8, TypeORM, etc.)  | 🟡 **Planejados, ainda não publicados.** Escreva o seu enquanto isso — é totalmente suportado.                                                   |
| Adapters customizados                  | 🟢 Totalmente suportados — implemente o `VSRepoAdapter` você mesmo, no seu projeto ou pacote.                                                    |

O status completo e como instalar cada um: [Status dos adapters](./docs/adapters.pt-BR.md). Para publicar o seu, veja [Publicando o seu próprio adapter](./docs/writing-an-adapter.pt-BR.md#publicando-o-seu-próprio-adapter).

---

## Requisitos

- Node.js 22.12+
- Em um projeto CommonJS com TypeScript, use `"module": "nodenext"` ou `"node20"`
- TypeScript, com **decorators legacy/experimentais** habilitados (necessário para `@DynamicMethod`/`@QueryMethod`):

```json
{
    "compilerOptions": {
        "experimentalDecorators": true
    }
}
```

- `reflect-metadata` (peer dependency, importado internamente — você não precisa importá-lo você mesmo)
- Pelo menos um `VSRepoAdapter` funcional para o seu banco — instale o [`@vsrepo/prisma7-adapter`](https://github.com/VSRepository/VSRepoPrisma7Adapter) (Prisma 7) ou o [`@vsrepo/mikro-orm-adapter`](https://github.com/VSRepository/VSRepoMikroOrmAdapter) (MikroORM 7), já publicados, ou escreva o seu (veja [Status dos adapters](#status-dos-adapters))

---

## Contribuindo

Contribuições são bem-vindas — adapters, reports de bug e documentação. O core é agnóstico de ORM, então trabalho específico de ORM pertence ao seu próprio pacote de adapter; veja as regras de escopo antes de abrir um PR.

- **[CONTRIBUTING.pt-BR.md](./CONTRIBUTING.pt-BR.md)** — como reportar um bug, pedir uma feature e enviar um pull request.
- **[SECURITY.pt-BR.md](./SECURITY.pt-BR.md)** — como reportar uma vulnerabilidade em privado.
