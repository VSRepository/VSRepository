<a id="top"></a>

🇧🇷 Português | [🇺🇸 English](./dynamic-methods.md)

[← Voltar para o Sumário](./README.pt-BR.md)

# Métodos dinâmicos

Métodos dinâmicos são declarados como um campo `declare` anotado com `@DynamicMethod()`. O comportamento deles — qual método do adapter chamar, quais filtros aplicar e como os argumentos se mapeiam para eles — é inferido inteiramente a partir do **nome** do campo.

```typescript
class UserRepository extends VSRepository<User, string> {
    @DynamicMethod()
    declare findByEmail: (email: string, options?: MethodOptions<User>) => Promise<User[]>;

    @DynamicMethod()
    declare findOneByEmail: (email: string, options?: MethodOptions<User>) => Promise<User | null>;

    @DynamicMethod()
    declare updateById: (id: string, data: DeepPartial<User>, options?: MethodOptions<User>) => Promise<User>;

    // Baseado em where: VSRepoWhere<T> como primeiro parâmetro, pagination penúltimo, MethodOptions por último
    @DynamicMethod()
    declare findWherePaginated: (
        where: VSRepoWhere<User>,
        pagination: Pagination,
        options?: MethodOptions<User>,
    ) => Promise<User[]>;

    // filtros de campo, depois pagination, depois MethodOptions
    @DynamicMethod()
    declare findByNameIgnoreCaseOrAgeBetweenOrderByCreatedAtAscPaginated: (
        name: string,
        age: [number, number],
        pagination: Pagination,
        options?: MethodOptions<User>,
    ) => Promise<User[]>;
}
```

> **O `MethodOptions` é sempre aceito:** todo método dinâmico, qualquer que seja o prefixo, aceita um `MethodOptions<Entity, OrmTypes>` opcional (`select`, `relations`, `relationsOptions`, `see`, `db`, `adapterOptions`, ...) como seu **último** argumento — o resolver trata o argumento além do que o nome exige como `MethodOptions`. Você ainda precisa **declará-lo na assinatura TS** para o TypeScript deixar você passá-lo (como em todos os exemplos acima); os exemplos mais abaixo às vezes o omitem por brevidade, ao demonstrar outra coisa, mas ele está disponível em todos eles também.

## Prefixos disponíveis

| Prefixo                    | Retorna                     | Observações                                                                               |
| -------------------------- | --------------------------- | ----------------------------------------------------------------------------------------- |
| `findBy`                   | `Entity[]`                  |                                                                                           |
| `findOneBy`                | `Entity \| null`            | Resultado único.                                                                          |
| `findAndCountBy`           | `PaginatedResult<Entity[]>` | Resolve para `{ result, count }`.                                                         |
| `findAndCountWhere`        | `PaginatedResult<Entity[]>` | Recebe um `VSRepoWhere<T>` como primeiro argumento; resolve para `{ result, count }`.     |
| `findOneOrThrowBy`         | `Entity`                    | Lança erro se não encontrar.                                                              |
| `findOneOrThrowWhere`      | `Entity`                    | Recebe um `VSRepoWhere<T>` como primeiro argumento.                                       |
| `findWhere`                | `Entity[]`                  | Recebe um `VSRepoWhere<T>` como primeiro argumento.                                       |
| `findOneWhere`             | `Entity \| null`            | Recebe um `VSRepoWhere<T>` como primeiro argumento.                                       |
| `countBy`                  | `number`                    |                                                                                           |
| `countWhere`               | `number`                    | Recebe um `VSRepoWhere<T>` como primeiro argumento.                                       |
| `existsBy`                 | `boolean`                   |                                                                                           |
| `existsWhere`              | `boolean`                   | Recebe um `VSRepoWhere<T>` como primeiro argumento.                                       |
| `updateBy`                 | `Entity`                    | Filtros de campo + `DeepPartial<Entity>` como argumento.                                  |
| `updateWhere`              | `Entity`                    | Recebe um `VSRepoWhere<T>` como primeiro argumento, depois `DeepPartial<Entity>`.         |
| `updateManyBy`             | `number`                    | Filtros de campo + `DeepPartial<Entity>`.                                                 |
| `updateManyWhere`          | `number`                    | Recebe um `VSRepoWhere<T>` como primeiro argumento, depois `DeepPartial<Entity>`.         |
| `updateManyReturningBy`    | `Entity[]`                  | Filtros de campo + `DeepPartial<Entity>`.                                                 |
| `updateManyReturningWhere` | `Entity[]`                  | Recebe um `VSRepoWhere<T>` como primeiro argumento, depois `DeepPartial<Entity>`.         |
| `upsertBy`                 | `Entity`                    | Filtros de campo + payloads `create`/`update`.                                            |
| `upsertWhere`              | `Entity`                    | Recebe um `VSRepoWhere<T>` como primeiro argumento, depois os payloads `create`/`update`. |
| `deleteBy`                 | `Entity`                    |                                                                                           |
| `deleteWhere`              | `Entity`                    | Recebe um `VSRepoWhere<T>` como primeiro argumento.                                       |
| `deleteManyBy`             | `number`                    |                                                                                           |
| `deleteManyWhere`          | `number`                    | Recebe um `VSRepoWhere<T>` como primeiro argumento.                                       |
| `deleteManyReturningBy`    | `Entity[]`                  |                                                                                           |
| `deleteManyReturningWhere` | `Entity[]`                  | Recebe um `VSRepoWhere<T>` como primeiro argumento.                                       |

> `groupBy` **não está planejado** — ele não se encaixa bem no contrato agnóstico de ORM. Para qualquer coisa mais complexa — incluindo `groupBy` — use um `@QueryMethod` com SQL raw ou o [raw query builder](./raw-query-builder.pt-BR.md#raw-query-builder) (`createRawQueryBuilder()`), que expõe `groupBy`/`having` diretamente.

## Infixo

Entre a operação e o separador `By`/`Where` você pode adicionar uma ou mais palavras descritivas, apenas para facilitar a leitura: `findUsersByName`, `countAdminsByRole`, `deleteManyExpiredTokensByUserId`. O infixo é **descartado** — ele nunca muda qual método do adapter é chamado, os filtros ou os argumentos, então `findUsersByName` se comporta exatamente como `findByName`.

```typescript
class UserRepository extends VSRepository<User, string> {
    // igual a findOneByEmail
    @DynamicMethod()
    declare findOneUserByEmail: (email: string, options?: MethodOptions<User>) => Promise<User | null>;

    @DynamicMethod()
    declare updateManyUsersByName: (
        name: string,
        data: DeepPartial<User>,
        options?: MethodOptions<User>,
    ) => Promise<number>;
}
```

Regras:

- Funciona com todo prefixo da [tabela acima](#prefixos-disponíveis) e com `proxyTo`.
- O infixo precisa começar com uma **letra maiúscula** (as não-ASCII, como `Á`, são aceitas): `findUsersByName` é válido, `findusersByName` não. Um nome com infixo mas sem `By`/`Where` depois dele (`findUsers`) também não é um método dinâmico. Ambos lançam um `VSRepoError` (`RESOLVER`) quando o repository é construído.
- A operação é resolvida primeiro, e o prefixo mais específico vence: `findOneUserByName` é um `findOne` (e não um `find` com o infixo `OneUser`), `deleteManyUsersByName` é um `deleteMany` e `updateManyReturningUsersByName` é um `updateManyReturning`.

> [!WARNING]
>
> **O infixo não é um filtro.** `findActiveUsersByName` **não** restringe o resultado a usuários ativos — `Active` é só um rótulo e apenas `name` é filtrado. Para filtrar por `active`, diga isso depois do separador (`findUsersByNameAndActiveIsTrue`).

## Filtros de campo

Aplicados como sufixos ao nome do campo dentro do método. Vários filtros têm aliases — use o que ficar mais legível:

| Sufixo                                     | Significado                                       | Argumento                |
| ------------------------------------------ | ------------------------------------------------- | ------------------------ |
| _(sem sufixo)_ / `Is` / `Equals` / `Equal` | igualdade (`=`)                                   | sim                      |
| `Not` / `NotEquals` / `NotEqual`           | negação                                           | sim                      |
| `In`                                       | está em                                           | sim (array)              |
| `NotIn`                                    | não está em                                       | sim (array)              |
| `Contains` / `Containing`                  | contém substring                                  | sim                      |
| `NotContains` / `NotContaining`            | não contém substring                              | sim                      |
| `StartsWith` / `StartingWith`              | começa com                                        | sim                      |
| `NotStartsWith` / `NotStartingWith`        | não começa com                                    | sim                      |
| `EndsWith` / `EndingWith`                  | termina com                                       | sim                      |
| `NotEndsWith` / `NotEndingWith`            | não termina com                                   | sim                      |
| `Like`                                     | padrão SQL `LIKE` (ex.: `"na%"`)                  | sim                      |
| `NotLike`                                  | padrão `LIKE` negado                              | sim                      |
| `GreaterThan` / `Gt`                       | `>`                                               | sim                      |
| `GreaterThanEqual` / `Gte`                 | `>=`                                              | sim                      |
| `LessThan` / `Lt`                          | `<`                                               | sim                      |
| `LessThanEqual` / `Lte`                    | `<=`                                              | sim                      |
| `After`                                    | `>` — fica natural com datas                      | sim                      |
| `Before`                                   | `<` — fica natural com datas                      | sim                      |
| `Between`                                  | intervalo inclusivo                               | sim (tupla `[min, max]`) |
| `NotBetween`                               | fora de um intervalo inclusivo                    | sim (tupla `[min, max]`) |
| `Null` / `IsNull`                          | o campo é `null`                                  | não                      |
| `NotNull` / `IsNotNull`                    | o campo não é `null`                              | não                      |
| `True` / `IsTrue`                          | o campo é `true`                                  | não                      |
| `False` / `IsFalse`                        | o campo é `false`                                 | não                      |
| `IgnoreCase` / `IgnoringCase`              | combinador case-insensitive para filtros de texto | sim                      |

Todo filtro, exceto `IgnoreCase`, também aceita um prefixo `Is` opcional (`IsBetween`, `IsIn`, `IsNotLike`, `IsGreaterThan`, ...) — então `findByAgeIsBetween` e `findByAgeBetween` são o mesmo método.

```typescript
@DynamicMethod()
declare findByNameContainsIgnoreCase: (name: string) => Promise<User[]>;

// A tupla aceita por Between/NotBetween pode ser tipada com o tipo utilitário Between<T>
@DynamicMethod()
declare findByAgeBetween: (age: Between<number>) => Promise<User[]>;

@DynamicMethod()
declare findByEmailLike: (pattern: string) => Promise<User[]>; // ex.: "%@gmail.com"

@DynamicMethod()
declare findByCreatedAtAfter: (date: Date) => Promise<User[]>;

@DynamicMethod()
declare findByDeletedAtIsNull: () => Promise<User[]>;
```

> **Colisão de palavra-chave em nome de campo:** um sufixo/operador só é reconhecido numa fronteira de camelCase — seguido de letra maiúscula, de caractere não-ASCII ou (para sufixos de campo) do fim do nome — então `findByOrganizationId` e `findByNotes` resolvem para os campos `organizationId` e `notes`, não para as palavras-chave `Or`/`Not`. Os filtros de campo só são reconhecidos no fim da parte do campo, então `findByInStock` e `findByLikeCountGreaterThan` resolvem para os campos `inStock` e `likeCount`. Ainda fica um caso ambíguo: um campo cujo nome termina de fato com uma palavra-chave (ex.: `checkIn`, que por padrão é lido como o campo `check` + o sufixo `In`). Adicione `Equal(s)` para forçar igualdade e desambiguar: `findByCheckInEquals` resolve para o campo `checkIn`. Isso não vale para campos com um operador lógico ou uma palavra-chave de relação no nome (ex.: `termsAndConditions`, `createdWithApp`): use os métodos `…Where` para eles.

## Operadores lógicos

| Operador | Uso no nome                    | Exemplo                                             |
| -------- | ------------------------------ | --------------------------------------------------- |
| `And`    | entre dois campos              | `findOneByIdAndEmail`                               |
| `Or`     | entre dois campos              | `findByNameOrEmail`                                 |
| `AND`    | separa um bloco final em `AND` | `findByEmailOrNameANDActiveStatusAndAgeGreaterThan` |

Regras do `AND` (em capslock): só é permitido **um** `AND` por nome de método; todo campo conectado por `And` depois dele é aninhado dentro de `AND: []`; `Or` não pode aparecer depois de um `AND` — usar dessa forma lança um `VSRepoError` (`RESOLVER`) ao construir o repository. Veja [Tratamento de erros](./error-handling.pt-BR.md#tratamento-de-erros).

Um campo pode aparecer mais de uma vez: todas as condições precisam ser atendidas, então `findByNameNotStartsWithAndNameNotEndsWith` exclui os nomes que atendem a qualquer uma delas. Em relações, as condições com a mesma palavra-chave valem para o mesmo registro relacionado: `findByPostsSomeTitleAndPostsSomeDraftIsTrue` exige um único post com aquele título que também seja rascunho, e `findByPostsNoneTitleAndPostsNoneDraftIsTrue` só exclui quem tem um post assim.

## Filtros de relação

Filtram por campos de entidades relacionadas. Internamente, mapeiam para os operadores `_some`/`_every`/`_none`/`_with`/`_without` de `VSRepoWhere` (veja [`select` e `relations`](./select-and-relations.pt-BR.md#select-e-relations) para o equivalente de eager loading).

| Sufixo         | Significado                                       | Restrição                                                                                  |
| -------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `Some`         | pelo menos um registro relacionado corresponde    | apenas relações to-many                                                                    |
| `SomeField`    | filtra dentro dos registros relacionados          | apenas relações to-many                                                                    |
| `Every`        | todo registro relacionado corresponde             | apenas relações to-many (sem um `Field`, não filtra nada: todos os registros correspondem) |
| `EveryField`   | filtra dentro dos registros relacionados          | apenas relações to-many                                                                    |
| `None`         | nenhum registro relacionado corresponde           | apenas relações to-many                                                                    |
| `NoneField`    | filtra dentro dos registros relacionados          | apenas relações to-many                                                                    |
| `With`         | o registro relacionado existe                     | apenas relações to-one                                                                     |
| `WithField`    | filtra um campo dentro do registro relacionado    | apenas relações to-one                                                                     |
| `Without`      | o registro relacionado não existe                 | apenas relações to-one                                                                     |
| `WithoutField` | filtro negado em um campo do registro relacionado | apenas relações to-one                                                                     |

```typescript
@DynamicMethod()
declare findByAddressWithCityStartsWithIgnoreCase: (city: string) => Promise<User[]>;

@DynamicMethod()
declare findByProductsSome: () => Promise<User[]>;
```

Essas palavras-chave só são reconhecidas **depois** do nome da relação, nunca no começo do nome de um campo — então `findByWithDependents` resolve para o campo `withDependents`, e `findBySonWithWithDependents` para o campo `withDependents` da relação `son`.

## Ordenação e paginação

Disponíveis na família `find…` — `findBy`, `findWhere`, `findAndCountBy`, `findAndCountWhere`, `findOneBy`, `findOneWhere`, `findOneOrThrowBy` e `findOneOrThrowWhere`:

| Sufixo                                     | Efeito                                                                                                                                                                                                                           |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Paginated`                                | Injeta um argumento `pagination` (`{ limit?, offset? }`) como **penúltimo** parâmetro (antes do `MethodOptions` opcional).                                                                                                       |
| `Ordered`                                  | Injeta um argumento `order: Ordering<T>` como **penúltimo** parâmetro (antes do `MethodOptions` opcional).                                                                                                                       |
| `OrderedAndPaginated`                      | Injeta `order` como antepenúltimo, depois `pagination` como penúltimo — ambos antes do `MethodOptions`.                                                                                                                          |
| `PaginatedAndOrdered`                      | Injeta `pagination` como antepenúltimo, depois `order` como penúltimo — ambos antes do `MethodOptions`.                                                                                                                          |
| `OrderBy<Campo>Asc` / `OrderBy<Campo>Desc` | Embute uma ordenação fixa diretamente no nome do método — encadeie campos com `And` (ex.: `OrderByCreatedAtAscAndNameDesc`). Não precisa de argumento `order`. _OBS: se você não especificar `Asc` ou `Desc`, o padrão é `Asc`._ |

> [!WARNING]
>
> **Ordem dos parâmetros:** `pagination` e `order` sempre vêm **antes** do último argumento opcional `MethodOptions<T>`. Quando `order` e `pagination` estão presentes juntos, a ordem relativa entre eles segue o nome do sufixo (`OrderedAndPaginated` → order, pagination; `PaginatedAndOrdered` → pagination, order).
>
> Usar `Paginated`/`Ordered`/`OrderBy` num prefixo que não os suporta (ex.: `Paginated` em `existsBy`) lança um `VSRepoError` (`RESOLVER`) ao construir o repository, em vez de virar silenciosamente parte do nome do campo.

```typescript
// Paginated: pagination é o penúltimo parâmetro (antes do MethodOptions)
@DynamicMethod()
declare findByActiveOrderByCreatedAtDescPaginated:
    (active: boolean, pagination: Pagination, options?: MethodOptions<User>) => Promise<User[]>;

// OrderedAndPaginated: order, depois pagination, depois MethodOptions
@DynamicMethod()
declare findByNameOrderedAndPaginated:
    (name: string, order: Ordering<User>, pagination: Pagination, options?: MethodOptions<User>) => Promise<User[]>;

```

### `findAndCount…` e o total

`findAndCountBy` e `findAndCountWhere` são as versões dinâmicas do método base [`findAndCount`](./base-methods.pt-BR.md#buscando-registros-e-o-total): executam um `findMany` e um `count` com o mesmo `where` já resolvido e resolvem para um [`PaginatedResult`](./utility-types.pt-BR.md) — `{ result: Entity[]; count: number }`. `order` e `pagination` (pelos sufixos acima ou via `options`) afetam apenas o `result`; o `count` é o total de registros que batem no filtro.

```typescript
@DynamicMethod()
declare findAndCountByActivePaginated: (
    active: boolean,
    pagination: Pagination,
    options?: MethodOptions<User>,
) => Promise<PaginatedResult<User[]>>;

@DynamicMethod()
declare findAndCountWhere: (where: VSRepoWhere<User>, options?: MethodOptions<User>) => Promise<PaginatedResult<User[]>>;

const { result, count } = await userRepository.findAndCountByActivePaginated(true, { limit: 20, offset: 0 });
```

### `order` e `pagination` via `options`

Sem esses sufixos, `order` e `pagination` ainda podem ser passados no argumento `options` (o `MethodOptions` aceita os dois):

```typescript
@DynamicMethod()
declare findByActive: (active: boolean, options?: MethodOptions<User>) => Promise<User[]>;

await userRepository.findByActive(true, { order: { name: "asc" }, pagination: { limit: 20, offset: 40 } });
```

Quando mais de uma fonte define a ordenação, vence a primeira que existir:

1. o argumento `order` injetado por `Ordered`/`OrderedAndPaginated`/`PaginatedAndOrdered`;
2. `options.order`;
3. o `OrderBy…` embutido no nome do método;
4. o `injectOrdering` do decorator;
5. o `defaultOrdering` do repository.

Na paginação, o argumento `pagination` injetado vence o `options.pagination`.

## Options do decorador

`@DynamicMethod<T>(options?)` aceita:

| Option           | Tipo                | Descrição                                                                                                                                |
| ---------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `proxyTo`        | `string`            | Redireciona a lógica do método para outro padrão de método dinâmico válido — útil para nomes que não seguem a convenção de nomenclatura. |
| `injectOrdering` | `Ordering<T>`       | Ordenação fixa injetada automaticamente, sobrescrevendo o `defaultOrdering` do repository.                                               |
| `validate`       | `boolean \| "warn"` | Sobrescreve o `validateDynamicMethods` para este método. Veja [Validação dos nomes de campos](#validação-dos-nomes-de-campos).           |

```typescript
// proxyTo: dá um nome customizado ao método reutilizando um padrão existente
@DynamicMethod<User>({ proxyTo: "findByEmail" })
declare buscarPorEmail: (email: string) => Promise<User[]>;

// injectOrdering: sempre ordena por createdAt desc, sobrescrevendo o defaultOrdering
@DynamicMethod<User>({ injectOrdering: { createdAt: "desc" } })
declare findByStatus: (status: string) => Promise<User[]>;
```

## Herdando de outro repository

`@DynamicMethod` e `@QueryMethod` funcionam com herança de classes. Uma subclasse herda todos os métodos dinâmicos e query methods do pai, e pode declarar outros próprios:

```typescript
class UserRepository extends VSRepository<User, string> {
    @DynamicMethod()
    declare findByEmail: (email: string) => Promise<User[]>;
}

class AdminRepository extends UserRepository {
    // AdminRepository tem `findByEmail` (herdado) e `findByUserType` (próprio)
    @DynamicMethod()
    declare findByUserType: (userType: string) => Promise<User[]>;
}
```

> [!NOTE]
> Antes da **2.7.3**, os métodos declarados numa subclasse também eram registrados na classe pai e em todas as classes irmãs, e redeclarar um método na subclasse mudava a forma como o pai o resolvia. Se você estendia repositories decorados, atualize para obter o comportamento correto.

## Tipagem de retorno restrita com `InferMethodType`

Normalmente você escreve à mão a assinatura de um método dinâmico, e o retorno é o que você declarar (em geral a entidade inteira). `InferMethodType<Args, Return, OrmTypes?>` declara o método para você e infere o retorno **a cada chamada** a partir do `select`/`relations` passados — com as mesmas regras do [`InferMethodReturn`](./select-and-relations.pt-BR.md#tipagem-de-retorno-restrita-com-infermethodreturn):

```typescript
class UserRepository extends VSRepository<User, string, MyOrmTypes> {
    @DynamicMethod()
    declare findByName: InferMethodType<[name: string], User[], MyOrmTypes>;

    // a terceira generic (OrmTypes) é opcional
    @DynamicMethod()
    declare findOneByEmail: InferMethodType<[email: string], User | null>;
}

await userRepository.findByName("John");
// { id: string; name: string; email: string }[]  (apenas os campos escalares)

await userRepository.findByName("John", { select: { id: true, products: { id: true } } });
// { id: string; products: { id: string }[] }[]

await userRepository.findOneByEmail("john@example.com", { relations: { address: true } });
// { id: string; name: string; email: string; address: Address | null } | null
```

| Generic    | Descrição                                                                                                                                                                   |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Args`     | Tupla com os argumentos posicionais do método, **sem** `options` — ex.: `[name: string]` ou `[where: VSRepoWhere<User>, pagination: Pagination]`.                           |
| `Return`   | O que o método resolve: `Entity`, `Entity \| null` ou `Entity[]`. O tipo da entidade usado em `select`/`relations` é extraído daqui.                                        |
| `OrmTypes` | _Opcional._ `VSRepoOrmTypes` do seu ORM, usado para tipar a option `db` (veja [Criando um repository](../README.pt-BR.md#criando-um-repository)). Padrão: `VSRepoOrmTypes`. |

- `options` (`MethodOptions<Entity, OrmTypes>`) é sempre o **último** parâmetro, opcional, depois de todos os argumentos de `Args`. Se algum desses argumentos for opcional, passe `undefined` explicitamente para alcançar `options`.
- Sem `options` o resultado tem apenas os campos escalares; com elas, segue as [mesmas regras](./select-and-relations.pt-BR.md#tipagem-de-retorno-restrita-com-infermethodreturn) do `InferMethodReturn` (inclusive `select` vencendo `relations`).
- `relationsOptions` também é aceito e não altera o tipo do resultado.
- Funciona junto com as [options do decorador](#options-do-decorador) (`proxyTo`, `injectOrdering`).
- Foi pensado para métodos dinâmicos que retornam entidades (`findBy…`, `findOneBy…`, `findWhere…`, …). Os que não retornam — `countBy…`, `existsBy…` — mantêm a assinatura normal.

## Validação dos nomes de campos

Quando o repository resolve seus métodos dinâmicos, os campos presentes nos nomes dos métodos (condições, modificadores de relação e o `OrderBy`) são conferidos com os metadados da entidade retornados pelo `getEntityFields()` opcional do adapter (veja [Escrevendo um adapter](./writing-an-adapter.pt-BR.md)), que os adapters oficiais do MikroORM (`@vsrepo/mikro-orm-adapter`) e do Prisma 7 (`@vsrepo/prisma7-adapter`) já implementam. Assim, um erro de digitação como `findByNmae` falha na inicialização em vez de na primeira chamada. Só é reportado o que os metadados provam estar errado, e todos os problemas são listados juntos, com uma sugestão "Did you mean" quando existe algo parecido:

```
Invalid dynamic method(s) in UserRepository (2 problem(s)):
  - 'findByNmae': the field 'nmae' was not found. Did you mean 'name'?
  - 'findByAddressWithCty': the field 'cty' was not found in the relation 'address'. Did you mean 'city'?
```

A validação é controlada por `validateDynamicMethods`, na config do repository ou em `VSRepository.setGlobalConfig()` (o valor do repository vence), e vem **habilitada por padrão**. Um método pode sobrescrevê-la com `@DynamicMethod({ validate })`:

| Valor    | Comportamento                                                                      |
| -------- | ---------------------------------------------------------------------------------- |
| `true`   | Lança um `VSRepoError` (`VSRepoErrorType.VALIDATION`) listando todos os problemas. |
| `"warn"` | Loga os problemas como `WARN` e resolve os métodos mesmo assim.                    |
| `false`  | Sem validação.                                                                     |

Tanto `true` quanto `"warn"` exigem que o adapter implemente `getEntityFields()`; se não, a resolução dos métodos dinâmicos lança um `VSRepoError` explicativo (no `resolveDynamicMethods()` com `lazyDynamicMethods: true`, ou no construtor nos outros casos). Para evitar isso, desligue a validação de todos os métodos dinâmicos do repository.

**Quando o adapter omite `relations`:** se o `getEntityFields()` retorna só `scalarFields`, um campo simples desconhecido poderia ser uma relação, então ele não é reportado — `findByNmae` passa — e os modificadores de relação (`With`/`Some`/...) não são checados. Só são validados o `OrderBy` e modificadores de relação usados em campos escalares conhecidos.

### Nomes que parecem um operador

Campos cujo nome começa ou termina como uma palavra-chave de operador (`inStock`, `checkIn`, `isActive`) são lidos como o operador pelo parser de nomes: `findByCheckIn` significa o campo `check` com o modificador `In`. Quando isso faz o campo não existir mas o campo com o nome completo existe, o erro sugere a correção — um `Equal(s)` explícito desambigua:

```typescript
@DynamicMethod()
declare findByCheckInEquals: (checkIn: string) => Promise<User[]>; // campo `checkIn`
```

## Resolução lazy dos métodos dinâmicos

Por padrão, o construtor do `VSRepository` já resolve todo `@DynamicMethod`/`@QueryMethod` da subclasse de forma síncrona. Passando `lazyDynamicMethods: true` na config do construtor, essa resolução é adiada — o repository fica pronto para uso (métodos base como `get`, `save`, etc.), mas os métodos dinâmicos só existem depois que a própria subclasse chamar o método `protected resolveDynamicMethods()`, herdado de `VSRepository`:

```typescript
class UserRepository extends VSRepository<User, string> {
    constructor() {
        super({ adapter, lazyDynamicMethods: true });

        this.resolveDynamicMethods();
    }

    @DynamicMethod()
    declare findByEmail: (email: string) => Promise<User[]>;
}
```

Adiar a chamada ainda mais — para um hook de ciclo de vida posterior — é igualmente válido, e é onde a option realmente se torna útil: dá para empurrar o custo da resolução para um momento mais oportuno do ciclo de vida da aplicação, ex.: um hook de inicialização assíncrona:

```typescript
class UserRepository extends VSRepository<User, string> {
    constructor() {
        super({ adapter, lazyDynamicMethods: true });
    }

    @DynamicMethod()
    declare findByEmail: (email: string) => Promise<User[]>;

    // ex.: chamado no onModuleInit do NestJS
    init() {
        this.resolveDynamicMethods();
    }
}
```

### O `declare` se torna opcional

Normalmente, o campo anotado com `@DynamicMethod()`/`@QueryMethod()` precisa do modificador `declare`:

```typescript
@DynamicMethod()
declare findByEmail: (email: string) => Promise<User[]>;
```

Isso existe por causa do `useDefineForClassFields` do TypeScript: sem `declare`, o compilador emite um `this.findByEmail = undefined` como parte da inicialização dos campos da subclasse, que roda logo após o `super()` retornar — ou seja, **depois** que o construtor do `VSRepository` já atribuiu a função ao método. Sem `declare`, esse `undefined` sobrescreveria a função recém-atribuída.

Com `lazyDynamicMethods: true`, essa inicialização de campo já rodou no momento em que `resolveDynamicMethods()` executa — seja chamado na linha seguinte ao `super(...)`, seja num hook posterior como o `onModuleInit` — então não tem mais nada para sobrescrever a função atribuída, e o `declare` se torna opcional:

```typescript
class UserRepository extends VSRepository<User, string> {
    constructor() {
        super({ adapter, lazyDynamicMethods: true });
        this.resolveDynamicMethods();
    }

    // sem "declare"
    @DynamicMethod()
    findByEmail!: (email: string) => Promise<User[]>;
}
```

> [!NOTE]
>
> Chamar `resolveDynamicMethods()` de novo depois que os métodos dinâmicos já foram resolvidos (seja porque você chamou manualmente mais de uma vez, seja por engano em cima de uma resolução eager) não lança erro — ela só reexecuta a resolução, sobrescrevendo os métodos com closures equivalentes. Como isso normalmente é redundante e indica um engano, o repository registra um `WARN` no logger interno nesse caso. Para evitar que os métodos sejam resolvidos de novo, passe `resolveDynamicMethods({ skipIfResolved: true })`: ela só os resolve se ainda não foram resolvidos; caso contrário, retorna o resultado da última resolução, sem o `WARN`.

[⬆️ Voltar ao topo](#top)
