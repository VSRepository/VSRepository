<a id="top"></a>

🇧🇷 Português | [🇺🇸 English](./migrating-from-v2-to-v3.md)

[← Voltar para o índice da documentação](./README.pt-BR.md)

# Migrando da v2 para a v3

> [!NOTE]
>
> A v3 ainda está em desenvolvimento e é publicada como dev releases (`3.0.0-dev.x`, sob a dist-tag `dev` — instale com `vsrepo@dev`). Esta página descreve o estado atual dessas dev releases e ainda pode mudar antes do release estável.

A v2 introduziu o núcleo agnóstico de ORM; a v3 mantém essa arquitetura e remodela a API em cima dela: os métodos base agora espelham o vocabulário dos métodos dinâmicos (`find`, `create`, `update`, `delete`, `count`, `exists`, ...), o soft-delete virou um decorator, os métodos dinâmicos perderam o que nunca pertenceu a um engine de parsing por nome (`create*`, `Distinct`, `IgnoreConflicts`), o `@QueryMethod` recebe argumentos posicionais simples, e a biblioteca parou de validar em runtime o que o TypeScript já checa.

Se você vem da v1, leia antes [Migrando da v1 para a v2](./migrating-from-v1-to-v2.pt-BR.md).

## Requisitos e empacotamento

| Área                   | v2                                                       | v3                                                                                                                                                                                                                                                                                                                                         |
| ---------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Node.js                | 18+                                                      | **22+**                                                                                                                                                                                                                                                                                                                                    |
| Formato de módulo      | Pacote CommonJS                                          | **Pacote ESM** (`"type": "module"`)..                                                                                                                                                                                                                                                                                                      |
| Validação em runtime   | `valibot` validava options, argumentos e objetos `where` | **Removida** para options/argumentos/`where` — essa validação agora é apenas em nível de tipos, e o `valibot` deixou de ser dependência. Os tipos de erro `DECORATOR` e `VALIDATOR` saíram junto. A única checagem nova em runtime é a validação dos nomes de campos dos métodos dinâmicos (veja [Métodos dinâmicos](#métodos-dinâmicos)). |
| Logs de operação lenta | `logSlowThresholdMs` e linhas `WARN` de operação lenta   | **Removidos** — as operações não são mais cronometradas (os "perform logs" foram descontinuados), então não há linhas de duração nem avisos de operação lenta.                                                                                                                                                                             |

## Métodos base

Os métodos base foram retrabalhados em torno de filtros `where` em vez de listas de chaves primárias. Os métodos que recebiam uma `pk` continuam existindo quando fazem sentido (`get`, `remove`, `patch`, `has`, ...).

| v2                                                                                                  | v3                                                                                                                                                                                                                                                                            |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getAll(options?)`                                                                                  | `find(where?, options?)` — também aceita `pagination` e `order`                                                                                                                                                                                                               |
| `getList(pks, options?)`                                                                            | `find({ id: { in: pks } }, options?)`                                                                                                                                                                                                                                         |
| `saveList(objs, options?)`                                                                          | `save(objs, options?)` — o `save` agora aceita um array                                                                                                                                                                                                                       |
| `removeList(pks, options?)`                                                                         | `deleteMany({ id: { in: pks } }, options?)`                                                                                                                                                                                                                                   |
| `total(options?)`                                                                                   | `count(where?, options?)`                                                                                                                                                                                                                                                     |
| `softRemoveList(pks, options?)`                                                                     | `softDeleteMany(where, options?)`                                                                                                                                                                                                                                             |
| `restore(pk, options?)`                                                                             | `recover(id, options?)` — o `restore` agora recebe um `where`                                                                                                                                                                                                                 |
| `restoreList(pks, options?)`                                                                        | `restoreMany(where, options?)`                                                                                                                                                                                                                                                |
| `increment(pk, field, value, options?)` (e `decrement`, `multiply`, `divide`)                       | `increment(field, value, where, options?)` — selecionado por um `where`, mais `incrementMany`/`decrementMany`/`multiplyMany`/`divideMany` e suas variantes `*ManyReturning`, que retornam os registros atualizados                                                            |
| `get`, `getOrThrow`, `save`, `remove`, `patch`, `has`, `softRemove`, `sum`, `average`, `min`, `max` | Continuam existindo, com os mesmos nomes (`get`/`getOrThrow` agora também aceitam `order`/`pagination`)                                                                                                                                                                       |
| `merge(pk, obj, options?)`                                                                          | `merge(where, obj, options?)` — recebe um `where` em vez de uma chave primária (`merge({ id }, obj)`), agora é implementado pelo próprio `VSRepository` e aceita `mergeConfig`; veja [Mesclando registros com `merge`](./base-methods.pt-BR.md#mesclando-registros-com-merge) |

Métodos base novos: `find`, `findAndCount`, `findOne`, `findOneOrThrow`, `create`, `createMany`, `createManyReturning`, `upsert`, `update`, `updateMany`, `updateManyReturning`, `delete`, `deleteMany`, `deleteManyReturning`, `count`, `exists`, `softDelete`, `softDeleteMany`, `softDeleteManyReturning`, `restore`, `restoreMany`, `restoreManyReturning`, além do estático `VSRepository.setGlobalConfig()`, e do `getAdapter()` de instância. Veja [Métodos base](./base-methods.pt-BR.md).

As operações em lote (`createMany`, `updateMany`, `deleteMany`, `softDeleteMany`, `restoreMany` e os métodos numéricos `*Many`) resolvem para um `number` puro — quantos registros foram afetados — em vez do `CountResult` (`{ count: number }`) da v2, que não existe mais. Troque `const { count } = await repo.deleteMany(where)` por `const count = await repo.deleteMany(where)` e atualize declarações de dynamic methods tipadas como `Promise<CountResult>` para `Promise<number>`.

Os tipos de options também foram refinados: o `MethodOptions` ganhou `pagination` e `order`, e o novo `SimpleMethodOptions` (sem `pagination`/`order`) é o que os métodos de um único registro aceitam — veja [Options dos métodos](./base-methods.pt-BR.md#options-dos-métodos).

## Soft-delete

A option `softRemoveKey` do construtor acabou. O soft-delete agora é habilitado com o decorator de classe `@EnableSoftDelete`:

```typescript
// v2
class UserRepository extends VSRepository<User, string> {
    constructor() {
        super({ adapter, pkName: "id", softRemoveKey: "deletedAt" });
    }
}

// v3
@EnableSoftDelete("deletedAt")
class UserRepository extends VSRepository<User, string> {
    constructor() {
        super({ adapter, pkName: "id" });
    }
}
```

Use `@EnableSoftDelete()` sem argumento junto com `VSRepository.setGlobalConfig({ softDeleteField: "deletedAt" })` para compartilhar um único campo entre os repositories. Veja [Soft-delete](./base-methods.pt-BR.md#soft-delete).

## Métodos dinâmicos

- **Prefixos `create*` removidos** (`createBy…`, `createMany…`, `createManyReturning…`) — use os métodos base `create`, `createMany` e `createManyReturning`.
- **Sufixo `IgnoreConflicts` removido** — passe `ignoreConflicts: true` para `createMany`/`createManyReturning`.
- **Sufixo `Distinct<Campos>` removido**, junto com o `distinct` do query builder — o core não tem mais suporte a distinct; use o [`selectDistinct()`](./raw-query-builder.pt-BR.md) do raw query builder.
- **Palavra-chave `Optional` removida.**
- **Métodos dinâmicos sem filtro `findOneOrThrow`, `findOne` e `count` removidos** — os métodos dinâmicos devem usar uma variante `By` ou `Where`; quando não precisar de um filtro dinâmico, use o método base correspondente.
- **`order`/`pagination` via `options`** — os métodos dinâmicos agora repassam `options.order` e `options.pagination` ao adapter, então um simples `findByActive(active, options?)` pode ser ordenado e paginado a cada chamada. Veja [Ordenação e paginação](./dynamic-methods.pt-BR.md#ordenação-e-paginação).
- **`findAndCountBy`/`findAndCountWhere` adicionados** — versões dinâmicas do novo método base `findAndCount`; resolvem para um `PaginatedResult` (`{ result, count }`). Veja [`findAndCount…` e o total](./dynamic-methods.pt-BR.md#findandcount-e-o-total).
- **Novos aliases de filtro** — prefixo `Is` (`IsBetween`, `IsIn`, `IsNull`, ...), `Equal`/`NotEqual`, `Containing`, `StartingWith`, `EndingWith`, `IgnoringCase`, `Gt`/`Gte`/`Lt`/`Lte`, `After`/`Before`, `True`/`False`/`Null`/`NotNull`, e os novos filtros `Like`/`NotLike` (`like` no `VSRepoWhere`). Veja [Filtros de campo](./dynamic-methods.pt-BR.md#filtros-de-campo).
- **Palavras-chave de relação** (`With`, `Without`, `Some`, `Every`, `None`) não são mais reconhecidas bem no começo do nome de um campo, então `findByWithDependents` resolve para o campo `withDependents`.
- **Os nomes de campos são validados quando os métodos são resolvidos (novo, ligado por padrão)** — os campos presentes nos nomes dos métodos dinâmicos (condições, modificadores de relação e o `OrderBy`) são conferidos com os metadados da entidade que o adapter reporta via `getEntityFields()`, então um erro de digitação como `findByNmae` falha na inicialização em vez de na primeira chamada. Todos os problemas são coletados e lançados de uma vez como um `VSRepoError` do novo tipo `VSRepoErrorType.VALIDATION`, com uma sugestão "Did you mean" quando existe algo parecido. Veja [Validação dos nomes de campos](./dynamic-methods.pt-BR.md#validação-dos-nomes-de-campos).

## Query methods e SQL raw

- **`spreadArgs`/`singleArg` e os tipos `QueryArgs`/`QueryMethodArg` acabaram.** O `@QueryMethod` sempre recebe argumentos posicionais simples, e `withDb(tx)` continua sendo o último argumento opcional:

    ```typescript
    // v2 (padrão: um único objeto `{ args, db }`)
    @QueryMethod('SELECT * FROM "user" WHERE email = $1')
    declare findByEmail: (arg: QueryMethodArg<[email: string]>) => Promise<User[]>;
    await repo.findByEmail({ args: ["joao@email.com"] });

    // v3
    @QueryMethod('SELECT * FROM "user" WHERE email = ?1')
    declare findByEmail: (email: string, db?: DbArg) => Promise<User[]>;
    await repo.findByEmail("joao@email.com");
    ```

- **`vsPlaceholders` vem ligado por padrão** — strings SQL cruas usam `?1`, `?2`, ... Passe `vsPlaceholders: false` (no construtor ou no `setGlobalConfig`) para continuar escrevendo a sintaxe nativa do seu banco (`$1`, `?`).
- **`getPlaceholder()` é obrigatório nos adapters** (veja [Adapters](#adapters)), e a biblioteca traz prontos `getPostgresPlaceholder`, `getSqlitePlaceholder`, `getMySqlPlaceholder`, `getSqlServerPlaceholder`, `getCockroachPlaceholder` e `getVsPlaceholder`, tipados por `GetPlaceholderFn`.
- **`VSSql` foi renomeado para `VSql`** (`VSRepoErrorType.VSSQL` para `VSRepoErrorType.VSQL`, e o `VSRawQueryBuilder.toVSSql()` para `toVSql()`) — mudança breaking; as mensagens de erro agora dizem `VSql`, e o `compile()` usa `getVsPlaceholder` por padrão.

## Query builders

- `VSQueryBuilder.setDb()` e `VSRawQueryBuilder.setDb()` agora **retornam o builder** (`qb.setDb(tx).getResult()`).
- `VSQueryBuilder.distinctOn()` foi removido; o `getCount()` envia apenas o `where`.
- O `VSRawQueryBuilder` ganhou `selectDistinct()`, e o `orderBy()` aceita uma lista de tuplas `[column, direction]`. As palavras-chave do SQL gerado ficam em minúsculas.

## Configuração, logging e erros

- `VSRepository.setGlobalConfig({ softDeleteField, logLevel, lazyDynamicMethods, vsPlaceholders, validateDynamicMethods, mergeConfig })` define padrões compartilhados — veja [Configuração global](./base-methods.pt-BR.md#configuração-global). Ele aceita um `contextName` opcional, para manter vários bancos separados.
- O `relationsConfig` (construtor) e o `see` do `relationsOptions` escondem os registros com soft-delete das relations carregadas, que por padrão vêm todos — veja [Soft-delete nas relations carregadas](./base-methods.pt-BR.md#soft-delete-nas-relations-carregadas).
- Uma entidade só pode ter uma classe de repository por contexto, a menos que as outras definam `registerEntity: false` — veja [Entidades registradas](./base-methods.pt-BR.md#entidades-registradas).
- `VSLogLevel.NONE` desativa o logging por completo; `logSlowThresholdMs` foi removido.
- `TransactionIsolationLevel` foi renomeado para **`VSRepoIsolationLevel`**, e `isolationLevel` também aceita os valores string do enum (`"Serializable"`).
- `VSRepoErrorType.DECORATOR` e `VSRepoErrorType.VALIDATOR` foram removidos; `VS_PLACEHOLDERS` e `VALIDATION` (nomes de campos de métodos dinâmicos que não batem com a entidade) foram adicionados, junto com `RELATIONS` (soft-delete que não pode ser aplicado a uma relation carregada), e `VSSQL` foi renomeado para `VSQL` — veja [Tratamento de erros](./error-handling.pt-BR.md).
- O `resolveDynamicMethods()` só emite o aviso uma vez quando chamado mais de uma vez, e o resolver só loga os métodos que resolve quando há pelo menos um.
- Novos tipos utilitários: `ClientOrTransaction`, `SimpleMethodOptions`, `VSRepoGlobalConfig`, `VSRepoLogicalOperators`, `GetPlaceholderFn`, `MergeConfig`, `MergeFieldConfig`, `MergeFields`, `MergeOptions`, `VSRepoEntityFields`, `VSRepoRelationField`, `VSRepoRelationsConfig`, `VSRepoRelationConfig`, `VSRepoValidateDynamicMethods`. A tipagem do `VSRepoWhere` foi reformulada.

## Adapters

O contrato do `VSRepoAdapter` mudou, então **adapters feitos para a v2 precisam ser atualizados** antes de funcionar com a v3. Se você mantém um, implemente:

1. `getPlaceholder(index)` — agora **obrigatório** (retorne um dos helpers exportados, ou o seu).
2. Os métodos novos/alterados: `findOne`/`findOneOrThrow`/`findMany` recebem `order` e `pagination` (e não recebem mais `distinct`); `incrementMany`, `decrementMany`, `multiplyMany` e `divideMany`, mais as variantes `incrementManyReturning`, `decrementManyReturning`, `multiplyManyReturning` e `divideManyReturning`; e options tipadas por `AdapterMethodOptions`, `SimpleAdapterMethodOptions` e `RestrictAdapterMethodOptions`.
3. `getEntityFields()` — opcional no contrato, mas um requisito novo na prática: como o `validateDynamicMethods` vem habilitado por padrão, um repository com métodos dinâmicos lança na construção (ou no `resolveDynamicMethods()`, com `lazyDynamicMethods: true`) se o adapter não o implementar, inclusive no modo `"warn"`. Informe o `entityReference` de cada relation, para que o soft-delete possa ser aplicado a ela.
4. `getEntityReference()` — novo e **obrigatório**: retorna um valor que identifica a entidade (ex.: a classe dela ou o nome do model). Sem ele, o construtor do repository lança um erro.

`createMany`, `updateMany`, `deleteMany` e os métodos numéricos `*Many` agora retornam `Promise<number>` (a contagem de afetados) em vez de `Promise<CountResult>` — desembrulhe o resultado do seu ORM no adapter (ex.: o `{ count }` do Prisma vira só o número).

Os métodos `incrementManyReturning`, `decrementManyReturning`, `multiplyManyReturning` e `divideManyReturning` são novos e retornam `Promise<T[]>` (os registros atualizados), como o `updateManyReturning` — aplicam a operação a todos os registros que baterem em `where` e os retornam, com `SimpleAdapterMethodOptions` (então `select`/`relations` valem).

O `merge` foi removido do contrato: o `VSRepository.merge()` agora mescla em memória por conta própria, usando o seu `findOne`.

Veja [Escrevendo seu próprio adapter](./writing-an-adapter.pt-BR.md#o-contrato-vsrepoadapter) para o contrato completo. Se você usa um adapter oficial, instale a dev release dele (a que declara compatibilidade com a v3), ex.: `npm i vsrepo@dev @vsrepo/prisma7-adapter@dev` ou `npm i vsrepo@dev @vsrepo/mikro-orm-adapter@dev`.

## Migrando um repository da v2 para a v3

1. **Atualize** o Node.js para 22+ e instale a versão do seu adapter compatível com a v3.
2. **Troque** `softRemoveKey: "..."` por `@EnableSoftDelete("...")` (ou por um `softDeleteField` global).
3. **Renomeie** os métodos base removidos conforme listado [acima](#métodos-base): `getAll` → `find`, `getList` → `find` com `in`, `saveList` → `save([...])`, `removeList` → `deleteMany`, `total` → `count`, `softRemoveList` → `softDeleteMany`, `restore(pk)` → `recover(id)`, `restoreList` → `restoreMany`.
4. **Reordene** os argumentos de `increment`/`decrement`/`multiply`/`divide`: `(field, value, where)`.
5. **Remova** os métodos dinâmicos `create*`, `IgnoreConflicts`, `Distinct` e `Optional` — use `create`/`createMany`/`createManyReturning` (com `ignoreConflicts`) e `selectDistinct()` quando precisar.
6. **Reescreva** as declarações `@QueryMethod` para receberem argumentos posicionais, usarem placeholders `?1`, `?2`, ... (ou defina `vsPlaceholders: false`), e remova `spreadArgs`/`QueryArgs`/`QueryMethodArg`.
7. **Renomeie** `TransactionIsolationLevel` para `VSRepoIsolationLevel`.
8. **Renomeie** `VSSql` → `VSql` (classe e imports), `VSRepoErrorType.VSSQL` → `VSRepoErrorType.VSQL` e `toVSSql()` → `toVSql()`.
9. **Remova** `logSlowThresholdMs` e qualquer tratamento dos tipos de erro `DECORATOR`/`VALIDATOR`.
10. **Confira** os pontos que dependiam de erros de validação em runtime — formatos inválidos agora só falham em tempo de compilação.
11. **Resolva a validação dos nomes de campos dos métodos dinâmicos**: garanta que o seu adapter implementa `getEntityFields()`, corrija os problemas `VSRepoErrorType.VALIDATION` que ela reportar na inicialização e decida o modo se o padrão não servir — `validateDynamicMethods: "warn"` para apenas logar os problemas, `false` para desabilitar, ou `@DynamicMethod({ validate: false })` para um método específico.
12. **Defina** `registerEntity: false` se você tem mais de uma classe de repository para a mesma entidade, em todas menos uma.

> Veja o [README principal](../README.pt-BR.md) para instalação, status dos adapters e uso básico.

[⬆️ Voltar ao topo](#top)
