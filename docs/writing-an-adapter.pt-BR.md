<a id="top"></a>

🇧🇷 Português | [🇺🇸 English](./writing-an-adapter.md)

[← Voltar para o Sumário](./README.pt-BR.md)

# Escrevendo seu próprio adapter

Como o núcleo é agnóstico de ORM e é distribuído sem um adapter embutido, adicionar suporte a um ORM/banco — seja como solução provisória para o seu próprio projeto, seja como candidato a um futuro pacote `@vsrepo/*-adapter` — significa implementar a classe abstrata `VSRepoAdapter<T>`.

## O que você vai implementar

Antes do contrato em si, vale deixar claro **o que um adapter realmente faz**: o escopo dele é bem delimitado, mas isso não significa que o trabalho seja pequeno — dependendo do ORM, escrever um adapter completo pode dar bastante trabalho.

O `VSRepository` é dono de toda a abstração. Dado uma chamada como `userRepository.get("user-1", { relations: { address: true } })`, o repository:

- resolve a primary key em um `VSRepoWhere<T>` (`{ id: "user-1" }`),
- junta o filtro de soft-delete implícito por `@EnableSoftDelete`/`see`,
- loga a operação em `DEBUG`,
- e então chama um método no seu adapter, com o `where` e as options já resolvidos.

Tudo acima é agnóstico de ORM e compartilhado por todos os adapters. O que fica com você é o último passo — e é nele que está a maior parte do esforço: transformar um `VSRepoWhere<T>` mais um `AdapterMethodOptions<T>` em uma leitura ou escrita real contra o seu banco, e transformar o resultado de volta em um `T`. O seu adapter é o **único** código da stack que sabe que o seu ORM existe.

Os tipos que você vai encontrar pelo contrato estão todos documentados em [Tipos utilitários](./utility-types.pt-BR.md):

| Tipo                      | Papel no contrato                                                                                                                         |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `VSRepoWhere<T>`          | O filtro já resolvido. Deve ser convertido para o equivalente do ORM do seu Adapter.                                                      |
| `AdapterMethodOptions<T>` | As options da chamada: `select`, `relations`, `relationsOptions`, `order`, `pagination`, `adapterOptions` e o client ou transação (`db`). |
| `DeepPartial<T>`          | Uma entidade parcial para escritas — uma `DeepPartial` aninhada de uma relação é uma parcial aninhada, não um objeto completo.            |
| `NumericKeys<T>`          | Restringe o argumento `field` dos métodos atômicos/de agregação a colunas numéricas (ou `DecimalLike`).                                   |

## O contrato `VSRepoAdapter`

O contrato é a classe abstrata `VSRepoAdapter<T>`. Esta é a visão geral — as assinaturas exatas e o JSDoc de cada método ficam em [`src/VSRepoAdapter.ts`](https://github.com/VSRepository/VSRepository/blob/main/src/VSRepoAdapter.ts), que é a fonte de verdade do contrato:

| Grupo                     | Métodos                                                                                             | Papel                                                                                                                                                                                                             |
| ------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Infraestrutura            | `runInTransaction`, `getDbClient`, `query`, `getPlaceholder`, `getEntityReference`                  | Transação nativa do ORM, acesso ao client do ORM, execução de SQL raw (usado por `query()`/`@QueryMethod`), a sintaxe de placeholder e o valor que identifica a entidade.                                         |
| Leitura                   | `findOne`, `findOneOrThrow`, `findMany`, `count`, `exists`                                          | Recebem um `VSRepoWhere<T>` e `AdapterMethodOptions<T>` já resolvidos. Os métodos `find*` também recebem `order` e `pagination`.                                                                                  |
| Escrita                   | `save`, `saveMany`, `create`, `createMany`, `createManyReturning`, `upsert`                         | Criação e upsert. `createMany`/`createManyReturning` aceitam `ignoreConflicts`.                                                                                                                                   |
| Atualização e remoção     | `update`, `updateMany`, `updateManyReturning`, `delete`, `deleteMany`, `deleteManyReturning`        | Versões que retornam a entidade, uma lista ou só o número de registros afetados.                                                                                                                                  |
| Atômicos                  | `incrementOne`/`decrementOne`/`multiplyOne`/`divideOne` e suas variantes `*Many` e `*ManyReturning` | Update aritmético avaliado no servidor contra o valor atual da linha, restrito a `NumericKeys<T>`. `*One` retorna a entidade, `*Many` o número de registros afetados e `*ManyReturning` os registros atualizados. |
| Agregações                | `sum`, `average`, `min`, `max`                                                                      | Retornam `number \| null` — `null` quando nenhum registro bate no filtro.                                                                                                                                         |
| Opcional (não `abstract`) | `getPkName?()`                                                                                      | Declara o campo de primary key da entidade para que `pkName` possa ser omitido da config do repository.                                                                                                           |
| Opcional (não `abstract`) | `getEntityFields?()`                                                                                | Retorna os campos escalares e as relações da entidade, para validar os nomes de campos dos métodos dinâmicos (`validateDynamicMethods`) e aplicar o soft-delete às relações carregadas.                           |
| Opcional (não `abstract`) | `getContextName?()`                                                                                 | Retorna o contexto com que o adapter foi configurado, usado pelos repositories que não definem um `contextName`.                                                                                                  |
| Estático opcional         | `setGlobalConfig?(config, contextName?)`                                                            | Configura defaults específicos do adapter compartilhados pelas instâncias. Veja abaixo.                                                                                                                           |
| Estático opcional         | `resetContext?(contextName?)`                                                                       | Descarta o estado estático que a classe do adapter guarda para um contexto. Veja abaixo.                                                                                                                          |
| Estático opcional         | `execInTransaction?(db, fn, options?)`                                                              | Abre uma transação diretamente a partir de um client do banco quando o ORM oferece suporte. Veja abaixo.                                                                                                          |
| Estático opcional         | `detachDbClient?(db)`                                                                               | Retorna um client fora de qualquer transação ativa, para ORMs com contexto de transação implícito. Veja abaixo.                                                                                                   |

`AdapterMethodOptions.relationsOptions` diz ao adapter como carregar as relações pedidas via `select`/`relations`: um objeto indexado pelo campo da relação, em que cada relação pode trazer `where` (em relações to-many e em relações to-one que podem ser `null`/`undefined`), `order` e `pagination` (só em relações to-many) e um `relationsOptions` aninhado para as relações dela. Traduza-o para os argumentos de leitura aninhados do seu ORM (por exemplo, o `include: { posts: { where, orderBy, skip, take } }` do Prisma), tanto no caminho do `select` quanto no do `relations`. O `see` de uma relação nunca chega ao adapter: o core o resolve para dentro do `where` daquela relação, então não há nada a fazer sobre soft-delete aqui. Se o seu ORM não oferecer suporte, lance um `VSRepoAdapterError` com `AdapterErrorCode.NOT_SUPPORTED`, e documente. Veja [Filtrando, ordenando e paginando relações com `relationsOptions`](./select-and-relations.pt-BR.md#filtrando-ordenando-e-paginando-relações-com-relationsoptions).

### Suportando `adapterOptions`

Quem chama pode passar um objeto `adapterOptions` nas options de qualquer método (e em `query()`, `transaction()` e nos query builders). O core nunca o interpreta: ele chega ao seu método como `options.adapterOptions`, em `AdapterMethodOptions`, `AdapterQueryOptions` e `VSRepoTransactionOptions`, tipado como `any` no contrato. Use-o para o que é específico do seu ORM e não tem equivalente genérico (lock modes, estratégias de carregamento, query hints...). Para suportá-lo:

1. Declare o tipo no `OrmTypes` do adapter, para que quem usa o tenha checado por tipos via `VSRepository<Entity, PKType, OrmTypes>`.
2. Leia `options.adapterOptions` nos métodos que o utilizam, e ignore os campos que não se aplicam a um dado método.
3. Documente cada campo no README/JSDoc, dizendo quais métodos o respeitam.

```typescript
export type MyOrmTypes = {
    dbClient: MyClient;
    dbTransaction: MyTransaction;
    adapterOptions?: { lockMode?: "optimistic" | "pessimistic"; lockVersion?: number };
};
```

O `getPkName()` opcional permite que o adapter declare ao repository qual campo é a primary key da entidade. Ao instanciar um `VSRepository`, você pode omitir o `pkName` da config do construtor e ele será lido do `adapter.getPkName()`. Se você omitir e o adapter não implementar o `getPkName()`, o construtor lança um `VSRepoError`.

O `getEntityFields()` opcional retorna a estrutura da entidade em runtime, que o core não conhece (ele só conhece os tipos da entidade). O `VSRepository` o chama uma vez, no construtor, para conferir se os campos presentes nos nomes dos métodos dinâmicos existem (veja [Validação dos nomes de campos](./dynamic-methods.pt-BR.md#validação-dos-nomes-de-campos)) e para descobrir a entidade de cada relação (veja o [`getEntityReference()`](#identificando-a-entidade-com-getentityreference)). Como o `validateDynamicMethods` vem habilitado por padrão, um adapter que não o implementa faz os repositories que têm métodos dinâmicos lançarem um `VSRepoError` explicando como resolver. Ele retorna um `VSRepoEntityFields`:

```typescript
type VSRepoRelationField = {
    entityReference?: unknown; // a entidade relacionada, como o adapter dela retorna no getEntityReference()
    kind?: "to-one" | "to-many";
    scalarFields?: () => readonly string[]; // lazy: evita recursão infinita em relações circulares
};

type VSRepoEntityFields = {
    scalarFields: readonly string[]; // todo campo que não é relação e pode ser filtrado ou ordenado
    relations?: Readonly<Record<string, VSRepoRelationField>>;
};
```

Só `scalarFields` é obrigatório. A validação nunca reporta algo que não consegue provar, então o que o adapter não sabe pode ser omitido: sem `relations` ("desconhecido", o que é diferente de `{}`) as checagens de relações são puladas, sem `kind` a checagem de cardinalidade (`Some`/`Every`/`None` exigem to-many, `With`/`Without` exigem to-one) é pulada, e sem `scalarFields` o campo depois do modificador (`findByAddressWithCity`) não é checado. Sem `entityReference`, o `see` não pode ser aplicado à relação. Objetos embedded são descritos como relações `"to-one"`.

### Identificando a entidade com `getEntityReference()`

O `getEntityReference()` é **obrigatório**: ele retorna um valor que identifica a entidade do adapter, como a classe dela ou o nome do model. O repository se registra sob esse valor, e o `entityReference` de cada relação informada pelo `getEntityFields()` é procurado nesse registro para encontrar o repository da entidade relacionada, que conhece o campo de soft-delete dela (veja [Soft-delete nas relações carregadas](./soft-delete.pt-BR.md#soft-delete-nas-relações-carregadas)).

Os valores são comparados por identidade (como chave de um `Map`), então os dois precisam ser iguais para a mesma entidade, qualquer que seja a instância do adapter: retorne uma string ou a própria classe, nunca um objeto criado a cada chamada.

```typescript
class MyOrmAdapter<T> extends VSRepoAdapter<T> {
    getEntityReference() {
        return this.config.model; // "user"
    }

    getEntityFields() {
        return {
            scalarFields: ["id", "name"],
            relations: { posts: { kind: "to-many" as const, entityReference: "post" } },
        };
    }
}
```

Um adapter que não o implementa faz o construtor dos seus repositories lançar um `VSRepoError`, a menos que eles definam `registerEntity: false`.

### Configuração global e contextos

O hook estático opcional `setGlobalConfig(config, contextName?)` serve para defaults controlados pela implementação do adapter, como client do banco, schema ou configuração de logging. O core não chama esse método automaticamente nem interpreta `config`; o adapter define seu formato e comportamento. Chame-o na classe do adapter antes de criar as instâncias:

```typescript
MyOrmAdapter.setGlobalConfig({ client, schema: "app" });
```

Esse hook é separado do `VSRepository.setGlobalConfig()`, que configura o comportamento do repository, como logging, soft-delete e defaults de merge.

O hook estático opcional `resetContext(contextName?)` descarta tudo o que a classe do adapter guarda para um contexto, incluindo a configuração global dele. Ele só é necessário se a classe guardar mais do que a configuração, como um registro ou um cache por contexto.

As instâncias que já existem devem continuar funcionando, com o estado com que foram criadas. O core não chama esse método automaticamente, nem no `VSRepository.resetContext()`. O `@vsrepo/nestjs` o chama uma vez por aplicação, antes do `setGlobalConfig()`, para que uma aplicação não herde o que uma anterior deixou no mesmo processo.

O `contextName` é o contexto ao qual a configuração se aplica; sem ele, ela vale para o contexto padrão. Um adapter que suporta contextos também deve implementar o `getContextName()` opcional, que retorna o contexto com que a instância foi configurada: o `VSRepository` o usa quando a própria config não tem um `contextName` (veja [Contextos](./configuration.pt-BR.md#contextos)).

Ele também deve aceitar o contexto como um campo `contextName` na config do [construtor](#o-construtor-do-adapter), exatamente com esse nome: o `forFeature()` do `@vsrepo/nestjs` cria os adapters com `new Adapter(dbClient, { ...config, contextName })`. O construtor o usa para escolher a configuração global do contexto, e o `getContextName()` o retorna. O `contextName` é `undefined` no contexto padrão.

### O construtor do adapter

O construtor de um adapter recebe **dois parâmetros**, nesta ordem:

1. **O client do ORM**: o objeto através do qual o adapter fala com o banco — por exemplo, o `PrismaClient` no adapter do Prisma 7, ou o `EntityManager` no adapter do MikroORM.
2. **A configuração do adapter**: qual model/entidade essa instância do adapter trata, mais qualquer opção específica do adapter (nível de log, o nome da chave primária, ...). O formato dela é definido pelo adapter.

Os dois adapters oficiais seguem isso, e o `VSRepository` recebe a instância pela option `adapter`:

```typescript
// Prisma 7: o PrismaClient, depois a config
new Prisma7Adapter(prisma, { modelName: "user", pkName: "id" });

// MikroORM: o EntityManager, depois a config
new MikroOrmAdapter(orm.em, { entity: User });
```

Manter o client separado da configuração permite que um mesmo client seja compartilhado por vários adapters, um por model/entidade, cada um com a sua config. Sobrescreva a propriedade `configType`, que existe apenas para tipagem, com o tipo do **segundo** parâmetro — a configuração, **não** o client:

```typescript
type MyOrmAdapterConfig = { model: string; schema?: string };

class MyOrmAdapter<T> extends VSRepoAdapter<T> {
    declare configType?: MyOrmAdapterConfig;

    constructor(
        private readonly client: MyOrmClient, // 1º parâmetro: o client do ORM
        config: MyOrmAdapterConfig, // 2º parâmetro: a configuração do adapter
    ) {
        super();
        // valide o client e a config aqui
    }
}

new MyOrmAdapter<User>(client, { model: "user" });
```

O hook estático opcional `execInTransaction(db, fn, options)` é para ORMs que conseguem abrir
uma transação diretamente a partir de um client de banco já existente. Exponha-o quando o ORM
oferecer essa operação; caso contrário, o adapter não precisa implementá-lo. Se o `db` já for uma
transação, o hook deve abrir uma transação **aninhada** (um save point) dentro dela, fazendo
rollback só do save point se o `fn` lançar um erro. As `options` dele são o
`VSRepoTransactionOptions` sem o `db`, já que o `db` é o primeiro argumento.

O hook estático opcional `detachDbClient(db)` retorna um client do banco que trabalha fora de qualquer
transação ativa, derivado do `db` (o client raiz ou um client de transação). Ele é destinado a ORMs com
contexto de transação implícito, como o MikroORM, em que o client raiz continua resolvendo para a
transação ativa enquanto há uma aberta (o `em.getContext()` retorna a transação do contexto
assíncrono). O `@vsrepo/nestjs` o usa para abrir uma transação independente (a propagation
`REQUIRES_NEW`) e para rodar código fora da transação ativa (`NOT_SUPPORTED`). Adapters de ORMs sem
esse contexto, como o Prisma, não precisam dele: quando ele falta, o `@vsrepo/nestjs` usa o próprio
client raiz. O client retornado não pode participar de nenhuma transação, deve usar uma conexão própria
ao rodar uma query e não pode enxergar alterações não comitadas da transação ativa. O
`execInTransaction()` que o recebe deve abrir uma transação nova e independente.

O `runInTransaction(fn, options)` recebe o `VSRepoTransactionOptions` intacto, incluindo o `options.db`: quando ele estiver definido, abra a transação nesse client em vez do client do próprio adapter, e quando for uma transação existente, crie uma transação aninhada (um save point) dentro dela, fazendo rollback só do save point se o `fn` lançar um erro. O core nunca preenche o `db`, então ele é `undefined` quando quem chama não o passou.

O `getPlaceholder(index)` é **obrigatório**: ele declara a sintaxe de placeholder que seu banco/driver espera para o N-ésimo (base 0) parâmetro ligado numa query raw — ex.: PostgreSQL retorna `` `$${index + 1}` `` (`$1`, `$2`, ...), enquanto SQLite/MySQL ignoram `index` e sempre retornam `"?"`. É ele que faz as funcionalidades de query parametrizada funcionarem: fragmentos `VSql`, os placeholders próprios do VSRepository (`?1`, `?2`, ... — `vsPlaceholders`, ligado por padrão) e o raw query builder compilam através dele. O core exporta implementações prontas — `getPostgresPlaceholder`, `getSqlitePlaceholder`, `getMySqlPlaceholder`, `getSqlServerPlaceholder`, `getCockroachPlaceholder` e `getVsPlaceholder`. Veja [Query methods](./query-methods.pt-BR.md#fragmentos-parametrizados-com-vsql).

O `VSRepository` nunca fala diretamente com o ORM — ele só chama esses métodos com um `VSRepoWhere<T>` e um `AdapterMethodOptions<T>` já resolvidos. Uma vez que um adapter implemente esse contrato, todo método base, método dinâmico e query method passa a funcionar com ele automaticamente — mas chegar a uma implementação correta e completa exige traduzir com cuidado o comportamento de cada método para o ORM.

Duas regras cobrem os corpos dos métodos:

- **Não reconstrua o filtro — mas traduza.** o `where` já está resolvido e já carrega o filtro de soft-delete. Traduzir a _forma_ dele para o vocabulário do seu ORM é seu trabalho, e é o assunto da próxima seção.
- **Encapsule todo erro do ORM — nunca deixe ele escapar cru.** Qualquer erro lançado pelo ORM/driver precisa ser capturado e relançado como um `VSRepoAdapterError`, com o erro bruto mantido em `originalError` e a falha classificada por um `AdapterErrorCode` (veja [`VSRepoAdapterError` e `AdapterErrorCode`](./error-handling.pt-BR.md#vsrepoadaptererror-e-adaptererrorcode)). Engoli-lo, ou deixar a classe de erro do próprio ORM chegar a quem chama, quebra a garantia de que quem chama nunca depende do formato de erro de um ORM específico:

    ```typescript
    import { VSRepoAdapterError, AdapterErrorCode } from "vsrepo";

    try {
        return await this.orm.user.create({ data: obj });
    } catch (err) {
        throw new VSRepoAdapterError(
            "adapter create falhou",
            mapOrmError(err), // o erro do próprio ORM → um AdapterErrorCode estável
            err, // o erro original, preservado em `originalError`
        );
    }
    ```

Pra implementações completas e funcionais, veja os repositórios externos [`VSRepoPrisma7Adapter`](https://github.com/VSRepository/VSRepoPrisma7Adapter) e [`VSRepoMikroOrmAdapter`](https://github.com/VSRepository/VSRepoMikroOrmAdapter).

## Persistência de relações depende do adapter

O core não sabe persistir relações: um `save`/`create`/`update`/`upsert` com um campo de relação no payload (por exemplo, `{ name: "Ana", address: { city: "Recife" } }`) chega ao adapter exatamente assim, e é o adapter quem decide como transformar isso em escritas no ORM — `create`/`connectOrCreate`/`disconnect` aninhados no Prisma, escritas pela Unit of Work no MikroORM (`em.create`/`em.assign` seguidos de `flush`, com os cascades seguindo o mapeamento da entidade), e assim por diante.

É de grande importância que o seu adapter implemente algo parecido: sem isso, quem usa o adapter precisa persistir cada relação manualmente, item por item, e perde boa parte do ganho do `VSRepository`. Isso **não é obrigatório** — um adapter que repassa o payload ao ORM sem tratar relações continua cumprindo o contrato — mas, se você escolher não implementar, deixe isso explícito na documentação do adapter.

## Traduzindo os argumentos genéricos para o seu ORM

`VSRepoWhere<T>`, por exemplo, é um filtro **genérico e agnóstico de ORM** — não é a sintaxe de query de nenhum ORM específico. O repository o resolve para você; transformá-lo em algo que o seu ORM entenda é tarefa do adapter.

Pegue `{ name: { equals: "Ana", contains: "an", ignoreCase: true }, age: { between: [18, 65] } }`:

```typescript
// Prisma 7 — `equals` sobrevive, `between` se expande, `ignoreCase` vira um mode
{ name: { equals: "Ana", contains: "an", mode: "insensitive" }, age: { gte: 18, lte: 65 } }

// MikroORM — operadores ganham o prefixo `$`, `between` se expande, e `ignoreCase` transforma os filtros de `name` em
// condições extras, `lower(name) = lower('Ana')` e `lower(name) like lower('%an%')`, porque não há um equivalente nativo
{ age: { $gte: 18, $lte: 65 } }
```

Mesma entrada, duas saídas diferentes, e nenhuma das duas é pass-through: `between: [min, max]` precisa virar `gte: min, lte: max` (`$gte`/`$lte` no MikroORM) nos dois, `equals` só mantém o nome no Prisma, e `ignoreCase` é um `mode` nativo no Prisma mas precisa ser emulado com `lower()` no MikroORM. Operadores que já batem com as chaves do seu ORM (`gt`, `gte`, `lt`, `lte`, `in`, `notIn`) _podem_ ser repassados intactos — os que não batem precisam ser reescritos.

O `ignoreCase` vale para todos os operadores de texto do campo, não só para `contains` e `like`: `equals`, `not` (inclusive os operadores dentro dele), `in`, `notIn`, `gt`, `gte`, `lt` e `lte`. Um método dinâmico `findByNameIgnoreCase`, por exemplo, chega ao adapter como `{ name: { equals: "ana", ignoreCase: true } }`.

Os operadores lógicos (`AND`/`OR`/`NOT`) e os de relação (`_some`/`_every`/`_none`/`_with`/`_without`) podem ser aninhados uns nos outros em qualquer profundidade, como em `{ posts: { _every: { OR: [{ published: true }, { author: { _with: { name: "Ana" } } }] } } }`. O filtro de um operador de relação é um `VSRepoWhere` completo, então traduza-o com a mesma função recursiva usada no nível principal.

### Filtros vazios, `null` e soft-delete nativo

Todo adapter precisa dar o mesmo resultado nos casos abaixo, em que os ORMs nem sempre concordam:

| Filtro                          | Resultado                                                                                                 |
| ------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `{}`, ou um campo `undefined`   | Nenhuma restrição.                                                                                        |
| `AND: []`, `NOT: []`, `NOT: {}` | Nenhuma restrição.                                                                                        |
| `OR: []`, `in: []`              | Não bate com nada.                                                                                        |
| `OR: [{}, { age: 10 }]`         | Os itens vazios são ignorados: é o mesmo que `OR: [{ age: 10 }]`. Só com itens vazios, não bate com nada. |
| `_some: {}`, `_with: {}`        | Existe ao menos um registro relacionado.                                                                  |
| `_none: {}`, `_without: {}`     | Não existe nenhum registro relacionado.                                                                   |
| `_every: {}`                    | Nenhuma restrição.                                                                                        |
| `_without: { ... }`             | Também bate com os registros sem a relação.                                                               |

Um operador de relação com `{}` tem um significado próprio, então nunca conta como item vazio: `OR: [{ posts: { _every: {} } }]` bate com todos os registros. Um `OR: []` não bate com nada em qualquer nível, também ao lado de outros filtros, e o `not` nega todos os operadores dele juntos (`not: { gt: 1, lt: 5 }` é `NOT (> 1 AND < 5)`).

As comparações seguem o SQL com `null`: nem `{ age: { not: 10 } }` nem `{ NOT: { age: 10 } }` batem com um registro cujo `age` é `null`. Pelo mesmo motivo, o `_every` não conta como falha um registro relacionado com `null` no campo: `{ posts: { _every: { likes: { gte: 5 } } } }` bate com um usuário que tem um post com `likes: null`. Para exigir um valor, o usuário escreve `{ likes: { gte: 5, not: null } }`.

O mesmo vale para o campo de um registro relacionado to-one: `{ author: { _without: { name: "Bob" } } }` e `{ NOT: { author: { _with: { name: "Bob" } } } }` não batem com um post cujo autor tem `name: null`. A leitura e a escrita precisam dar o mesmo resultado, senão um `deleteMany` apagaria registros que o `findMany` não mostra. Cuidado com o `NOT EXISTS (... name = 'Bob')`, que bate com esse post: coloque a negação dentro da relação (o autor não existe, ou existe e `NOT name = 'Bob'`).

**Escolha um único soft-delete para cada entidade**: o nativo do seu ORM, se ele tiver um, ou o do VSRepository (`@EnableSoftDelete`). Misturar os dois pode resultar em um comportamento inesperado: um filtro que o ORM adicione por conta própria (como o do `@DeleteDateColumn` do TypeORM) esconderia os registros removidos mesmo com `see: "all"`, e quebraria o `restore`. Isso vale também para as relações carregadas e para os filtros de relação.

### Options que o seu ORM não suporta

Quando uma option não puder ser atendida, lance um `VSRepoAdapterError` com `AdapterErrorCode.NOT_SUPPORTED` antes de gravar qualquer coisa, em vez de ignorá-la: quem chamou acharia que ela foi aplicada. São exemplos o `ignoreConflicts` em um banco que não o tem, um `isolationLevel` que o banco não oferece, ou o `timeoutMs` quando o ORM não consegue abortar a transação com segurança. A exceção é o `isolationLevel` de uma transação aninhada, que pode ser ignorado, já que um save point sempre usa o nível da transação externa. Documente toda limitação.

## Logging a partir do seu adapter

O `vsrepo` exporta a mesma classe `VSLogger` usada internamente pelo core, então seu adapter pode logar no mesmo formato/estilo (timestamps, labels de nível coloridos) em vez de implementar o seu próprio:

```typescript
import { VSLogger, VSLogLevel, VSRepoAdapterError, AdapterErrorCode } from "vsrepo";

export class MyOrmAdapter<T> extends VSRepoAdapter<T> {
    private readonly logger = new VSLogger(VSLogLevel.WARN, "MyOrmAdapterLogger");

    async findOne(where: VSRepoWhere<T>, options?: AdapterMethodOptions<T>) {
        try {
            // ... fala com o ORM ...
            return result;
        } catch (err) {
            this.logger.logError("adapter findOne falhou", err);
            throw new VSRepoAdapterError("adapter findOne falhou", AdapterErrorCode.UNKNOWN, err);
        }
    }
}
```

O logger apenas observa a falha; o `VSRepoAdapterError` é o que quem chama realmente recebe, que é o encapsulamento que a regra acima exige.

| Método                                 | Descrição                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------- |
| `new VSLogger(logLevel, name)`         | Cria um logger; `name` prefixa cada linha.                                                  |
| `logDebug/logInfo/logWarn(text, obj?)` | Loga no nível dado se `logLevel` permitir; `obj` é anexado como JSON formatado.             |
| `logError(text, err?)`                 | Loga em `ERROR`; se `err` for uma `Error`, só `name`/`message`/`stack`/`cause` são logados. |
| `getLogLevel()`                        | Retorna o `VSLogLevel` configurado do logger.                                               |

Isso é puramente uma conveniência para autores de adapters — nada no core exige que seu adapter o utilize.

## Publicando um adapter

Um adapter não mora neste repositório, e não precisa ser oficial para ser útil. Existem dois caminhos, e eles são genuinamente diferentes: **publicar o seu** está inteiramente sob o seu controle, enquanto **tornar-se um `@vsrepo/*-adapter` oficial** é um processo com aprovação e critérios mínimos.

### Publicando o seu próprio adapter

Publicar o seu próprio adapter está inteiramente sob o seu controle: escolha o nome e o escopo, hospede onde quiser e lance no seu próprio ritmo.

Esse caminho nunca fecha. Se o adapter se provar depois, você pode pedir que ele seja revisado e promovido a um `@vsrepo/*-adapter` oficial — que é exatamente o que a próxima subseção cobre.

### Tornando-se um adapter oficial

Um adapter oficial é publicado sob o escopo `@vsrepo` no npm, que o projeto controla. Publicar nesse escopo passa pelo _staged publishing_ do npm, então o seu repositório precisa de um workflow que consiga publicar:

- um environment `npm-publish`, que é onde o acesso é concedido e revisado;
- `npm stage publish --tag <dist-tag>`, que faz o stage do release em vez de publicar direto no `latest`; o workflow deriva a dist-tag da tag git (`v1.2.0` → `latest`, `v1.2.0-beta.1` → `beta`).

É o mesmo pipeline que o core usa — veja [`.github/workflows/publish.yml`](https://github.com/VSRepository/VSRepository/blob/main/.github/workflows/publish.yml). O acesso é concedido uma vez que o checklist abaixo passa.

| Requisito              | O que significa                                                                                                                                                                                                        |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contrato completo      | Todos os métodos abstratos de `VSRepoAdapter`, incluindo as operações atômicas (`incrementOne`, `decrementOne`, `multiplyOne`, `divideOne` e suas variantes `*Many`) e as agregações (`sum`, `average`, `min`, `max`). |
| Testes de contrato     | Um client falso mais uma suíte que verifica _quais_ métodos do adapter o repository chama e _com quais argumentos_.                                                                                                    |
| Testes de integração   | **Testes contra um banco real**, exercitando o SQL que o seu adapter realmente gera.                                                                                                                                   |
| Peer dependencies      | O ORM e o core `vsrepo` declarados como `peerDependencies`.                                                                                                                                                            |
| Repositório próprio    | No seu próprio repositório, versionado e lançado de forma independente do core.                                                                                                                                        |
| Dist-tag de maturidade | `latest` quando o adapter estiver pronto para produção; `alpha`/`beta` enquanto não estiver. Nunca publique trabalho em andamento como `latest`.                                                                       |
| Registro               | Um PR adicionando uma linha na tabela oficial em [Status dos adapters](./adapters.pt-BR.md#status-dos-adapters).                                                                                                       |

Para solicitar, abra uma issue com o link do seu repositório e uma nota curta sobre quais versões de ORM você suporta.

Se você quer contribuir **diretamente** com um novo adapter oficial — em vez de manter o seu próprio adapter e pedir a promoção depois — entre em contato pelo e-mail [joaodev.azevedo@outlook.com](mailto:joaodev.azevedo@outlook.com).

[⬆️ Voltar ao topo](#top)
