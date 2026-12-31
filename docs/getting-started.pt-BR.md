<a id="top"></a>

🇧🇷 Português | [🇺🇸 English](./getting-started.md)

[← Voltar para o Sumário](./README.pt-BR.md)

# Primeiros passos

Este guia vai de uma pasta vazia até um repository que salva, busca, atualiza e remove registros. Ele usa SQLite, então você não precisa de um servidor de banco de dados.

1. [Crie o projeto](#1-crie-o-projeto)
2. Configure o seu ORM e o repository, seguindo uma das opções:
    - [Opção A: Prisma 7](#opção-a-prisma-7)
    - [Opção B: MikroORM 7](#opção-b-mikroorm-7)
3. [Entenda o repository](#3-entenda-o-repository)

> [!NOTE]
> Prefere ler uma aplicação pronta? Veja o [VSRepoExample](#um-exemplo-completo-vsrepoexample).

## 1. Crie o projeto

Você precisa do Node.js 22.12 ou mais recente. Este guia usa ESM, então o projeto é criado com `"type": "module"`:

```bash
mkdir my-app
cd my-app
npm init -y
npm pkg set type=module
npm i -D typescript @types/node
```

Crie o `tsconfig.json`:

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

- `experimentalDecorators` é exigido pelos decorators do VSRepository, como o `@DynamicMethod()`.
- `emitDecoratorMetadata` só é necessário na opção do MikroORM. Com o Prisma, ele não atrapalha.
- Com `nodenext`, os imports relativos terminam em `.js`, mesmo que o arquivo seja um `.ts`.
- Se o editor mostrar `No inputs were found in config file`, ignore por enquanto: a pasta `src` ainda não tem nenhum arquivo `.ts`. O erro some no próximo passo.

## 2. Configure o ORM e o repository

### Opção A: Prisma 7

**Instale os pacotes:**

```bash
npm i vsrepo@dev @vsrepo/prisma7-adapter@dev reflect-metadata @prisma/client@7 @prisma/adapter-libsql@7
npm i -D prisma@7
```

> [!IMPORTANT]
> Mantenha a tag `@dev`: a v3 do VSRepository ainda está em desenvolvimento e, sem a tag, o npm instala a v2, que tem uma API diferente.

**`prisma/schema.prisma`**, com o model:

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

**`prisma.config.ts`**, na raiz do projeto:

```typescript
import { defineConfig } from "prisma/config";

export default defineConfig({
    schema: "prisma/schema.prisma",
    datasource: { url: "file:./dev.db" },
});
```

**Gere o client e crie o banco:**

```bash
npx prisma generate
npx prisma db push
```

**`src/db.ts`**, com o client do Prisma:

```typescript
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from "./generated/prisma/client.js";

export const prisma = new PrismaClient({
    adapter: new PrismaLibSql({ url: "file:./dev.db" }),
});
```

> O `PrismaLibSql` é um driver adapter do próprio Prisma, que o conecta ao banco. Ele não tem relação com o adapter do VSRepository, que conecta o repository ao Prisma.

**`src/user.repository.ts`**, com o repository:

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

**`src/index.ts`**, usando o repository:

```typescript
import { prisma } from "./db.js";
import { userRepository } from "./user.repository.js";

const usuario = await userRepository.save({ name: "Maria", email: "maria@email.com" });
console.log("Salvo:", usuario.name);

const encontrado = await userRepository.findOneByEmail("maria@email.com");
console.log("Encontrado pelo e-mail:", encontrado?.name);

const ativos = await userRepository.find({ active: true, name: { startsWith: "Mar" } });
console.log("Usuários ativos:", ativos.length);

await userRepository.patch(usuario.id, { name: "Maria Silva" });
console.log("Renomeado:", (await userRepository.getOrThrow(usuario.id)).name);

await userRepository.remove(usuario.id);
console.log("Total depois de remover:", await userRepository.count());

await prisma.$disconnect();
```

Agora [rode o projeto](#rode-o-projeto).

### Opção B: MikroORM 7

**Instale os pacotes:**

```bash
npm i vsrepo@dev @vsrepo/mikro-orm-adapter@dev reflect-metadata @mikro-orm/core@7 @mikro-orm/decorators@7 @mikro-orm/libsql@7
```

> [!IMPORTANT]
> Mantenha a tag `@dev`: a v3 do VSRepository ainda está em desenvolvimento e, sem a tag, o npm instala a v2, que tem uma API diferente.

**`src/user.entity.ts`**, com a entidade:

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

Os decorators vêm de `@mikro-orm/decorators/legacy`, que são os que funcionam com `experimentalDecorators`.

**`src/db.ts`**, com a instância do MikroORM:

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

**`src/user.repository.ts`**, com o repository:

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

**`src/index.ts`**, usando o repository:

```typescript
import { RequestContext } from "@mikro-orm/core";
import { orm } from "./db.js";
import { userRepository } from "./user.repository.js";

await orm.schema.update(); // cria as tabelas; em produção, use migrations

await RequestContext.create(orm.em, async () => {
    const usuario = await userRepository.save({ name: "Maria", email: "maria@email.com" });
    console.log("Salvo:", usuario.name);

    const encontrado = await userRepository.findOneByEmail("maria@email.com");
    console.log("Encontrado pelo e-mail:", encontrado?.name);

    const ativos = await userRepository.find({ active: true, name: { startsWith: "Mar" } });
    console.log("Usuários ativos:", ativos.length);

    await userRepository.patch(usuario.id, { name: "Maria Silva" });
    console.log("Renomeado:", (await userRepository.getOrThrow(usuario.id)).name);

    await userRepository.remove(usuario.id);
    console.log("Total depois de remover:", await userRepository.count());
});

await orm.close();
```

O MikroORM exige um contexto para cada unidade de trabalho, e é isso que o `RequestContext.create()` faz aqui. Em uma aplicação web, um middleware cria um por requisição.

### Rode o projeto

É igual para as duas opções:

```bash
npx tsc
node dist/index.js
```

A saída:

```text
Salvo: Maria
Encontrado pelo e-mail: Maria
Usuários ativos: 1
Renomeado: Maria Silva
Total depois de remover: 0
```

Se você usa Git, coloque `node_modules`, `dist`, `dev.db` e, com o Prisma, `src/generated` no `.gitignore`.

## 3. Entenda o repository

O repository das duas opções tem as mesmas três partes:

- **Os generics**, em `VSRepository<User, string, OrmTypes>`: o tipo da entidade, o tipo da chave primária dela e os tipos do seu ORM. O terceiro é opcional, mas sem ele a transação, as options `db` e `adapterOptions` e o `getDbClient()` são tipados como `any`.
- **O adapter**, passado para o `super()`: ele traduz as chamadas do repository para o seu ORM.
- **Os métodos dinâmicos**: o `findOneByEmail` não tem corpo, porque o VSRepository o cria a partir do nome.

> [!IMPORTANT]
> Não remova o `declare` de um método dinâmico. Sem ele, o TypeScript cria o campo com o valor `undefined`, o que sobrescreve o método que o VSRepository criou.

Métodos como `save`, `find`, `patch` e `remove` já vêm prontos no repository: são os [métodos base](./base-methods.pt-BR.md#métodos-base).

## Problemas comuns

| O que aparece                                                            | Causa e solução                                                                                                |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `TS1206: Decorators are not valid here`                                  | Falta o `experimentalDecorators` no `tsconfig.json`.                                                           |
| `TS2835: Relative import paths need explicit file extensions`            | Coloque `.js` no fim do import relativo.                                                                       |
| `userRepository.findOneByEmail is not a function`                        | Falta o `declare` no método dinâmico.                                                                          |
| `Invalid dynamic method(s)... Did you mean 'email'?`                     | O nome do método tem um campo que não existe na entidade. A mensagem sugere o mais parecido.                   |
| `UNIQUE_CONSTRAINT_VIOLATION`                                            | Uma execução anterior parou no meio e deixou o registro no banco. Apague o `dev.db` e crie as tabelas de novo. |
| Prisma: `Cannot find module './generated/prisma/client.js'`              | Rode `npx prisma generate`.                                                                                    |
| Prisma: um erro dizendo que o `ignoreCase` não é suportado               | O Prisma não tem esse recurso no SQLite. Veja as [limitações do adapter][prisma-limitations].                  |
| MikroORM: `Using global EntityManager instance methods... is disallowed` | A chamada está fora de um `RequestContext`.                                                                    |
| npm: `packages had install scripts blocked`                              | Versões recentes do npm bloqueiam esses scripts por padrão. Este guia funciona sem eles.                       |

## Um exemplo completo: VSRepoExample

O [VSRepoExample](https://github.com/VSRepository/VSRepoExample) é uma API de livros feita com NestJS e SQLite, com soft-delete, transações, query methods e testes. A mesma API é implementada em quatro branches, para você comparar:

| Branch                                                                          | O que mostra                                          |
| ------------------------------------------------------------------------------- | ----------------------------------------------------- |
| [`raw-prisma`](https://github.com/VSRepository/VSRepoExample/tree/raw-prisma)   | O Prisma usado diretamente nos services.              |
| [`prisma-repo`](https://github.com/VSRepository/VSRepoExample/tree/prisma-repo) | Repositories escritos à mão sobre o Prisma.           |
| [`main`](https://github.com/VSRepository/VSRepoExample/tree/main)               | Os mesmos repositories com o VSRepository, no Prisma. |
| [`mikro-orm`](https://github.com/VSRepository/VSRepoExample/tree/mikro-orm)     | A mesma API com o VSRepository, no MikroORM.          |

## Próximos passos

- [Métodos base](./base-methods.pt-BR.md): tudo o que já vem pronto no repository.
- [Filtros](./where.pt-BR.md): todos os operadores do `where`, como `gte`, `contains` e `OR`.
- [`select` e `relations`](./select-and-relations.pt-BR.md): escolher campos e carregar relações.
- [Métodos dinâmicos](./dynamic-methods.pt-BR.md): os nomes que você pode usar, como `findByNameContains`.
- [Soft-delete](./soft-delete.pt-BR.md): esconder registros em vez de apagá-los.
- [Transações](./transactions.pt-BR.md): várias operações que dão certo ou falham juntas.
- [Tratamento de erros](./error-handling.pt-BR.md): quais erros são lançados e como identificá-los.
- [Configuração](./configuration.pt-BR.md): as options do repository e os padrões globais.
- [Integração com NestJS](./nestjs.pt-BR.md): usar os repositories com injeção de dependência.
- A documentação do seu adapter: [Prisma 7](https://github.com/VSRepository/VSRepoPrisma7Adapter) ou [MikroORM](https://github.com/VSRepository/VSRepoMikroOrmAdapter).

[⬆️ Voltar ao topo](#top)
