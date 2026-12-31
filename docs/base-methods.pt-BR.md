<a id="top"></a>

# Métodos base, configuração & soft-delete

🇧🇷 Português | [🇺🇸 English](./base-methods.md)

[← Voltar para o Sumário](./README.pt-BR.md)

## Config do construtor

`VSRepoConfig<Entity, PKType>`, passadas para `super(...)` dentro do construtor do seu repository:

| Option                   | Tipo                            | Descrição                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------ | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `adapter`                | `VSRepoAdapter<Entity>`         | **Obrigatória.** A instância do adapter que traduz as chamadas do repository em chamadas ao ORM/banco subjacente.                                                                                                                                                                                                                                                                                                                    |
| `pkName`                 | `KeysOfType<Entity, PKType>`    | Opcional. Nome do campo que representa a chave primária da entidade. Quando omitida, o repository usa o `getPkName()` do adapter. Se o adapter também não o implementar, o construtor lança um `VSRepoError`.                                                                                                                                                                                                                        |
| `defaultOrdering`        | `Ordering<Entity>`              | Opcional. Ordenação padrão aplicada automaticamente às queries que aceitam `order`, a menos que seja sobrescrita na chamada.                                                                                                                                                                                                                                                                                                         |
| `logLevel`               | `VSLogLevel`                    | Opcional. Severidade mínima impressa pelo logger interno. O padrão é `VSLogLevel.WARN`; use `VSLogLevel.NONE` para desativar os logs por completo.                                                                                                                                                                                                                                                                                   |
| `lazyDynamicMethods`     | `boolean`                       | Opcional. O padrão é `false`. Quando `true`, adia a resolução dos métodos `@DynamicMethod`/`@QueryMethod` — o próprio repository precisa chamar `resolveDynamicMethods()` manualmente depois. Veja [Resolução lazy dos métodos dinâmicos](./dynamic-methods.pt-BR.md#resolução-lazy-dos-métodos-dinâmicos).                                                                                                                          |
| `vsPlaceholders`         | `boolean`                       | Opcional. O padrão é `true`. Strings SQL cruas passadas para `query()` e `@QueryMethod` usam os placeholders próprios do VSRepository (`?1`, `?2`, ...) em vez da sintaxe nativa do seu adapter. Passe `false` para escrever a sintaxe nativa. Veja [Placeholders agnósticos com `vsPlaceholders`](./query-methods.pt-BR.md#placeholders-agnósticos-com-vsplaceholders).                                                             |
| `validateDynamicMethods` | `boolean \| "warn"`             | Opcional. O padrão é `true`. Valida os nomes de campos dos métodos dinâmicos com a entidade (via `getEntityFields()` do adapter) quando eles são resolvidos: `true` lança listando todos os problemas, `"warn"` apenas loga (mas, como o `true`, ainda lança se o adapter não implementar `getEntityFields()`) e `false` desabilita. Veja [Validação dos nomes de campos](./dynamic-methods.pt-BR.md#validação-dos-nomes-de-campos). |
| `mergeConfig`            | `MergeConfig<Entity>`           | Opcional. Configuração padrão usada pelo `merge()`/`combine()`, mesclada sobre a global; uma chamada pode sobrescrever partes dela com `options.mergeConfig`. Veja [Mesclando registros com `merge`](#mesclando-registros-com-merge).                                                                                                                                                                                                |
| `relationsConfig`        | `VSRepoRelationsConfig<Entity>` | Opcional. Comportamento padrão das relations da entidade quando são carregadas ou usadas como filtro, como esconder registros relacionados com soft-delete. Veja [Soft-delete nas relations carregadas](#soft-delete-nas-relations-carregadas).                                                                                                                                                                                      |
| `registerEntity`         | `boolean`                       | Opcional. O padrão é `true`. Se este repository representa a sua entidade no contexto, para que outros repositories consigam aplicar o soft-delete a ela quando a carregam como relation. Veja [Entidades registradas](#entidades-registradas).                                                                                                                                                                                      |
| `contextName`            | `string`                        | Opcional. Nome do contexto ao qual o repository pertence. O padrão é o contexto do adapter, ou o contexto padrão se ele não tiver um. Veja [Contextos](#contextos).                                                                                                                                                                                                                                                                  |

### Configuração global

`VSRepository.setGlobalConfig()` define padrões compartilhados por todos os repositories. A config de cada repository têm precedência, e só os repositories criados **depois** da chamada são afetados — então chame uma vez na inicialização, antes de instanciar qualquer repository:

```typescript
VSRepository.setGlobalConfig({
    logLevel: VSLogLevel.INFO,
    softDeleteField: "deletedAt",
    vsPlaceholders: true,
    validateDynamicMethods: true,
    lazyDynamicMethods: false,
    mergeConfig: { nullBehavior: "ignore" },
});
```

| Campo                    | Descrição                                                                                                                                                                                                       |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `softDeleteField`        | Campo de soft-delete usado pelo `@EnableSoftDelete()` quando ele não especifica um próprio.                                                                                                                     |
| `logLevel`               | Padrão da option `logLevel`.                                                                                                                                                                                    |
| `lazyDynamicMethods`     | Padrão da option `lazyDynamicMethods`.                                                                                                                                                                          |
| `vsPlaceholders`         | Padrão da option `vsPlaceholders`.                                                                                                                                                                              |
| `validateDynamicMethods` | Padrão da option `validateDynamicMethods`.                                                                                                                                                                      |
| `mergeConfig`            | Padrão de `undefinedBehavior` e `nullBehavior` do `merge()`/`combine()`. As configs do repository e da chamada são mescladas sobre ele, veja [Mesclando registros com `merge`](#mesclando-registros-com-merge). |

#### Contextos

Cada contexto tem a sua própria configuração global e as suas próprias [entidades registradas](#entidades-registradas), então uma aplicação com vários bancos consegue mantê-los separados. Passe o nome do contexto como segundo argumento do `setGlobalConfig()` e defina o `contextName` dos repositories dele:

```typescript
VSRepository.setGlobalConfig({ softDeleteField: "deletedAt" }); // contexto padrão
VSRepository.setGlobalConfig({ softDeleteField: "removed_at" }, "analytics"); // contexto "analytics"

class EventRepository extends VSRepository<Event, string> {
    constructor() {
        super({ adapter, contextName: "analytics" });
    }
}
```

Os contextos não herdam uns dos outros: um repository de `"analytics"` ignora a configuração global do contexto padrão. O `contextName` pode ser omitido se o adapter já informar o contexto dele.

---

## Métodos base

Disponíveis automaticamente em toda subclasse de `VSRepository`. `where` é um filtro [`VSRepoWhere`](./where.pt-BR.md) — o mesmo usado pelos métodos dinâmicos e pelo query builder. Veja todos os operadores em [Filtros](./where.pt-BR.md).

**Leitura**

| Método                             | Descrição                                                                                                                                     |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `find(where?, options?)`           | Retorna todos os registros que baterem em `where` (todos, se omitido); aceita `pagination` e `order` em `options`.                            |
| `findAndCount(where?, options?)`   | O mesmo que `find`, mas também retorna o total de registros que baterem — veja [Buscando registros e o total](#buscando-registros-e-o-total). |
| `findOne(where?, options?)`        | Retorna o primeiro registro que bater em `where`, ou `null`.                                                                                  |
| `findOneOrThrow(where?, options?)` | O mesmo que `findOne`, mas lança um erro se nada bater.                                                                                       |
| `get(id, options?)`                | Busca um registro pela chave primária, ou `null`.                                                                                             |
| `getOrThrow(id, options?)`         | Busca um registro pela chave primária, lançando um erro se não encontrar.                                                                     |
| `count(where?, options?)`          | Conta os registros que baterem em `where` (todos, se omitido).                                                                                |
| `exists(where?, options?)`         | Verifica se pelo menos um registro bate em `where`, retornando `boolean`.                                                                     |
| `has(id, options?)`                | Verifica se existe um registro com a chave primária informada, retornando `boolean`.                                                          |

**Escrita**

| Método                                      | Descrição                                                                                                                                                                                                                           |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `create(obj, options?)`                     | Cria um registro e o retorna.                                                                                                                                                                                                       |
| `createMany(objs, options?)`                | Cria vários registros de uma vez, retornando quantos registros foram afetados, como `number`. Passe `ignoreConflicts: true` para pular linhas que violem uma unique.                                                                |
| `createManyReturning(objs, options?)`       | O mesmo que `createMany`, mas retorna os registros criados.                                                                                                                                                                         |
| `save(obj \| objs, options?)`               | Cria ou atualiza (upsert) um registro — ou, recebendo um array, vários registros em uma única chamada.                                                                                                                              |
| `upsert(where, create, update, options?)`   | Atualiza o registro que bater em `where` com `update`, ou o cria com `create` se nenhum bater.                                                                                                                                      |
| `update(where, obj, options?)`              | Atualiza o registro que bater em `where` e o retorna.                                                                                                                                                                               |
| `updateMany(where, obj, options?)`          | Atualiza todos os registros que baterem em `where`, retornando quantos registros foram afetados.                                                                                                                                    |
| `updateManyReturning(where, obj, options?)` | O mesmo que `updateMany`, mas retorna os registros atualizados.                                                                                                                                                                     |
| `patch(id, obj, options?)`                  | O mesmo que `update`, pela chave primária.                                                                                                                                                                                          |
| `merge(where, obj, options?)`               | Busca o registro que bate em `where` e o retorna com um merge profundo, em memória, com o objeto informado — **não** persiste nada; `null` se nenhum bater. Veja [Mesclando registros com `merge`](#mesclando-registros-com-merge). |
| `combine(id, obj, options?)`                | O mesmo que `merge`, mas busca o registro pela chave primária em vez de um `where` — `null` se nenhum bater. Veja [Mesclando registros com `merge`](#mesclando-registros-com-merge).                                                |

**Remoção** (permanente — para soft-delete veja [abaixo](#soft-delete))

| Método                                 | Descrição                                                                                                      |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `delete(where, options?)`              | Deleta permanentemente o registro que bater em `where` e o retorna.                                            |
| `remove(id, options?)`                 | O mesmo que `delete`, pela chave primária.                                                                     |
| `deleteMany(where, options?)`          | Deleta permanentemente todos os registros que baterem em `where`, retornando quantos registros foram afetados. |
| `deleteManyReturning(where, options?)` | O mesmo que `deleteMany`, mas retorna os registros deletados.                                                  |

**Operações numéricas** — veja [Métodos atômicos e de agregação](#métodos-atômicos-e-de-agregação)

| Método                                                                                                                                  | Descrição                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `increment(field, value, where, options?)`                                                                                              | Soma `value` a um campo numérico do registro que bater em `where`, de forma atômica.                            |
| `decrement(field, value, where, options?)`                                                                                              | Subtrai `value` de um campo numérico de forma atômica.                                                          |
| `multiply(field, value, where, options?)`                                                                                               | Multiplica um campo numérico por `value` de forma atômica.                                                      |
| `divide(field, value, where, options?)`                                                                                                 | Divide um campo numérico por `value` de forma atômica.                                                          |
| `incrementMany` / `decrementMany` / `multiplyMany` / `divideMany` `(field, value, where, options?)`                                     | O mesmo que acima, para todos os registros que baterem em `where`, retornando quantos registros foram afetados. |
| `incrementManyReturning` / `decrementManyReturning` / `multiplyManyReturning` / `divideManyReturning` `(field, value, where, options?)` | O mesmo que os métodos `*Many`, mas retornam os registros atualizados.                                          |
| `sum(field, where?, options?)`                                                                                                          | Soma um campo numérico em todos os registros que baterem no filtro; `null` se nenhum bater.                     |
| `average(field, where?, options?)`                                                                                                      | Média aritmética de um campo numérico; `null` se nenhum bater.                                                  |
| `min(field, where?, options?)`                                                                                                          | Valor mínimo de um campo numérico; `null` se nenhum bater.                                                      |
| `max(field, where?, options?)`                                                                                                          | Valor máximo de um campo numérico; `null` se nenhum bater.                                                      |

**Infraestrutura**

| Método                       | Descrição                                                                                                                                                                                                   |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `transaction(fn, options?)`  | Executa `fn` dentro de uma transação nativa do ORM.                                                                                                                                                         |
| `getDbClient()`              | Retorna a instância do client do ORM.                                                                                                                                                                       |
| `getAdapter()`               | Retorna o adapter, opcionalmente tipado como uma classe de adapter específica (`getAdapter<MyAdapter>()`).                                                                                                  |
| `query<T>(query, options?)`  | Executa uma instrução SQL crua diretamente no banco — aceita uma string simples ou um fragmento `VSql`. Veja [Queries raw pontuais com `query()`](./query-methods.pt-BR.md#queries-raw-pontuais-com-query). |
| `createQueryBuilder(db?)`    | Cria um [query builder](./query-builder.pt-BR.md#query-builder) fluente para queries montadas em tempo de execução.                                                                                         |
| `createRawQueryBuilder(db?)` | Cria um [raw query builder](./raw-query-builder.pt-BR.md#raw-query-builder) fluente para queries `SELECT` escritas à mão.                                                                                   |

```typescript
const active = await userRepository.find({ active: true }, { order: { name: "asc" }, pagination: { limit: 20 } });
const user = await userRepository.findOne({ email: "joao@email.com" });

await userRepository.create({ name: "Maria", email: "maria@email.com" });
await userRepository.save([{ name: "Ana" }, { name: "Bia" }]); // vários registros em uma chamada
await userRepository.update({ email: "maria@email.com" }, { active: false });
await userRepository.deleteMany({ active: false });
```

### Buscando registros e o total

`findAndCount(where?, options?)` busca os registros que baterem em `where` **e** o total de registros que batem, em uma única chamada — a base de uma listagem paginada. Ele resolve para um [`PaginatedResult`](./utility-types.pt-BR.md): `{ result: Entity[]; count: number }`.

- `result` respeita `order`, `pagination` e o `defaultOrdering` do repository (como o `find`).
- `count` ignora `order` e `pagination` de propósito: é o total de registros que batem em `where`, para você calcular o número de páginas.
- As duas queries usam o mesmo `where` já resolvido (incluindo o filtro de soft-delete/`see`), o mesmo `db` e o mesmo `adapterOptions`, e rodam uma após a outra.

```typescript
const pageSize = 20;

const { result, count } = await userRepository.findAndCount(
    { active: true },
    { order: { createdAt: "desc" }, pagination: { limit: pageSize, offset: 40 } },
);

const totalPages = Math.ceil(count / pageSize);
```

A mesma operação existe como [método dinâmico](./dynamic-methods.pt-BR.md#prefixos-disponíveis) (`findAndCountBy`, `findAndCountWhere`) e, para queries montadas em tempo de execução, como [`getResultAndCount()`](./query-builder.pt-BR.md#paginação-com-getresultandcount) no query builder.

### Mesclando registros com `merge`

`merge(where, obj, options?)` busca o registro que bate em `where` e o combina, **em memória**, com `obj`. Nada é persistido — passe o resultado para `save` ou `patch` para gravá-lo. O `defaultOrdering` é aplicado, a menos que `options.order` seja informado, o que importa quando mais de um registro bate.

`combine(id, obj, options?)` é a versão por chave primária: busca o registro pelo `id` em vez de um `where` e, fora isso, se comporta exatamente como o `merge`.

```typescript
const user = await userRepository.combine(1, { name: "Maria" });
```

Sem nenhuma configuração, cada campo de `obj` sobrescreve o armazenado: objetos aninhados e arrays são **substituídos**, não mesclados; valores `undefined` são ignorados; e valores `null` são escritos. O registro buscado é o que é alterado e retornado, e o `obj` não é modificado, exceto as instâncias de classe dentro dele: elas nunca são copiadas, então a que vem primeiro em uma lista `to-many` com a `pk` repetida recebe os valores das seguintes.

Para mudar isso, passe um [`MergeConfig`](./utility-types.pt-BR.md). Ele pode ser definido em três níveis, cada um **mesclado** sobre o anterior (uma propriedade definida em um nível mais específico vence, e as que ele não define são herdadas):

1. Globalmente, com `VSRepository.setGlobalConfig({ mergeConfig })` — só `undefinedBehavior` e `nullBehavior`, já que `fields` depende da entidade. Só os repositories criados **depois** da chamada são afetados.
2. Na config do construtor do repository (`mergeConfig`, para todas as chamadas daquele repository).
3. Nas options do método (`options.mergeConfig`, só para aquela chamada).

A mesclagem é profunda, então as entradas de `fields` de níveis diferentes também são combinadas: um campo configurado no repository e outro configurado na chamada valem os dois. Se o mesmo campo é configurado em dois níveis, as propriedades dele são mescladas.

```typescript
VSRepository.setGlobalConfig({ mergeConfig: { nullBehavior: "ignore" } });

class UserRepository extends VSRepository<User, string> {
    constructor() {
        super({
            adapter,
            mergeConfig: { fields: { tags: { strategy: "concat" } } }, // nullBehavior: "ignore" é herdado
        });
    }
}

// `nullBehavior` é "ignore" (global), `tags` é concatenado (repository) e `undefinedBehavior` é "keep" (chamada)
await userRepository.merge({ id: "1" }, obj, { mergeConfig: { undefinedBehavior: "keep" } });
```

| Campo               | Padrão     | Descrição                                                                                                                                                                                      |
| ------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `undefinedBehavior` | `"ignore"` | `"ignore"` ignora campos da origem com valor `undefined`, mantendo o valor armazenado; `"keep"` escreve o `undefined`.                                                                         |
| `nullBehavior`      | `"keep"`   | `"keep"` escreve campos da origem com valor `null`; `"ignore"` os ignora, mantendo o valor armazenado.                                                                                         |
| `fields`            | nenhum     | Estratégias por campo, pelo nome do campo. Campos não listados são sobrescritos pelo valor da origem. `undefinedBehavior` e `nullBehavior` também valem para as entidades aninhadas mescladas. |

Cada entrada de `fields` escolhe uma `strategy`. Só são aceitas as estratégias que combinam com o tipo do campo:

| Estratégia | Tipo do campo      | Comportamento                                                                                                                                                                                                                                                                                                                                                    | Options extras                                                                                                                        |
| ---------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `to-one`   | Entidade aninhada  | Mescla o objeto da origem no armazenado em vez de substituí-lo. Com `pk`, substitui o armazenado quando os dois têm valor de `pk` e eles são diferentes (comparados com `===`), em vez de misturar dois registros. Quando não há um armazenado, ou ele é substituído, uma instância de classe da origem é mantida como está.                                     | `pk` (recomendado quando a relation pode apontar para outro registro); `fields` — estratégias da entidade aninhada (padrão: nenhuma). |
| `to-many`  | Array de entidades | Casa os itens das duas listas por `pk`: itens que casam são mesclados, itens só na lista armazenada são mantidos e itens só na lista da origem são adicionados. Itens sem valor de `pk` não podem ser casados: os armazenados são mantidos e os da origem são adicionados.                                                                                       | `pk` (**obrigatório**); `fields` — estratégias de cada item (padrão: nenhuma).                                                        |
| `concat`   | Array de escalares | Concatena a lista armazenada e a da origem. Valores repetidos podem ser descartados com `deduplicate`.                                                                                                                                                                                                                                                           | `whosFirst`: `"target"` (itens armazenados primeiro) ou `"source"`. Padrão: `"target"`. `deduplicate`: `boolean`. Padrão: `false`.    |
| `custom`   | Qualquer campo     | Armazena o que `customFn(target, source)` retornar. Só é chamada quando o valor da origem não é `null` nem `undefined` (esses seguem `nullBehavior`/`undefinedBehavior`), e `target` pode ser `undefined`. `source` é tipado como um `DeepPartial` do campo. É também a única estratégia aceita por campos `CollectionLike` e `ReferenceLike` (wrappers de ORM). | `customFn` (**obrigatório**).                                                                                                         |

```typescript
const user = await userRepository.merge(
    { id: 1 },
    { name: "Maria", tags: ["admin"], address: { city: "Recife" }, posts: [{ id: 2, title: "Editado" }] },
    {
        relations: { address: true, posts: true },
        mergeConfig: {
            nullBehavior: "ignore",
            fields: {
                tags: { strategy: "concat", whosFirst: "source" },
                address: { strategy: "to-one" },
                posts: { strategy: "to-many", pk: "id" },
            },
        },
    },
);

if (user) await userRepository.save(user);
```

Se uma relation to-one pode ser trocada por outro registro, configure o `pk` dela. Sem ele, o objeto recebido é sempre mesclado no armazenado, então os campos do registro anterior se misturam com a `pk` do novo:

```typescript
// `author` armazenado: { id: 1, name: "Ana" }; `author` recebido: { id: 2 }
{ author: { strategy: "to-one" } }; // { id: 2, name: "Ana" }
{ author: { strategy: "to-one", pk: "id" } }; // { id: 2 }
```

Por padrão, o `concat` mantém todos os valores, inclusive os repetidos. Com `deduplicate: true`, a lista concatenada perde os valores repetidos: só a primeira ocorrência de cada valor é mantida, incluindo repetições que já existiam dentro da lista armazenada ou dentro da lista da origem. Como a primeira ocorrência vence, o `whosFirst` também decide em que posição cada valor mantido fica.

```typescript
// `tags` armazenadas: ["a", "b"]; `tags` recebidas: ["a", "c"]
{ tags: { strategy: "concat" } }; // ["a", "b", "a", "c"]
{ tags: { strategy: "concat", deduplicate: true } }; // ["a", "b", "c"]
{ tags: { strategy: "concat", whosFirst: "source", deduplicate: true } }; // ["a", "c", "b"]
```

O registro é buscado com o `select`/`relations` das options, então carregue as relations nas quais quer mesclar: sem elas não há com o que casar.

### Options dos métodos

A maioria dos métodos aceita um objeto de options como último argumento, com um formato que depende do método:

| Tipo                                      | Campos                                                                                                         | Usado por                                                                                                                                                                                                             |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MethodOptions<Entity, OrmTypes>`         | `select`, `relations`, `relationsOptions`, `see`, `db`, `pagination`, `order`, `adapterOptions`                | `find`, `findAndCount`, `findOne`, `findOneOrThrow`, `get`, `getOrThrow` — os métodos de leitura, que também aplicam o `defaultOrdering` a menos que `order` seja passado.                                            |
| `SimpleMethodOptions<Entity, OrmTypes>`   | `select`, `relations`, `relationsOptions`, `see`, `db`, `adapterOptions`                                       | Métodos que retornam uma `Entity` — `save`, `create`, `update`, `patch`, `upsert`, `delete`, `remove`, `increment`, ..., os métodos `*Returning` e os métodos de soft-delete de um registro.                          |
| `MergeOptions<Entity, OrmTypes>`          | `select`, `relations`, `relationsOptions`, `see`, `db`, `pagination`, `order`, `adapterOptions`, `mergeConfig` | `merge`, `combine` — as mesmas options de busca do `MethodOptions`, mais `mergeConfig`.                                                                                                                               |
| `RestrictMethodOptions<Entity, OrmTypes>` | `see`, `relationsOptions`, `db`, `adapterOptions`                                                              | Métodos que não retornam uma `Entity` moldada — `count`, `exists`, `has`, `createMany`, `updateMany`, `deleteMany`, `sum`, `average`, `min`, `max`, os métodos numéricos `*Many` e os métodos de soft-delete em lote. |

`createMany` e `createManyReturning` também aceitam `ignoreConflicts`. `transaction`, `query` e `getDbClient` aceitam suas próprias options ou nenhuma (`transaction` e `query` também aceitam `adapterOptions`).

#### `adapterOptions`

Todos os tipos de options acima aceitam `adapterOptions`: options específicas do ORM que o core não interpreta e repassa intactas ao método do adapter por trás da chamada (por exemplo, um lock mode ou uma estratégia de carregamento). O que ele aceita é definido pelo **adapter que você usa**, que declara o tipo pelo campo `adapterOptions` do seu `OrmTypes` e documenta cada campo — confira o README dele.

```typescript
await bookRepository.findOne({ id: 1 }, { adapterOptions: { lockMode: "optimistic", lockVersion: 3 } });
```

- O tipo vem do terceiro generic do repository (`VSRepository<Entity, PKType, OrmTypes>`). Sem ele, `adapterOptions` é `any`.
- É um único objeto compartilhado por todos os métodos: a documentação do adapter diz quais campos cada método respeita, e um campo que não se aplica a um método é ignorado por ele.

---

## Soft-delete

O soft-delete é um conceito **nativo e de primeira classe**, habilitado por repository com o decorator de classe `@EnableSoftDelete`. Passe o campo (data, nullable) que marca um registro como removido:

```typescript
@EnableSoftDelete("deletedAt")
class UserRepository extends VSRepository<User, string> {
    constructor() {
        super({ adapter });
    }
}
```

Se o campo é o mesmo em todos os seus repositories, defina-o uma vez com `VSRepository.setGlobalConfig({ softDeleteField: "deletedAt" })` e use `@EnableSoftDelete()` sem argumento. Habilitar o soft-delete sem um campo — no decorator ou globalmente — faz o construtor lançar um `VSRepoError`.

> [!WARNING]
>
> Se o seu ORM tem um soft-delete nativo, escolha um único para cada entidade: o nativo ou o do VSRepository. Misturar os dois pode resultar em um comportamento inesperado: um filtro que o ORM adicione por conta própria (como o do `@DeleteDateColumn` do TypeORM) esconderia os registros removidos mesmo com `see: "all"`, e quebraria o `restore`.

Isso libera oito métodos extras:

| Método                                     | Efeito                                                              |
| ------------------------------------------ | ------------------------------------------------------------------- |
| `softDelete(where, options?)`              | Define `deletedAt` para a data atual no registro que bater.         |
| `softRemove(id, options?)`                 | O mesmo que `softDelete`, pela chave primária.                      |
| `softDeleteMany(where, options?)`          | O mesmo, em lote — retorna quantos registros foram afetados.        |
| `softDeleteManyReturning(where, options?)` | O mesmo que `softDeleteMany`, mas retorna os registros atualizados. |
| `restore(where, options?)`                 | Volta `deletedAt` para `null` no registro que bater.                |
| `recover(id, options?)`                    | O mesmo que `restore`, pela chave primária.                         |
| `restoreMany(where, options?)`             | O mesmo, em lote — retorna quantos registros foram afetados.        |
| `restoreManyReturning(where, options?)`    | O mesmo que `restoreMany`, mas retorna os registros atualizados.    |

Chamar qualquer um deles num repository sem `@EnableSoftDelete` lança um `VSRepoError`. `delete`, `remove` e os outros métodos de remoção continuam **permanentes**, mesmo com o soft-delete habilitado.

Todos os métodos aceitam uma option `see` que controla a visibilidade de registros com soft-delete — inclusive os oito métodos acima:

```typescript
await userRepository.find({}, { see: "active" }); // padrão — apenas registros não removidos
await userRepository.find({}, { see: "removed" }); // apenas registros com soft-delete
await userRepository.find({}, { see: "all" }); // todos, ignorando o soft-delete
```

O padrão de `see` é `"active"` em todos os métodos, **exceto** nos oito métodos de soft-delete, cujo padrão é `"all"` — assim, por padrão, eles conseguem encontrar o registro independentemente de ele estar ou não já removido (por exemplo, o `restore` precisa encontrar um registro que já está com soft-delete):

```typescript
await userRepository.recover(id); // equivale a { see: "all" } — acha o registro mesmo removido
await userRepository.recover(id, { see: "removed" }); // só restaura se ele estiver com soft-delete
await userRepository.softRemove(id, { see: "active" }); // só remove se ele ainda estiver ativo
```

Isso importa mais nos métodos `*ManyReturning`: por padrão, o `softDeleteManyReturning` também retorna os registros que já estavam removidos, com uma data nova. Passe o `see` para receber só os que a chamada alterou.

### Soft-delete nas relations carregadas

O `see` de uma chamada só vale para os registros do próprio repository. Por padrão, as relations carregadas via `select`/`relations` trazem **todos** os registros relacionados, inclusive os que estão com soft-delete. Para mudar isso, defina o padrão de cada relation com o `relationsConfig`, na config do construtor:

```typescript
@EnableSoftDelete("deletedAt")
class PostRepository extends VSRepository<Post, string> {
    constructor() {
        super({ adapter });
    }
}

class UserRepository extends VSRepository<User, string> {
    constructor() {
        super({ adapter, relationsConfig: { posts: { see: "active" } } });
    }
}

await userRepository.find({}, { relations: { posts: true } }); // só os posts não removidos de cada usuário
```

Uma chamada pode sobrescrevê-lo, ou filtrar uma relation que não está configurada, com o `see` do `relationsOptions`:

```typescript
await userRepository.find({}, { relations: { posts: true }, relationsOptions: { posts: { see: "all" } } });
```

| Campo          | Padrão  | Descrição                                                                                                   |
| -------------- | ------- | ----------------------------------------------------------------------------------------------------------- |
| `see`          | `"all"` | Quais registros relacionados são carregados: `"active"`, `"removed"` ou `"all"`.                            |
| `applyOnMerge` | `false` | Se o `see` também vale para as relations carregadas pelo `merge()` e pelo `combine()`. Veja o aviso abaixo. |

- A precedência é: `see` do `relationsOptions` da chamada, depois `see` do `relationsConfig`, depois `"all"`.
- Relations aninhadas seguem o `relationsConfig` do repository da entidade dona delas: em `{ posts: { comments: true } }`, `comments` segue o `relationsConfig` do `PostRepository`.
- Funciona nos métodos base, nos [métodos dinâmicos](./dynamic-methods.pt-BR.md) e no [query builder](./query-builder.pt-BR.md).
- Só relations to-many e relations to-one que podem ser `null`/`undefined` o aceitam.
- Ele também é a visibilidade padrão dos [filtros de relation](#soft-delete-nos-filtros-de-relation) do `where`.

Com `"active"` ou `"removed"`, o repository da entidade relacionada precisa estar [registrado](#entidades-registradas) no mesmo contexto e ter o `@EnableSoftDelete`. Caso contrário, a chamada que carrega a relation lança um `VSRepoError` do tipo `VSRepoErrorType.RELATIONS`.

> [!WARNING]
>
> O `merge()` e o `combine()` ignoram o `see` do `relationsConfig` por padrão, porque o resultado deles é feito para ser salvo: os registros relacionados escondidos pelo `see` estariam faltando nele, e um adapter que substitui a lista inteira na escrita poderia desconectá-los ou removê-los. Só defina `applyOnMerge: true` se isso não for um problema para a relation. Um `see` passado no `relationsOptions` da chamada sempre prevalece.

> [!WARNING]
>
> Cuidado ao salvar um registro que foi carregado com relations escondidas. Uma relation to-one escondida vem como `null` e um item escondido fica faltando na lista, e o `save()` não consegue diferenciar isso de uma relation que você removeu de propósito. Dependendo do adapter e da configuração dele, os registros escondidos podem ser desconectados ou **removidos permanentemente**. O mesmo vale para relations filtradas com `where`.

Se você não vai alterar a relation, deixe-a fora do que salvar, por exemplo com `patch(id, { name: "Maria" })`. Se vai, veja a próxima seção.

#### Salvando registros com relations escondidas

O `see` só afeta o que é lido: na escrita, o adapter recebe exatamente a relation que você passar. Há três formas de alterar uma relation sem perder os registros escondidos dela. Os exemplos usam `relationsConfig: { posts: { see: "active" } }`.

**1. Faça o merge das alterações antes de salvar.** Use quando os dados vêm de fora, como a requisição de um cliente que só viu os registros ativos. Como o `applyOnMerge` é `false` por padrão, o `merge()` e o `combine()` carregam todos os registros relacionados, e a estratégia `to-many` mantém os que faltam na lista recebida:

```typescript
const merged = await userRepository.combine(
    id,
    { name: "Maria", posts: [{ id: postId, title: "Título novo" }] },
    {
        relations: { posts: true }, // sem isso, os posts armazenados não são carregados
        mergeConfig: { fields: { posts: { strategy: "to-many", pk: "id" } } },
    },
);

if (merged) await userRepository.save(merged);
```

- Sem uma estratégia para o campo, a lista recebida **substitui** a carregada, e os registros escondidos se perdem do mesmo jeito. Veja [Mesclando registros com `merge`](#mesclando-registros-com-merge).
- O `to-many` só atualiza e adiciona: um item que falta na lista recebida não é removido. Para remover um, use uma das outras duas formas.
- Uma relation to-one escondida chega como `null`, o que sobrescreve a armazenada. Deixe o campo de fora, ou passe `nullBehavior: "ignore"`, que ignora todo `null` dos dados recebidos.

**2. Carregue todos os registros relacionados antes de alterar a lista.** Use quando o próprio código edita a lista:

```typescript
const user = await userRepository.getOrThrow(id, {
    relations: { posts: true },
    relationsOptions: { posts: { see: "all" } },
});

user.posts = user.posts.map(post => {...});
await userRepository.save(user);
```

**3. Altere a relation no repository dela.** É a forma mais simples e segura quando você só precisa adicionar, editar ou remover registros relacionados, já que a lista do pai não é gravada:

```typescript
await postRepository.create({ title: "Post novo", authorId: id });
await postRepository.patch(postId, { title: "Título novo" });
await postRepository.softRemove(postId);
```

Para alterar o pai também, faça as duas escritas na mesma [transação](./transactions.pt-BR.md).

#### Entidades registradas

Quando um repository é instanciado, ele registra a sua entidade no seu [contexto](#contextos). É assim que os outros repositories encontram o campo de soft-delete e o `relationsConfig` das entidades que carregam como relations, então o repository da entidade relacionada precisa ser instanciado antes de a query rodar (a ordem entre os repositories não importa).

Uma entidade só pode ser registrada por uma classe de repository por contexto: uma segunda, com outro nome de classe, faz o construtor lançar um `VSRepoError`. Se você tem mais de um repository para a mesma entidade, defina `registerEntity: false` nos outros:

```typescript
class UserReportRepository extends VSRepository<User, string> {
    constructor() {
        super({ adapter, registerEntity: false }); // o UserRepository é quem representa User
    }
}
```

---

### Soft-delete nos filtros de relation

O `see` de uma relation também vale quando ela é usada como filtro, com `_some`, `_every`, `_none`, `_with` e `_without`. Com `relationsConfig: { posts: { see: "active" } }`:

```typescript
await userRepository.find({ posts: { _some: { published: true } } }); // pelo menos um post não removido está publicado
await userRepository.find({ posts: { _every: { published: true } } }); // todo post não removido está publicado
await userRepository.find({ posts: { _none: {} } }); // nenhum post, ou só posts com soft-delete
```

Para dar aos filtros uma visibilidade própria, use o `whereSee`, no `relationsConfig` ou no `relationsOptions` de uma chamada:

```typescript
super({ adapter, relationsConfig: { posts: { see: "active", whereSee: "all" } } });

await userRepository.find(
    { posts: { _some: { published: true } } },
    { relationsOptions: { posts: { whereSee: "all" } } },
);
```

- A precedência é: `whereSee` da chamada, `see` da chamada, `whereSee` do `relationsConfig`, `see` do `relationsConfig` e, por fim, `"all"`.
- Vale para toda operação que recebe um `where`: leituras, escritas, agregações, `softDelete`/`restore`, métodos dinâmicos e query builder. SQL puro não é afetado.
- A relation não precisa ser carregada.
- Relations to-one obrigatórias aceitam `whereSee`, mas não `see`: `relationsConfig: { author: { whereSee: "active" } }`.
- Ele é somado ao filtro, mesmo que o filtro já use o campo de soft-delete: com `"active"`, `{ posts: { _some: { deletedAt: { not: null } } } }` não encontra nada. Use `whereSee: "all"` nessa chamada.
- Filtros aninhados seguem o `relationsConfig` do repository da entidade dona de cada relation.
- Tem as mesmas exigências, e lança o mesmo erro, que o `see` de uma relation carregada.
- O `merge()` o aplica independentemente do `applyOnMerge`, já que ele só afeta qual registro é encontrado.

## Métodos atômicos e de agregação

Toda subclasse de `VSRepository` ganha métodos para trabalhar com campos numéricos, divididos em dois grupos:

**Updates atômicos** — avaliados no servidor contra o valor _atual_ da linha (`UPDATE ... SET field = field + value`), não um read-modify-write feito no client. O registro é selecionado por um `where`:

```typescript
await userRepository.increment("balance", 50, { id: "user-1" }); // balance = balance + 50
await userRepository.decrement("balance", 50, { id: "user-1" }); // balance = balance - 50
await userRepository.multiply("balance", 2, { id: "user-1" }); // balance = balance * 2
await userRepository.divide("balance", 4, { id: "user-1" }); // balance = balance / 4
```

Os quatro retornam a `Entity` atualizada e aceitam `SimpleMethodOptions<Entity, OrmTypes>` (`select`, `relations`, `relationsOptions`, `see`, `db`, `adapterOptions`) como último argumento.

Cada um tem uma variante `*Many` que aplica a operação a **todos** os registros que baterem em `where` e retorna quantos registros foram afetados, aceitando `RestrictMethodOptions<Entity, OrmTypes>` (`see`, `relationsOptions`, `db`, `adapterOptions`):

```typescript
await productRepository.incrementMany("stock", 10, { category: "books" });
await productRepository.multiplyMany("price", 1.1, {}); // todos os produtos ativos
```

Cada variante `*Many` também tem uma versão `*ManyReturning` (`incrementManyReturning`, `decrementManyReturning`, `multiplyManyReturning` e `divideManyReturning`) que retorna os registros atualizados (`Entity[]`) em vez de quantos foram afetados, aceitando `SimpleMethodOptions<Entity, OrmTypes>` como os métodos de registro único:

```typescript
await productRepository.incrementManyReturning("stock", 10, { category: "books" });
await productRepository.multiplyManyReturning("price", 1.1, {}, { select: { id: true, price: true } });
```

**Agregações** — calculadas sobre todos os registros que baterem num `where` (opcional):

```typescript
await userRepository.sum("balance"); // soma do saldo de todos os registros ativos
await userRepository.sum("balance", { active: true }); // ...restrito por um where
await userRepository.average("balance");
await userRepository.min("balance");
await userRepository.max("balance");
```

Os quatro retornam `number | null` — `null` quando nenhum registro bate no filtro, espelhando o comportamento de `SUM()`/`AVG()`/`MIN()`/`MAX()` do SQL, que retornam `NULL` (não `0`) sobre um conjunto vazio. Eles aceitam `RestrictMethodOptions<Entity, OrmTypes>` (apenas `see`, `relationsOptions`, `db` e `adapterOptions` — sem `select`/`relations`, já que o resultado é um número simples, não uma `Entity` moldada).

Os dois grupos respeitam o soft-delete/`see` do mesmo jeito que todo outro método base — `sum("balance")` só soma registros não removidos por padrão; passe `{ see: "all" }` ou `{ see: "removed" }` para mudar isso.

### Quais campos são elegíveis

`field` é restrito a `NumericKeys<Entity>` — chaves cujo valor (ignorando `null`/`undefined`) é um `number`, um `bigint`, ou um objeto `DecimalLike`:

```typescript
type Product = { id: string; name: string; price: Decimal; stock: number | null };

await productRepository.increment("price", new Decimal(10.5), { id }); // ok — Decimal-like
await productRepository.increment("stock", 5, { id }); // ok — campos numéricos nullable são incluídos
await productRepository.increment("name", 1, { id }); // erro de compilação — "name" não é numérico
```

`value` é tipado como `NonNullable<Entity[Field]>` — precisa bater exatamente com o tipo do próprio campo. Um campo `Decimal` espera uma instância de `Decimal`, não um `number`/`string` puro:

```typescript
await productRepository.increment("price", new Decimal(10.5), { id }); // ok
await productRepository.increment("price", 10.5, { id }); // erro de compilação — envolva: new Decimal(10.5)
```

Vale notar que vários ORMs (Drizzle, MikroORM, TypeORM) representam colunas `decimal`/`numeric` como `string` pura por padrão, para evitar perda de precisão de ponto flutuante — um campo `string` **não** satisfaz `NumericKeys<Entity>` de cara. Configure a coluna em modo numérico (ou um transformer) nesses ORMs se quiser que o campo seja utilizável com esses métodos.

[⬆️ Voltar ao topo](#top)
