<a id="top"></a>

# Métodos base

🇧🇷 Português | [🇺🇸 English](./base-methods.md)

[← Voltar para o Sumário](./README.pt-BR.md)

Disponíveis automaticamente em toda subclasse de `VSRepository`. `where` é um filtro [`VSRepoWhere`](./where.pt-BR.md) — o mesmo usado pelos métodos dinâmicos e pelo query builder. Veja todos os operadores em [Filtros](./where.pt-BR.md). As options do construtor estão em [Configuração](./configuration.pt-BR.md).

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

**Remoção** (permanente — para soft-delete veja [Soft-delete](./soft-delete.pt-BR.md))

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

### Quando nenhum registro é encontrado

| Métodos                                                                                                               | Resultado                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `findOne`, `get`, `merge`, `combine`, `sum`, `average`, `min`, `max`                                                  | `null`                                                                                                          |
| `find`, `updateManyReturning`, `deleteManyReturning` e os outros `*ManyReturning`                                     | `[]`                                                                                                            |
| `count`, `updateMany`, `deleteMany` e os outros `*Many`                                                               | `0`                                                                                                             |
| `exists`, `has`                                                                                                       | `false`                                                                                                         |
| `save`, `upsert`                                                                                                      | Criam o registro.                                                                                               |
| `findOneOrThrow`, `getOrThrow`, `update`, `patch`, `delete`, `remove`, `increment`, `decrement`, `multiply`, `divide` | Lançam um `VSRepoAdapterError` com o código `NOT_FOUND`. Veja [Tratamento de erros](./error-handling.pt-BR.md). |

Com o [soft-delete](./soft-delete.pt-BR.md) habilitado, um registro removido conta como não encontrado por padrão; use o `see` para mudar isso. A exceção é o `save`, que olha só a chave primária e atualiza o registro mesmo que ele esteja removido.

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

| Estratégia | Tipo do campo      | Comportamento                                                                                                                                                                                                                                                                                                                                                    | Options extras                                                                                                                       |
| ---------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `to-one`   | Entidade aninhada  | Mescla o objeto da origem no armazenado em vez de substituí-lo. Com `pk`, substitui o armazenado quando os dois têm valor de `pk` e eles são diferentes (comparados com `===`), em vez de misturar dois registros. Quando não há um armazenado, ou ele é substituído, uma instância de classe da origem é mantida como está.                                     | `pk` (recomendado quando a relação pode apontar para outro registro); `fields` — estratégias da entidade aninhada (padrão: nenhuma). |
| `to-many`  | Array de entidades | Casa os itens das duas listas por `pk`: itens que casam são mesclados, itens só na lista armazenada são mantidos e itens só na lista da origem são adicionados. Itens sem valor de `pk` não podem ser casados: os armazenados são mantidos e os da origem são adicionados.                                                                                       | `pk` (**obrigatório**); `fields` — estratégias de cada item (padrão: nenhuma).                                                       |
| `concat`   | Array de escalares | Concatena a lista armazenada e a da origem. Valores repetidos podem ser descartados com `deduplicate`.                                                                                                                                                                                                                                                           | `whosFirst`: `"target"` (itens armazenados primeiro) ou `"source"`. Padrão: `"target"`. `deduplicate`: `boolean`. Padrão: `false`.   |
| `custom`   | Qualquer campo     | Armazena o que `customFn(target, source)` retornar. Só é chamada quando o valor da origem não é `null` nem `undefined` (esses seguem `nullBehavior`/`undefinedBehavior`), e `target` pode ser `undefined`. `source` é tipado como um `DeepPartial` do campo. É também a única estratégia aceita por campos `CollectionLike` e `ReferenceLike` (wrappers de ORM). | `customFn` (**obrigatório**).                                                                                                        |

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

Se uma relação to-one pode ser trocada por outro registro, configure o `pk` dela. Sem ele, o objeto recebido é sempre mesclado no armazenado, então os campos do registro anterior se misturam com a `pk` do novo:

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

O registro é buscado com o `select`/`relations` das options, então carregue as relações nas quais quer mesclar: sem elas não há com o que casar.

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
