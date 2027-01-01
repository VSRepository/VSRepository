# Changelog

All notable changes to this project will be documented in this file.

(Português) Todas as mudanças notáveis neste projeto serão documentadas neste arquivo.

---

## [3.0.0-dev.17] - 2027-01-01

### Added

- `VSRepository.resetContext(contextName?)`, to discard the global config and the registered entities of a context. With it, a second application in the same process, such as in tests, doesn't inherit the ones of the first, nor fails with "already registered". Repositories that already exist keep the context they were created in
- Optional static `resetContext(contextName?)` hook in `VSRepoAdapter`, for adapters that keep static state per context besides the global config. The core doesn't call it; `@vsrepo/nestjs` does, once per application

## [3.0.0-dev.17] - 2027-01-01 (Português)

### Adicionado

- `VSRepository.resetContext(contextName?)`, para descartar a config global e as entidades registradas de um contexto. Com ele, uma segunda aplicação no mesmo processo, como em testes, não herda as da primeira, nem falha com "already registered". Os repositories que já existem mantêm o contexto em que foram criados
- Hook estático opcional `resetContext(contextName?)` no `VSRepoAdapter`, para adapters que guardam estado estático por contexto além da config global. O core não o chama; o `@vsrepo/nestjs` chama, uma vez por aplicação

## [3.0.0-dev.16] - 2026-12-31

### Changed

- **BREAKING:** The minimum Node.js version is now **22.12** (it was 22), the first one where a CommonJS project can load the package with `require()` without a flag

### Fixed

- With `logLevel: DEBUG`, creating a repository no longer throws a `VSRepoError` of type `RELATIONS` when a dynamic method filters by a relation with `see`/`whereSee` in the `relationsConfig` whose repository wasn't created yet, or by a relation of the entity with itself. The error came from the preview of the args, which is only logged

## [3.0.0-dev.16] - 2026-12-31 (Português)

### Alterado

- **BREAKING:** A versão mínima do Node.js agora é a **22.12** (era a 22), a primeira em que um projeto CommonJS consegue carregar o pacote com `require()` sem uma flag

### Corrigido

- Com `logLevel: DEBUG`, criar um repository não lança mais um `VSRepoError` do tipo `RELATIONS` quando um método dinâmico filtra por uma relação com `see`/`whereSee` no `relationsConfig` cujo repository ainda não foi criado, ou por uma relação da entidade com ela mesma. O erro vinha do preview dos argumentos, que só é logado

## [3.0.0-dev.15] - 2026-12-29

### Added

- `skipIfResolved` option in `resolveDynamicMethods()`, to prevent the dynamic methods from being resolved again: when `true` and they were already resolved, it returns the result of the last resolution, without logging a `WARN`
- Optional `pk` in the `"to-one"` merge strategy: when the stored and the received objects have different values in it, the received one replaces the stored one instead of being merged into it. Without it, `{ id: 1, name: "Ana" }` and `{ id: 2 }` still result in `{ id: 2, name: "Ana" }`
- `VSBrackets`, to group conditions of the `VSRawQueryBuilder` in parentheses, with `not()` and `exists()`. `where`, `having` (and their variants) and the `on` of the joins accept an instance or a function that receives one: `qb.where("active = true").andWhere(b => b.where("role = 'admin'").orWhere("role = 'owner'"))`

### Changed

- **Breaking:** `lazyDynamicMethods` of `VSRepository` is `private` again instead of `protected`. Subclasses that read it to tell whether they have to call `resolveDynamicMethods()` can call `resolveDynamicMethods({ skipIfResolved: true })` instead
- **Breaking:** the field filters of the dynamic methods (`Like`, `In`, `GreaterThan`, ...) are now only recognized at the end of the field part, so fields like `likeCount`, `inStock` and `isActive` can be used with any filter, or without one. Before, `findByLikeCountGreaterThan` was read as the field `countGreaterThan` + `Like`, and not even `Equals` disambiguated it. Names with the filter before the field, such as `findByInStatus`, have to be changed to `findByStatusIn`
- **Breaking (types only):** the `target` of the `customFn` of a `"custom"` merge strategy is now typed as `T | undefined`, since the stored record may not have the field. Before, `(target, source) => [...target, ...source]` compiled and threw at runtime
- **Breaking (types only):** `between`, `in` and `notIn` of `VSRepoWhere` are now `readonly`, so they also accept `readonly` arrays and tuples, such as a `Between<T>`
- **Breaking:** the methods that write (`delete`, `update`, `upsert`, `softDelete`, `restore`, `increment`, ... and their `Many`/`ManyReturning` variants) and `merge()` now throw a `VSRepoError` of type `BASE` when the `where` is `undefined` or `null`, and the dynamic methods with `Where`, including the ones that read (`findWhere`, `deleteManyWhere`, ...), throw one of type `DYNAMIC`. Before, `deleteMany(undefined)` ran without a filter and **deleted every record**. To affect all of them, pass `{}`. The base methods that read, such as `find()` and `count()`, still accept no `where`, and the conditions of a dynamic method with `By` still accept `undefined`, as no restriction
- **Breaking (types only):** binary fields (`Uint8Array`, `Buffer`, `ArrayBuffer`, `DataView`, ...) are now scalars instead of relations, and are part of `Primitive`. They are in the return inferred by `InferMethodReturn` without being requested, take a value in the `where` instead of `_with`/`_without`, and are no longer accepted in `relations` nor in the `"to-one"` merge strategy
- `withDb()` and `DbArg` now accept `undefined` in their types, falling back to the repository's default client. With that, `getDb()` returns `ClientOrTransaction<T> | undefined`
- **Breaking:** a property set to `undefined` in a `mergeConfig` now inherits the value of the previous level (global or repository). Before, `merge(where, obj, { mergeConfig: { nullBehavior: undefined } })` discarded the repository's `nullBehavior` and went back to the default
- Removed the `deepmerge` dependency: the package no longer has runtime dependencies besides the `reflect-metadata` peer

### Fixed

- Conditions on the same field of a dynamic method no longer overwrite each other: from the second one on, they go in the `AND` of the `where`. Before, `deleteManyByStatusNotAndStatusNot("admin", "owner")` ran as `{ status: { not: "owner" } }` and **deleted the admins**; `findByStatusInAndStatusIn` joined the lists, `findByNameNotStartsWithAndNameNotEndsWith` only excluded the names that matched both, and an `IgnoreCase` applied to the other conditions of the field
- `get()`, `getOrThrow()`, `has()`, `patch()`, `combine()`, `remove()`, `softRemove()` and `recover()` now throw a `VSRepoError` of type `BASE` when the primary key is `undefined` or `null`. Before, the `where` reached the adapter as `{ [pk]: undefined }`, which would be treated as **no filter** and would affect a different record than intended
- Dynamic methods now throw a `VSRepoError` of type `DYNAMIC` when the `data`, `create` or `update` argument is `undefined` or `null`. Before, the argument was dropped and the next ones took its place: `upsertByName("a", undefined, { age: 2 })` sent the update data as the `create`
- An `undefined` `order` or `pagination` argument of a dynamic method (`Ordered`/`Paginated`) no longer discards the one in the `options`, nor the injected and default orderings. Before, `findByNamePaginated("a", undefined, { pagination: { limit: 3 } })` ran without a limit
- `getResultAndCount()` and `getCursorResult({ count: true })` of `VSQueryBuilder` now run the count with the same `db` and `adapterOptions` as the search, even if the builder is changed (e.g. `setDb()`) while they run
- `_every` with a filter that doesn't restrict anything, such as `{ title: { contains: undefined } }`, `{ AND: [] }` or `{ NOT: {} }`, is now ignored in relations with `see`/`whereSee`, as `_every: {}` already was. Before, it only matched the records whose related records were all hidden, so an empty optional search left out the ones with active records, and matched the wrong ones inside a `NOT`
- A field called `constructor` is no longer lost in the `where`, in the dynamic methods and in `merge()`/`combine()`. Before, `deleteMany({ constructor: "Ferrari" })` ran without a filter and **deleted every record**, and `findByConstructorGreaterThan(1)` also changed the global `Object`. The validation of the dynamic methods also reports it when the entity doesn't have that field
- `merge()` and `combine()` no longer change the received `obj` when a `pk` is repeated in a `"to-many"` list, including the ones of nested relations. Before, the items after the first one were merged into the object of the user. Class instances are the exception: they are never copied, since the ORM wouldn't recognize the copy of a managed entity
- The `"to-one"` merge strategy now keeps a class instance of the source as is when there is no stored value. Before, it became a plain object and lost its class
- A `@DynamicMethod` of a subclass now replaces the `@QueryMethod` of its parent with the same name, and vice versa. Before, the `@QueryMethod` always won, so the parent's SQL ran without the soft-delete filter, and a replaced `@DynamicMethod` was still resolved and validated
- The logger no longer throws when it logs an object with circular references, which now appear as `[Circular]`, or one that can't be serialized. Before, a circular error or `adapterOptions` threw a `TypeError` that hid the original error, or made a query fail only with the `DEBUG` level
- `withRecursive()` and `orderBy()` of `VSRawQueryBuilder` no longer change the builder when they throw. Before, the `with` became `recursive`, and the items of the `orderBy` list before the invalid one were added
- `query()` now throws a `VSRepoError` of type `BASE` when the query isn't a string or a `VSql`, also with `vsPlaceholders`. Before, it threw a `TypeError`
- `vsPlaceholders` now recognizes comments (`-- ...` and `/* ... */`) and identifiers in double quotes: an apostrophe in one of them, such as `-- don't` or `"owner's id"`, no longer hides the `?N` that come after it, and a `?N` inside them is no longer a placeholder. Before, the hidden ones reached the database as they were, and in SQLite the query could run with the value of another parameter. When a `?N` is inside quotes and the query has an unpaired quote (e.g. with `[owner's id]`), a `VSRepoError` of type `VS_PLACEHOLDERS` is now thrown, since it may have been hidden
- The `equals` of `VSRepoWhere` now accepts `null` in the types for optional fields (`nick?: string`), as the direct value (`{ nick: null }`) and `not` already did
- `VSRawQueryBuilder.orderBy()` now throws a `VSRepoError` of type `QUERY_BUILDER` when the direction isn't `asc` or `desc` (in any casing). Before, any string was inserted into the query as-is, which allowed **SQL injection** when the direction came from user input. The direction is also generated in lowercase now, like the other keywords
- `VSql.sql` now throws a `VSRepoError` of type `VSQL` when the template has an invalid escape sequence, such as `\u` or `\x` without the hex digits. Before, the whole text chunk with the sequence was silently replaced by an empty string, and the query could run without part of its conditions
- `Where` followed by `OrderBy` in the name of a dynamic method, such as `findWhereOrderByCreatedAtDesc` and `findOneWhereOrderByName`: the separator is now the first `By` or `Where` in the name. Before, the `By` of `OrderBy` was used, and `findOneWhereOrderByName({ age: 1 })` ran as `{ name: { age: 1 } }`
- `after()` and `before()` of `VSQueryBuilder` now accept the field's nullability in their types (e.g. `deletedAt: Date | null`), so the last item of a page can be passed as is. A `null` in a field of the `orderBy` still throws
- Items with a `null` `pk` are no longer lost in the `"to-many"` merge strategy: they are now treated as items without a `pk`. Before, all of them were taken as the same item and only the last one was kept

## [3.0.0-dev.15] - 2026-12-29 (Português)

### Adicionado

- Option `skipIfResolved` no `resolveDynamicMethods()`, para evitar que os métodos dinâmicos sejam resolvidos de novo: quando `true` e eles já foram resolvidos, retorna o resultado da última resolução, sem logar um `WARN`
- `pk` opcional na estratégia de merge `"to-one"`: quando o objeto armazenado e o recebido têm valores diferentes nele, o recebido substitui o armazenado em vez de ser mesclado nele. Sem ele, `{ id: 1, name: "Ana" }` e `{ id: 2 }` continuam resultando em `{ id: 2, name: "Ana" }`
- `VSBrackets`, para agrupar condições do `VSRawQueryBuilder` entre parênteses, com `not()` e `exists()`. `where`, `having` (e suas variantes) e o `on` dos joins aceitam uma instância ou uma função que recebe uma: `qb.where("active = true").andWhere(b => b.where("role = 'admin'").orWhere("role = 'owner'"))`

### Alterado

- **Breaking:** o `lazyDynamicMethods` do `VSRepository` voltou a ser `private` em vez de `protected`. Subclasses que o liam para saber se precisavam chamar o `resolveDynamicMethods()` podem chamar `resolveDynamicMethods({ skipIfResolved: true })` no lugar
- **Breaking:** os filtros de campo dos métodos dinâmicos (`Like`, `In`, `GreaterThan`, ...) agora só são reconhecidos no fim da parte do campo, então campos como `likeCount`, `inStock` e `isActive` podem ser usados com qualquer filtro, ou sem nenhum. Antes, `findByLikeCountGreaterThan` era lido como o campo `countGreaterThan` + `Like`, e nem o `Equals` desambiguava. Nomes com o filtro antes do campo, como `findByInStatus`, precisam mudar para `findByStatusIn`
- **Breaking (só nos tipos):** o `target` da `customFn` da estratégia de merge `"custom"` agora é tipado como `T | undefined`, já que o registro armazenado pode não ter o campo. Antes, `(target, source) => [...target, ...source]` compilava e lançava em runtime
- **Breaking (só nos tipos):** `between`, `in` e `notIn` do `VSRepoWhere` agora são `readonly`, então também aceitam arrays e tuplas `readonly`, como um `Between<T>`
- **Breaking:** os métodos que escrevem (`delete`, `update`, `upsert`, `softDelete`, `restore`, `increment`, ... e as variantes `Many`/`ManyReturning`) e o `merge()` agora lançam um `VSRepoError` do tipo `BASE` quando o `where` é `undefined` ou `null`, e os métodos dinâmicos com `Where`, inclusive os de leitura (`findWhere`, `deleteManyWhere`, ...), lançam um do tipo `DYNAMIC`. Antes, `deleteMany(undefined)` rodava sem filtro e **removia todos os registros**. Para afetar todos, passe `{}`. Os métodos base de leitura, como `find()` e `count()`, continuam aceitando a falta do `where`, e as condições de um método dinâmico com `By` continuam aceitando `undefined`, como nenhuma restrição
- **Breaking (só nos tipos):** campos binários (`Uint8Array`, `Buffer`, `ArrayBuffer`, `DataView`, ...) agora são escalares em vez de relações, e fazem parte do `Primitive`. Eles aparecem no retorno inferido pelo `InferMethodReturn` sem precisar ser pedidos, recebem um valor no `where` em vez de `_with`/`_without`, e não são mais aceitos em `relations` nem na estratégia de merge `"to-one"`
- O `withDb()` e o `DbArg` agora aceitam `undefined` nos tipos, usando o client padrão do repository. Com isso, o `getDb()` retorna `ClientOrTransaction<T> | undefined`
- **Breaking:** uma propriedade `undefined` em um `mergeConfig` agora herda o valor do nível anterior (global ou repository). Antes, `merge(where, obj, { mergeConfig: { nullBehavior: undefined } })` descartava o `nullBehavior` do repository e voltava para o padrão
- Removida a dependência `deepmerge`: o pacote não tem mais dependências de runtime além do peer `reflect-metadata`

### Corrigido

- Condições no mesmo campo de um método dinâmico não se sobrescrevem mais: a partir da segunda, elas vão no `AND` do `where`. Antes, `deleteManyByStatusNotAndStatusNot("admin", "owner")` rodava como `{ status: { not: "owner" } }` e **removia os admins**; `findByStatusInAndStatusIn` juntava as listas, `findByNameNotStartsWithAndNameNotEndsWith` só excluía os nomes que atendiam às duas, e um `IgnoreCase` valia para as outras condições do campo
- `get()`, `getOrThrow()`, `has()`, `patch()`, `combine()`, `remove()`, `softRemove()` e `recover()` agora lançam um `VSRepoError` do tipo `BASE` quando a chave primária é `undefined` ou `null`. Antes, o `where` chegava ao adapter como `{ [pk]: undefined }`, o que seria tratado como **nenhum filtro** e afetaria um registro diferente do pretendido
- Os métodos dinâmicos agora lançam um `VSRepoError` do tipo `DYNAMIC` quando o argumento `data`, `create` ou `update` é `undefined` ou `null`. Antes, o argumento era descartado e os seguintes ocupavam o lugar dele: `upsertByName("a", undefined, { age: 2 })` enviava os dados do update como `create`
- Um argumento `order` ou `pagination` `undefined` de um método dinâmico (`Ordered`/`Paginated`) não descarta mais o das `options`, nem as ordenações injetada e padrão. Antes, `findByNamePaginated("a", undefined, { pagination: { limit: 3 } })` rodava sem limite
- O `getResultAndCount()` e o `getCursorResult({ count: true })` do `VSQueryBuilder` agora rodam a contagem com o mesmo `db` e as mesmas `adapterOptions` da busca, mesmo que o builder seja alterado (ex.: `setDb()`) enquanto rodam
- O `_every` com um filtro que não restringe nada, como `{ title: { contains: undefined } }`, `{ AND: [] }` ou `{ NOT: {} }`, agora é ignorado em relações com `see`/`whereSee`, como o `_every: {}` já era. Antes, ele só trazia os registros em que todos os relacionados estavam ocultos, então uma busca opcional vazia deixava de fora os que tinham relacionados ativos, e trazia os errados dentro de um `NOT`
- Um campo chamado `constructor` não se perde mais no `where`, nos métodos dinâmicos e no `merge()`/`combine()`. Antes, `deleteMany({ constructor: "Ferrari" })` rodava sem filtro e **removia todos os registros**, e `findByConstructorGreaterThan(1)` também alterava o `Object` global. A validação dos métodos dinâmicos também o aponta quando a entidade não tem esse campo
- O `merge()` e o `combine()` não alteram mais o `obj` recebido quando uma `pk` se repete em uma lista `"to-many"`, inclusive nas relações aninhadas. Antes, os itens depois do primeiro eram mesclados no objeto do usuário. Instâncias de classe são a exceção: elas nunca são copiadas, já que o ORM não reconheceria a cópia de uma entidade gerenciada
- A estratégia de merge `"to-one"` agora mantém uma instância de classe da origem como está quando não há valor armazenado. Antes, ela virava um objeto comum e perdia a classe
- O `@DynamicMethod` de uma subclasse agora substitui o `@QueryMethod` do pai com o mesmo nome, e vice-versa. Antes, o `@QueryMethod` sempre vencia, então o SQL do pai rodava sem o filtro de soft-delete, e um `@DynamicMethod` substituído ainda era resolvido e validado
- O logger não lança mais ao logar um objeto com referências circulares, que agora aparecem como `[Circular]`, ou um que não pode ser serializado. Antes, um erro ou `adapterOptions` circular lançava um `TypeError` que escondia o erro original, ou fazia uma query falhar só com o nível `DEBUG`
- O `withRecursive()` e o `orderBy()` do `VSRawQueryBuilder` não alteram mais o builder quando lançam. Antes, o `with` virava `recursive`, e os itens da lista do `orderBy` anteriores ao inválido eram adicionados
- O `query()` agora lança um `VSRepoError` do tipo `BASE` quando a query não é uma string nem um `VSql`, também com `vsPlaceholders`. Antes, ele lançava um `TypeError`
- O `vsPlaceholders` agora reconhece comentários (`-- ...` e `/* ... */`) e identificadores entre aspas duplas: um apóstrofo em um deles, como `-- don't` ou `"owner's id"`, não esconde mais os `?N` que vêm depois, e um `?N` dentro deles não é mais um placeholder. Antes, os escondidos chegavam ao banco como estavam, e no SQLite a query podia rodar com o valor de outro parâmetro. Quando um `?N` está entre aspas e a query tem uma aspa sem par (ex.: com `[owner's id]`), um `VSRepoError` do tipo `VS_PLACEHOLDERS` agora é lançado, já que ele pode ter sido escondido
- O `equals` do `VSRepoWhere` agora aceita `null` nos tipos para campos opcionais (`nick?: string`), como o valor direto (`{ nick: null }`) e o `not` já aceitavam
- O `VSRawQueryBuilder.orderBy()` agora lança um `VSRepoError` do tipo `QUERY_BUILDER` quando a direção não é `asc` nem `desc` (em maiúsculas ou minúsculas). Antes, qualquer string era inserida na query como estava, o que permitia **SQL injection** quando a direção vinha da entrada do usuário. A direção também passa a ser gerada em minúsculas, como as outras palavras-chave
- O `VSql.sql` agora lança um `VSRepoError` do tipo `VSQL` quando o template tem uma sequência de escape inválida, como `\u` ou `\x` sem os dígitos hexadecimais. Antes, todo o trecho de texto com a sequência era trocado silenciosamente por uma string vazia, e a query podia rodar sem parte das condições
- `Where` seguido de `OrderBy` no nome de um método dinâmico, como `findWhereOrderByCreatedAtDesc` e `findOneWhereOrderByName`: o separador agora é o primeiro `By` ou `Where` do nome. Antes, o `By` do `OrderBy` era usado, e `findOneWhereOrderByName({ age: 1 })` rodava como `{ name: { age: 1 } }`
- O `after()` e o `before()` do `VSQueryBuilder` agora aceitam, nos tipos, a nulabilidade do campo (ex.: `deletedAt: Date | null`), então o último item de uma página pode ser passado como está. Um `null` em um campo do `orderBy` continua lançando
- Itens com `pk` `null` não se perdem mais na estratégia de merge `"to-many"`: agora são tratados como itens sem `pk`. Antes, todos eram tomados como o mesmo item e só o último era mantido

---

## [3.0.0-dev.14] - 2026-12-26

### Added

- `AND`, `OR` and `NOT` inside the relation filters (`_some`, `_every`, `_none`, `_with` and `_without`) of `VSRepoWhere`, at any depth. **For adapters:** the filter of a relation operator is now a whole `VSRepoWhere`, so it has to be translated recursively, like the top level
- `whereSee` in `relationsConfig` and in the `relationsOptions` of a call: the soft-delete visibility of the related records in the relation filters (`_some`, `_every`, `_none`, `_with` and `_without`). It defaults to the `see` of the relation, applies to every operation that receives a `where`, writes included, and doesn't need the relation to be loaded. Required to-one relations accept it too
- `relationsOptions` in `RestrictMethodOptions` (`count`, `exists`, `updateMany`, `deleteMany`, ...), to set the `whereSee` of the call
- `VSRepoRequiredRelationConfig` type
- `softDeleteManyReturning()` and `restoreManyReturning()` base methods: same as `softDeleteMany()` and `restoreMany()`, but return the updated records. Adapters don't have to change, since they use `updateManyReturning()`

### Changed

- **Breaking:** the `see` of `relationsConfig` and `relationsOptions` now also applies to the relation filters of the `where`, in reads and writes. With `see: "active"`, `deleteMany({ posts: { _none: {} } })` includes the users that only have soft-deleted posts. Set `whereSee: "all"` to keep the previous behavior

### Fixed

- The soft-delete filter of `see` no longer replaces a filter on the same field: it now goes in the `AND` of the `where`. Before, `deleteMany({ deletedAt: { lt: date } })` without `see: "all"` ran as `{ deletedAt: null }` and **deleted every active record**; now it matches nothing. The same goes for the `where` of loaded relations
- Class instances in a `where` or in the arguments of a dynamic method, such as `Decimal` and `Uint8Array`, are no longer turned into plain objects

### Documentation

- Logical operators inside relation filters, and the `_with` of records without the relation, in the "Writing your own adapter" guide
- Rules every adapter must follow for empty filters, `null` values, the native soft-delete of the ORM, `ignoreCase` and unsupported options, in the "Writing your own adapter" guide
- "Soft-delete in relation filters" section in the "Base methods" guide
- "Saving records with hidden relations" section in the "Base methods" guide: how to change a relation without losing its soft-deleted records

## [3.0.0-dev.14] - 2026-12-26 (Português)

### Adicionado

- `AND`, `OR` e `NOT` dentro dos filtros de relação (`_some`, `_every`, `_none`, `_with` e `_without`) do `VSRepoWhere`, em qualquer profundidade. **Para adapters:** o filtro de um operador de relação agora é um `VSRepoWhere` completo, então precisa ser traduzido recursivamente, como o nível principal
- `whereSee` no `relationsConfig` e no `relationsOptions` de uma chamada: a visibilidade de soft-delete dos registros relacionados nos filtros de relação (`_some`, `_every`, `_none`, `_with` e `_without`). Por padrão é igual ao `see` da relação, vale para toda operação que recebe um `where`, inclusive escritas, e não exige que a relação seja carregada. Relações to-one obrigatórias também o aceitam
- `relationsOptions` no `RestrictMethodOptions` (`count`, `exists`, `updateMany`, `deleteMany`, ...), para definir o `whereSee` da chamada
- Tipo `VSRepoRequiredRelationConfig`
- Métodos base `softDeleteManyReturning()` e `restoreManyReturning()`: iguais ao `softDeleteMany()` e ao `restoreMany()`, mas retornam os registros atualizados. Os adapters não precisam mudar, já que eles usam o `updateManyReturning()`

### Alterado

- **Breaking:** o `see` do `relationsConfig` e do `relationsOptions` agora também vale para os filtros de relação do `where`, em leituras e escritas. Com `see: "active"`, `deleteMany({ posts: { _none: {} } })` inclui os usuários que só têm posts com soft-delete. Defina `whereSee: "all"` para manter o comportamento anterior

### Corrigido

- O filtro de soft-delete do `see` não substitui mais um filtro no mesmo campo: agora ele vai no `AND` do `where`. Antes, `deleteMany({ deletedAt: { lt: data } })` sem `see: "all"` rodava como `{ deletedAt: null }` e **removia todos os registros ativos**; agora não encontra nada. O mesmo vale para o `where` das relações carregadas
- Instâncias de classe em um `where` ou nos argumentos de um método dinâmico, como `Decimal` e `Uint8Array`, não são mais transformadas em objetos comuns

### Documentação

- Operadores lógicos dentro dos filtros de relação, e o `_with` de registros sem a relação, no guia "Escrevendo seu próprio adapter"
- Regras que todo adapter precisa seguir para filtros vazios, valores `null`, o soft-delete nativo do ORM, o `ignoreCase` e options sem suporte, no guia "Escrevendo seu próprio adapter"
- Seção "Soft-delete nos filtros de relation" no guia "Métodos base"
- Seção "Salvando registros com relations escondidas" no guia "Métodos base": como alterar uma relation sem perder os registros dela com soft-delete

---

## [3.0.0-dev.13] - 2026-12-24

### Added

- `relationsConfig` option in the repository config: the default behavior of the relations of the entity when they are loaded. Its `see` (`"active"`, `"removed"` or `"all"`, the default) is the soft-delete visibility of the related records, which used to always come whole. Only to-many and optional to-one relations can be configured, and nested relations follow the `relationsConfig` of the repository of the entity that owns them. `merge()` and `combine()` ignore it, since their result is meant to be saved, unless the relation sets `applyOnMerge: true`
- `see` in the `relationsOptions` of to-many and optional to-one relations, which overrides the one of `relationsConfig` for that call. It works on base methods, dynamic methods and the query builder. The core turns it into the `where` of the relation, so adapters receive no `see` there
- `registerEntity` option in the repository config (`true` by default): whether the repository represents its entity in the context, which is how other repositories find the soft-delete field and the `relationsConfig` of the entities they load as relations
- Contexts: `contextName` option in the repository config and optional second argument of `VSRepository.setGlobalConfig(config, contextName?)`. Each context has its own global configuration and its own registered entities
- `getContextName?()` optional method in the `VSRepoAdapter` contract, returning the context the adapter was configured with, used by repositories that don't set a `contextName`. The optional static `setGlobalConfig?` hook also receives a `contextName?` now
- `entityReference?` in `VSRepoRelationField` (`getEntityFields()`), identifying the related entity with the same value its adapter returns from `getEntityReference()`
- `VSRepoErrorType.RELATIONS`: thrown when `see` is `"active"` or `"removed"` on a loaded relation and the repository of the related entity isn't registered in the context, doesn't have `@EnableSoftDelete`, or can't be identified
- `VSRepoRelationsConfig` and `VSRepoRelationConfig` types

### Changed

- **Breaking for adapters:** new abstract method `getEntityReference()` in the `VSRepoAdapter` contract, returning a value that identifies the entity (e.g. its class or the model name). A repository whose adapter doesn't implement it throws a `VSRepoError` on construction, unless it sets `registerEntity: false`
- **Breaking:** an entity can only be registered by one repository class per context. Instantiating a second one, with a different class name, throws a `VSRepoError`; set `registerEntity: false` in one of them
- `getEntityFields()` is now always called once in the constructor of the repository, instead of when the dynamic methods are resolved
- `lazyDynamicMethods` of `VSRepository` is now `protected` instead of `private`, so subclasses can tell whether they have to call `resolveDynamicMethods()`

### Documentation

- Documented soft-delete in loaded relations, registered entities and contexts (`docs/base-methods.md` and `docs/base-methods.pt-BR.md`), and the changes to the adapter contract (`docs/writing-an-adapter.md` and `docs/writing-an-adapter.pt-BR.md`). The guides on `relationsOptions`, the query builder, errors, utility types and the v2 → v3 migration were updated accordingly

## [3.0.0-dev.13] - 2026-12-24 (Português)

### Adicionado

- Option `relationsConfig` na config do repository: o comportamento padrão das relations da entidade quando são carregadas. O `see` dela (`"active"`, `"removed"` ou `"all"`, o padrão) é a visibilidade de soft-delete dos registros relacionados, que antes sempre vinham todos. Só relations to-many e to-one opcionais podem ser configuradas, e relations aninhadas seguem o `relationsConfig` do repository da entidade dona delas. O `merge()` e o `combine()` o ignoram, já que o resultado deles é feito para ser salvo, a menos que a relation defina `applyOnMerge: true`
- `see` no `relationsOptions` de relations to-many e to-one opcionais, que sobrescreve o do `relationsConfig` naquela chamada. Funciona nos métodos base, nos métodos dinâmicos e no query builder. O core o transforma no `where` da relation, então os adapters não recebem nenhum `see` ali
- Option `registerEntity` na config do repository (`true` por padrão): se o repository representa a sua entidade no contexto, que é como os outros repositories encontram o campo de soft-delete e o `relationsConfig` das entidades que carregam como relations
- Contextos: option `contextName` na config do repository e segundo argumento opcional do `VSRepository.setGlobalConfig(config, contextName?)`. Cada contexto tem a sua própria configuração global e as suas próprias entidades registradas
- Método opcional `getContextName?()` no contrato `VSRepoAdapter`, que retorna o contexto com que o adapter foi configurado, usado pelos repositories que não definem um `contextName`. O hook estático opcional `setGlobalConfig?` agora também recebe um `contextName?`
- `entityReference?` no `VSRepoRelationField` (`getEntityFields()`), que identifica a entidade relacionada com o mesmo valor que o adapter dela retorna no `getEntityReference()`
- `VSRepoErrorType.RELATIONS`: lançado quando o `see` é `"active"` ou `"removed"` em uma relation carregada e o repository da entidade relacionada não está registrado no contexto, não tem `@EnableSoftDelete` ou não pode ser identificado
- Tipos `VSRepoRelationsConfig` e `VSRepoRelationConfig`

### Alterado

- **Breaking para adapters:** novo método abstrato `getEntityReference()` no contrato `VSRepoAdapter`, que retorna um valor que identifica a entidade (ex.: a classe dela ou o nome do model). Um repository cujo adapter não o implementa lança um `VSRepoError` na construção, a menos que defina `registerEntity: false`
- **Breaking:** uma entidade só pode ser registrada por uma classe de repository por contexto. Instanciar uma segunda, com outro nome de classe, lança um `VSRepoError`; defina `registerEntity: false` em uma delas
- O `getEntityFields()` agora é sempre chamado uma vez no construtor do repository, em vez de quando os métodos dinâmicos são resolvidos
- `lazyDynamicMethods` do `VSRepository` agora é `protected` em vez de `private`, para que as subclasses saibam se precisam chamar o `resolveDynamicMethods()`

### Documentação

- Documentados o soft-delete nas relations carregadas, as entidades registradas e os contextos (`docs/base-methods.md` e `docs/base-methods.pt-BR.md`), e as mudanças no contrato do adapter (`docs/writing-an-adapter.md` e `docs/writing-an-adapter.pt-BR.md`). Os guias de `relationsOptions`, query builder, erros, tipos utilitários e da migração v2 → v3 foram atualizados de acordo

---

## [3.0.0-dev.12] - 2026-12-21

### Added

- `detachDbClient?(db)` optional static hook in the `VSRepoAdapter` contract (and in `VSRepoAdapterConstructor`), for ORMs that propagate the active transaction through the async context, like MikroORM, where `getDbClient()` returns `em.getContext()` (the active transaction) and so no client outside of it is available while one is open. It returns a client that takes part in no transaction, on which `execInTransaction()` opens a new, independent one. `@vsrepo/nestjs` uses it for the `REQUIRES_NEW` and `NOT_SUPPORTED` propagations; ORMs without such a context, like Prisma, don't need it

## [3.0.0-dev.12] - 2026-12-21 (Português)

### Adicionado

- Hook estático opcional `detachDbClient?(db)` no contrato `VSRepoAdapter` (e no `VSRepoAdapterConstructor`), para ORMs que propagam a transação ativa pelo contexto assíncrono, como o MikroORM, em que o `getDbClient()` retorna o `em.getContext()` (a transação ativa) e por isso não há client fora dela enquanto uma está aberta. Ele retorna um client que não participa de nenhuma transação, no qual o `execInTransaction()` abre uma nova e independente. O `@vsrepo/nestjs` o usa nas propagations `REQUIRES_NEW` e `NOT_SUPPORTED`; ORMs sem esse contexto, como o Prisma, não precisam dele

---

## [3.0.0-dev.11] - 2026-12-20

### Added

- `incrementManyReturning`, `decrementManyReturning`, `multiplyManyReturning` and `divideManyReturning` abstract methods in the `VSRepoAdapter` contract: the `*ManyReturning` counterparts of `incrementMany`, `decrementMany`, `multiplyMany` and `divideMany`, which apply the arithmetic operation to every record matching `where` and resolve to the updated records (`T[]`) instead of how many were affected, like `updateManyReturning` does for `updateMany`. They receive `(field, value, where, options?)`, with `field` restricted to `NumericKeys<T>` and `options` typed as `SimpleAdapterMethodOptions<T>`. Adapters must implement them
- `incrementManyReturning`, `decrementManyReturning`, `multiplyManyReturning` and `divideManyReturning` methods in `VSRepository`: like `incrementMany`, `decrementMany`, `multiplyMany` and `divideMany`, but they resolve to the updated records (`Entity[]`) instead of how many were affected. They take `(field, value, where, options?)`, accept `SimpleMethodOptions` (so `select`, `relations`, `relationsOptions`, `see`, `db` and `adapterOptions`) and delegate to the matching adapter methods
- `getEntityFields?()` optional method in the `VSRepoAdapter` contract, returning a `VSRepoEntityFields`: the scalar fields of the entity and, optionally, its relations (by name, each with an optional `kind` — `"to-one"` or `"to-many"` — and an optional lazy `scalarFields()`). The core only knows the entity at the type level, so this is how it learns its structure at runtime. Anything the adapter doesn't know can be left out, and the checks that depend on it are skipped. Embedded objects are described as to-one relations. The `VSRepoEntityFields` and `VSRepoRelationField` types are exported
- Fail-fast validation of dynamic methods: when the repository resolves them, every field in the method names (conditions, relation modifiers like `findByAddressWithCity`, and the `OrderBy`) is checked against `getEntityFields()`. All the problems of the repository are collected and reported at once in a single `VSRepoError` of the new `VSRepoErrorType.VALIDATION` type, with a "Did you mean" suggestion when there is a close match and, for fields named like an operator (`inStock`, `checkIn`, `isActive`), a hint to disambiguate with `Equals`
- `validateDynamicMethods` option (`boolean | "warn"`, enabled by default) in the repository config and in `VSRepository.setGlobalConfig()`: `true` throws, `"warn"` only logs the problems and `false` disables the validation. The `validate` option of `@DynamicMethod` overrides it per method

### Changed

- **Breaking for adapters:** since `validateDynamicMethods` is enabled by default, a repository that has dynamic methods now throws a `VSRepoError` on construction if its adapter doesn't implement `getEntityFields()`

### Documentation

- Documented the new `*ManyReturning` atomic methods in the adapter contract overview (`docs/writing-an-adapter.md` and `docs/writing-an-adapter.pt-BR.md`), in the numeric methods of `VSRepository` (`docs/base-methods.md` and `docs/base-methods.pt-BR.md`) and in the v2 → v3 migration guides (`docs/migrating-from-v2-to-v3.md` and `docs/migrating-from-v2-to-v3.pt-BR.md`)

## [3.0.0-dev.11] - 2026-12-20 (Português)

### Adicionado

- Métodos abstratos `incrementManyReturning`, `decrementManyReturning`, `multiplyManyReturning` e `divideManyReturning` no contrato `VSRepoAdapter`: as versões `*ManyReturning` de `incrementMany`, `decrementMany`, `multiplyMany` e `divideMany`, que aplicam a operação aritmética a todos os registros que baterem em `where` e resolvem para os registros atualizados (`T[]`) em vez de quantos foram afetados, igual ao que o `updateManyReturning` faz em relação ao `updateMany`. Recebem `(field, value, where, options?)`, com `field` restrito a `NumericKeys<T>` e `options` tipado como `SimpleAdapterMethodOptions<T>`. Os adapters devem implementá-los
- Métodos `incrementManyReturning`, `decrementManyReturning`, `multiplyManyReturning` e `divideManyReturning` no `VSRepository`: como `incrementMany`, `decrementMany`, `multiplyMany` e `divideMany`, mas resolvem para os registros atualizados (`Entity[]`) em vez de quantos foram afetados. Recebem `(field, value, where, options?)`, aceitam `SimpleMethodOptions` (ou seja, `select`, `relations`, `relationsOptions`, `see`, `db` e `adapterOptions`) e delegam para os métodos correspondentes do adapter
- Método opcional `getEntityFields?()` no contrato `VSRepoAdapter`, que retorna um `VSRepoEntityFields`: os campos escalares da entidade e, opcionalmente, suas relations (por nome, cada uma com um `kind` opcional — `"to-one"` ou `"to-many"` — e um `scalarFields()` lazy opcional). O core só conhece a entidade no nível de tipos, então é assim que ele descobre a estrutura em runtime. O que o adapter não souber pode ser omitido, e as checagens que dependem disso são puladas. Objetos embedded são descritos como relations to-one. Os tipos `VSRepoEntityFields` e `VSRepoRelationField` são exportados
- Validação fail-fast dos métodos dinâmicos: quando o repository os resolve, todo campo presente nos nomes dos métodos (condições, modificadores de relation como `findByAddressWithCity` e o `OrderBy`) é conferido com o `getEntityFields()`. Todos os problemas do repository são coletados e reportados de uma vez em um único `VSRepoError` do novo tipo `VSRepoErrorType.VALIDATION`, com uma sugestão "Did you mean" quando existe algo parecido e, para campos com nome parecido com um operador (`inStock`, `checkIn`, `isActive`), uma dica para desambiguar com `Equals`
- Option `validateDynamicMethods` (`boolean | "warn"`, habilitada por padrão) na config do repository e no `VSRepository.setGlobalConfig()`: `true` lança, `"warn"` apenas loga os problemas e `false` desabilita a validação. A option `validate` do `@DynamicMethod` sobrescreve por método

### Alterado

- **Breaking para adapters:** como o `validateDynamicMethods` vem habilitado por padrão, um repository que tem métodos dinâmicos agora lança um `VSRepoError` na construção se o adapter não implementar `getEntityFields()`

### Documentação

- Documentados os novos métodos atômicos `*ManyReturning` na visão geral do contrato do adapter (`docs/writing-an-adapter.md` e `docs/writing-an-adapter.pt-BR.md`), nos métodos numéricos do `VSRepository` (`docs/base-methods.md` e `docs/base-methods.pt-BR.md`) e nos guias de migração v2 → v3 (`docs/migrating-from-v2-to-v3.md` e `docs/migrating-from-v2-to-v3.pt-BR.md`)

---

## [3.0.0-dev.10] - 2026-12-13

### Added

- `getCursorResult(options?)` method in `VSQueryBuilder`: cursor (keyset) pagination like MikroORM's `findByCursor()`. The page size is the builder's `limit()` (required) and the direction is set with the new `after(position?)` (forwards, the default) and `before(position?)` (backwards) methods — the last one called prevails — which accept a base64url-encoded cursor (the `startCursor`/`endCursor` of a page) or an object with the values of the `orderBy` fields. It resolves to a `CursorResult` (`items`, `startCursor`, `endCursor`, `hasNextPage`, `hasPrevPage` and `totalCount`, which only exists, and only runs a count, with the `count: true` option, the only one it has). It needs an `orderBy` of scalar, non-null fields (no tiebreaker is added) and doesn't support `offset`
- `CursorResult`, `CursorOptions`, `CursorPosition` and `CursorValues` utility types, for the new `getCursorResult()`
- `Between<T>` utility type: a `readonly [T, T]` tuple (`T` is a `NumericLike` — `number`, `bigint` or `DecimalLike` — or a `Date`) for declaring dynamic methods that filter by the `Between`/`NotBetween` filter, e.g. `findByAgeBetween: (age: Between<number>) => ...`

### Changed

- `OrderByField` no longer limits the nesting of to-one relations to 3 levels: the `Depth` type parameter was removed, so a to-one relation can be ordered by at any depth (e.g. `{ manager: { manager: { manager: { manager: { name: "asc" } } } } }`), the same way `where` and `relations` already work
- **BREAKING:** batch operations (`createMany`, `updateMany`, `deleteMany`, `softDeleteMany`, `restoreMany` and the numeric `*Many` methods, including their dynamic-method variants) now resolve to a plain `number` — how many records were affected — instead of a `CountResult` (`{ count: number }`), matching `count()` and modifying queries. The `CountResult` type was removed; adapters must now return the number directly (e.g. a Prisma adapter returns `(await prisma.user.deleteMany(...)).count`)
- **BREAKING:** the `VSSql` class was renamed to `VSql` (the `VSRepoErrorType.VSSQL` error type to `VSRepoErrorType.VSQL`, and `VSRawQueryBuilder.toVSSql()` to `toVSql()`). Update imports, `type` checks and `toVSSql()` calls accordingly

### Fixed

- `findAndCount` now forwards `adapterOptions` to the underlying `count` call too (it was only forwarded to `findMany`), so ORM-specific options reach both queries — matching what `findAndCountBy…`/`findAndCountWhere…` and `getResultAndCount()` already did

### Documentation

- Documented that `findAndCount` forwards `adapterOptions` to both the `findMany` and the `count` queries (`docs/base-methods.md` and `docs/base-methods.pt-BR.md`)
- Documented `getCursorResult()` and the cursor types (`docs/query-builder.md`, `docs/utility-types.md` and their `pt-BR` versions)

## [3.0.0-dev.10] - 2026-12-13 (Português)

### Adicionado

- Método `getCursorResult(options?)` no `VSQueryBuilder`: paginação por cursor (keyset) tipo o `findByCursor()` do MikroORM. O tamanho da página é o `limit()` do builder (obrigatório) e a direção é definida pelos novos métodos `after(position?)` (para frente, o padrão) e `before(position?)` (para trás) — vale o último chamado —, que aceitam um cursor codificado em base64url (o `startCursor`/`endCursor` de uma página) ou um objeto com os valores dos campos do `orderBy`. Resolve para um `CursorResult` (`items`, `startCursor`, `endCursor`, `hasNextPage`, `hasPrevPage` e `totalCount`, que só existe, e só roda um count, com a opção `count: true`, a única que ele tem). Precisa de um `orderBy` de campos escalares e não nulos (nenhum critério de desempate é adicionado) e não suporta `offset`
- Tipos utilitários `CursorResult`, `CursorOptions`, `CursorPosition` e `CursorValues`, para o novo `getCursorResult()`
- Tipo utilitário `Between<T>`: uma tupla `readonly [T, T]` (`T` é um `NumericLike` — `number`, `bigint` ou `DecimalLike` — ou uma `Date`) para declarar métodos dinâmicos que filtram pelo filtro `Between`/`NotBetween`, ex.: `findByAgeBetween: (age: Between<number>) => ...`

### Alterado

- `OrderByField` não limita mais o aninhamento de relações to-one a 3 níveis: o parâmetro de tipo `Depth` foi removido, então é possível ordenar por uma relação to-one em qualquer profundidade (ex.: `{ manager: { manager: { manager: { manager: { name: "asc" } } } } }`), do mesmo jeito que `where` e `relations` já funcionam
- **BREAKING:** as operações em lote (`createMany`, `updateMany`, `deleteMany`, `softDeleteMany`, `restoreMany` e os métodos numéricos `*Many`, incluindo suas variantes de dynamic methods) agora resolvem para um `number` puro — quantos registros foram afetados — em vez de um `CountResult` (`{ count: number }`), igual ao `count()` e às queries modifying. O tipo `CountResult` foi removido; os adapters agora devem retornar o número direto (ex.: um adapter Prisma retorna `(await prisma.user.deleteMany(...)).count`)
- **BREAKING:** a classe `VSSql` foi renomeada para `VSql` (o tipo de erro `VSRepoErrorType.VSSQL` para `VSRepoErrorType.VSQL`, e o `VSRawQueryBuilder.toVSSql()` para `toVSql()`). Atualize os imports, as checagens de `type` e as chamadas a `toVSSql()` conforme necessário

### Corrigido

- O `findAndCount` agora repassa o `adapterOptions` também para a chamada de `count` (antes só era repassado ao `findMany`), então as options específicas do ORM chegam às duas queries — igual ao que `findAndCountBy…`/`findAndCountWhere…` e `getResultAndCount()` já faziam

### Documentação

- Documentado que o `findAndCount` repassa o `adapterOptions` para as queries de `findMany` e de `count` (`docs/base-methods.md` e `docs/base-methods.pt-BR.md`)
- Documentado o `getCursorResult()` e os tipos de cursor (`docs/query-builder.md`, `docs/utility-types.md` e as versões `pt-BR`)

---

## [3.0.0-dev.9] - 2026-12-06

### Added

- `adapterOptions` option: ORM-specific options (lock mode, load strategy, ...) that the core forwards untouched to the adapter. It is accepted by `MethodOptions`, `SimpleMethodOptions`, `RestrictMethodOptions` and `MergeOptions` (so by every base method and dynamic method), by `VSRepoQueryOptions` (`query()`) and by `VSRepoTransactionOptions` (`transaction()`), and is available on the adapter side in `AdapterMethodOptions`, `AdapterQueryOptions` and `VSRepoTransactionOptions`
- `VSRepoOrmTypes` accepts an optional `adapterOptions` field with the type the adapter accepts, and the new `VSRepoAdapterOptions<K>` type resolves it
- `adapterOptions()` method in `VSQueryBuilder` and `VSRawQueryBuilder`; the raw builder keeps it in `clone()` and sends it to `adapter.query()`
- `VSRepoTransactionOptions` became generic over the ORM types (`VSRepoTransactionOptions<T>`), so `adapterOptions` is typed by the adapter
- `db` option in `VSRepoTransactionOptions`: sets the database client the transaction is opened on, or, when it is an existing transaction, creates a nested transaction (save point) inside it. The core forwards it untouched to `adapter.runInTransaction()`

### Changed

- `where` now accepts `null` for optional fields (fields whose type includes `undefined`), both as the shorthand value and in `not`, since adapters map `null` to `IS NULL`; required fields still reject `null`
- The `in`, `notIn`, `gt`, `gte`, `lt` and `lte` operators now use `NonNullable<V>`, so they no longer accept `null`/`undefined` coming from optional fields
- The optional static `execInTransaction()` hook (in `VSRepoAdapter` and `VSRepoAdapterConstructor`) renamed its first parameter from `dbClient` to `db` and now takes `Omit<VSRepoTransactionOptions, "db">` as `options`. When `db` is already a transaction, the hook must open a nested transaction (save point) inside it

### Fixed

- `DynamicMethodsResolver` now passes `db` as `DEBUG_ARG_SYMBOL` in debug mode, so it no longer fails when trying to load the `dbClient` during construction
- `EnableSoftDelete` now types its `field` parameter against `Class<VSRepository<infer Entity, any>>` instead of the instance type, so the entity fields are correctly suggested by the editor's autocomplete

## [3.0.0-dev.9] - 2026-12-06 (Português)

### Adicionado

- Option `adapterOptions`: options específicas do ORM (lock mode, estratégia de carregamento, ...) que o core repassa intactas ao adapter. É aceita por `MethodOptions`, `SimpleMethodOptions`, `RestrictMethodOptions` e `MergeOptions` (logo, por todo método base e dynamic method), por `VSRepoQueryOptions` (`query()`) e por `VSRepoTransactionOptions` (`transaction()`), e está disponível no lado do adapter em `AdapterMethodOptions`, `AdapterQueryOptions` e `VSRepoTransactionOptions`
- `VSRepoOrmTypes` aceita um campo opcional `adapterOptions` com o tipo que o adapter aceita, e o novo tipo `VSRepoAdapterOptions<K>` o resolve
- Método `adapterOptions()` no `VSQueryBuilder` e no `VSRawQueryBuilder`; o raw builder o mantém no `clone()` e o envia ao `adapter.query()`
- `VSRepoTransactionOptions` passou a ser genérico sobre os tipos do ORM (`VSRepoTransactionOptions<T>`), então o `adapterOptions` é tipado pelo adapter
- Option `db` no `VSRepoTransactionOptions`: define o client do banco em que a transação é aberta, ou, quando é uma transação existente, cria uma transação aninhada (save point) dentro dela. O core a repassa intacta ao `adapter.runInTransaction()`

### Alterado

- O `where` agora aceita `null` em campos opcionais (campos cujo tipo inclui `undefined`), tanto como valor direto quanto em `not`, já que os adapters mapeiam `null` para `IS NULL`; campos obrigatórios continuam rejeitando `null`
- Os operadores `in`, `notIn`, `gt`, `gte`, `lt` e `lte` agora usam `NonNullable<V>`, então não aceitam mais `null`/`undefined` vindos de campos opcionais
- O hook estático opcional `execInTransaction()` (no `VSRepoAdapter` e no `VSRepoAdapterConstructor`) renomeou o primeiro parâmetro de `dbClient` para `db` e agora recebe `Omit<VSRepoTransactionOptions, "db">` como `options`. Quando o `db` já é uma transação, o hook deve abrir uma transação aninhada (save point) dentro dela

### Corrigido

- O `DynamicMethodsResolver` agora passa `db` como `DEBUG_ARG_SYMBOL` no modo debug, então não dá mais problema ao tentar carregar o `dbClient` na construção
- O `EnableSoftDelete` agora tipa o parâmetro `field` com `Class<VSRepository<infer Entity, any>>` em vez do tipo da instância, então os campos da entidade são sugeridos corretamente no autocomplete do editor

---

## [3.0.0-dev.8] - 2026-11-29

### Fixed

- `NumericKeys<any>` now resolves to `any` instead of `string`, so an adapter typed with a concrete entity (e.g. `VSRepoMikroOrmAdapter<Book>`) is assignable to `VSRepoAdapter` / `VSRepoAdapter<any>` again
- `NumericKeys` no longer includes `undefined` in its union when the entity has optional fields (e.g. `NumericKeys<{ id: number; pages?: number }>` is `"id" | "pages"`, it was `"id" | "pages" | undefined`), so `undefined` is no longer accepted as the `field` of `increment`, `decrement`, `multiply`, `divide`, `sum`, `average`, `min` and `max`

### Documentation

- Documented the NestJS integration ([`@vsrepo/nestjs`](https://github.com/VSRepository/VSRepositoryNestJS)): new [NestJS integration](./docs/nestjs.md) guide, an "Integrations" section in the README, and a pointer from the Transactions guide to `@Transactional()`
- Added the MikroORM adapter ([`@vsrepo/mikro-orm-adapter`](https://github.com/VSRepository/VSRepoMikroOrmAdapter), in development) to the adapter status in the README and in the Adapter status guide, and to the list of separate adapter packages in CONTRIBUTING

## [3.0.0-dev.8] - 2026-11-29 (Português)

### Corrigido

- `NumericKeys<any>` agora resolve para `any` em vez de `string`, então um adapter tipado com uma entidade concreta (ex.: `VSRepoMikroOrmAdapter<Book>`) volta a ser atribuível a `VSRepoAdapter` / `VSRepoAdapter<any>`
- `NumericKeys` não inclui mais `undefined` na união quando a entidade tem campos opcionais (ex.: `NumericKeys<{ id: number; pages?: number }>` é `"id" | "pages"`, antes era `"id" | "pages" | undefined`), então `undefined` deixa de ser aceito como `field` de `increment`, `decrement`, `multiply`, `divide`, `sum`, `average`, `min` e `max`

### Documentação

- Documentada a integração com NestJS ([`@vsrepo/nestjs`](https://github.com/VSRepository/VSRepositoryNestJS)): novo guia de [Integração com NestJS](./docs/nestjs.pt-BR.md), uma seção "Integrações" no README e uma referência do guia de Transações ao `@Transactional()`
- Adicionado o adapter do MikroORM ([`@vsrepo/mikro-orm-adapter`](https://github.com/VSRepository/VSRepoMikroOrmAdapter), em desenvolvimento) ao status dos adapters no README e no guia de Status dos adapters, e à lista de pacotes de adapters separados no CONTRIBUTING

---

## [3.0.0-dev.7] - 2026-11-21

### Added

- Added `VSRepoIsolationLevel.SNAPSHOT` for transactions that read from a consistent snapshot of the data
- `CollectionLike<T>` and `ReferenceLike<T>`, structural types for ORM wrappers (e.g. MikroORM's `Collection`, `Reference` and `ScalarReference`), exported from the package root together with the `FieldKind`, `FieldType` and `UnwrapReference` helper types
- A `CollectionLike<U>` field is now a to-many relation of `U` in `RelationKeys`, `VSRepoRelations`, `VSRepoSelect`, `VSRepoWhere` (`_some`/`_every`/`_none`), `VSRepoRelationsOptions`, `InferMethodType` and `MergeFieldConfig`
- A `ReferenceLike<T>` field is a scalar when `T` is a `Primitive` and a to-one relation of `T` otherwise; `VSRepoWhere`, `Ordering`, `VSRepoSelect`, `VSRepoRelations`, `VSRepoRelationsOptions` and `NumericKeys` use the wrapped type
- `DeepPartial` accepts, for a `CollectionLike<U>` field, a `CollectionLike<DeepPartial<U>>` or a array of `DeepPartial<U>`; for a `ReferenceLike<T>` field, the reference or `T` when `T` is a `Primitive`, and a `ReferenceLike<DeepPartial<U>>` or a `DeepPartial<U>` otherwise
- `increment`, `decrement`, `multiply` and `divide` (and their `Many` versions) take the wrapped number as `value` for numeric `ReferenceLike` fields
- `InferMethodReturn` and `InferMethodType` keep the declared wrapper of `CollectionLike` and `ReferenceLike` fields in the inferred return
- `CollectionLike` and `ReferenceLike` fields only accept `strategy: "custom"` in `mergeConfig.fields`
- **Breaking (dev):** the `source` of `customFn` is now typed as a `DeepPartial` of the field for every field (it was the field type), since that is what `merge`/`combine` accept

### Changed

- Readonly arrays are now consistently treated as to-many relations (they were treated as to-one by `RelationKeys`, `VSRepoRelations` and `VSRepoSelect`), and arrays of `Date`/`DecimalLike` as scalars by `VSRepoWhere`

### Documentation

- Documented `CollectionLike` and `ReferenceLike` in the utility types and the `custom` merge strategy in the base methods

## [3.0.0-dev.7] - 2026-11-21 (Português)

### Adicionado

- Adicionado `VSRepoIsolationLevel.SNAPSHOT` para transações que leem uma visão consistente dos dados
- `CollectionLike<T>` e `ReferenceLike<T>`, tipos estruturais para wrappers de ORM (ex.: `Collection`, `Reference` e `ScalarReference` do MikroORM), exportados pela raiz do pacote junto com os tipos auxiliares `FieldKind`, `FieldType` e `UnwrapReference`
- Um campo `CollectionLike<U>` agora é uma relation to-many de `U` em `RelationKeys`, `VSRepoRelations`, `VSRepoSelect`, `VSRepoWhere` (`_some`/`_every`/`_none`), `VSRepoRelationsOptions`, `InferMethodType` e `MergeFieldConfig`
- Um campo `ReferenceLike<T>` é escalar quando `T` é `Primitive` e uma relation to-one de `T` caso contrário; `VSRepoWhere`, `Ordering`, `VSRepoSelect`, `VSRepoRelations`, `VSRepoRelationsOptions` e `NumericKeys` usam o tipo embrulhado
- O `DeepPartial` aceita, para um campo `CollectionLike<U>`, um `CollectionLike<DeepPartial<U>>` ou um array de `DeepPartial<U>`; para um campo `ReferenceLike<T>`, a referência ou `T` quando `T` é `Primitive`, e um `ReferenceLike<DeepPartial<U>>` ou um `DeepPartial<U>` caso contrário
- `increment`, `decrement`, `multiply` e `divide` (e as versões `Many`) recebem o número embrulhado como `value` em campos numéricos `ReferenceLike`
- `InferMethodReturn` e `InferMethodType` mantêm o wrapper declarado dos campos `CollectionLike` e `ReferenceLike` no retorno inferido
- Campos `CollectionLike` e `ReferenceLike` só aceitam `strategy: "custom"` em `mergeConfig.fields`
- **Breaking (dev):** o `source` do `customFn` agora é tipado como um `DeepPartial` do campo em todos os campos (antes era o tipo do campo), pois é isso que `merge`/`combine` aceitam

### Alterado

- Arrays readonly agora são tratados de forma consistente como relations to-many (antes eram tratados como to-one por `RelationKeys`, `VSRepoRelations` e `VSRepoSelect`), e arrays de `Date`/`DecimalLike` como escalares pelo `VSRepoWhere`

### Documentação

- Documentados o `CollectionLike` e o `ReferenceLike` nos tipos utilitários e a estratégia de merge `custom` nos métodos base

---

## [3.0.0-dev.6] - 2026-11-18

### Added

- New `relationsOptions` option on `MethodOptions` (and therefore on `SimpleMethodOptions` and `MergeOptions`) and on `AdapterMethodOptions` to filter, order and paginate the related records loaded by `select` or `relations`: to-many relations accept `where`, `order` and `pagination`, to-one relations that can be `null`/`undefined` accept `where`, and every relation accepts a nested `relationsOptions` for its own relations
- `relationsOptions` is typed per relation: unknown relations, `order`/`pagination` on to-one relations and `where` on required to-one relations are compile-time errors, including in dynamic methods declared with `InferMethodType`
- `VSQueryBuilder` now has a `relationsOptions()` method
- Dynamic methods now forward `relationsOptions` to the adapter, together with `select` and `relations`
- Exported the `VSRepoRelationsOptions`, `VSRepoRelationOptions`, `VSRepoOptionalRelationOptions` and `VSRepoToManyRelationOptions` types from the package root
- `resolveDynamicMethods()` now logs the lifecycle of the postponed (lazy) resolution at `INFO`: a line when the resolution starts and a summary when it completes, with how many dynamic and query methods were resolved
- Added `combine(id, obj, options?)`, the primary-key version of `merge()`: it fetches the record by `id` instead of a `where` and merges it in memory, without persisting anything

### Documentation

- Documented `relationsOptions` in `select-and-relations`, the query builder, the utility types and the adapter-writing guide; it only configures relations already loaded by `select`/`relations`
- Documented `combine()` alongside `merge()` in the base methods and utility types

### Removed

- **BREAKING:** Discontinued the "perform logs": the `startPerformLog()`/`endPerformLog()` methods were removed from `VSLogger` (and the `PerformData` type), and operations are no longer timed at `DEBUG`

## [3.0.0-dev.6] - 2026-11-18 (Português)

### Adicionado

- Nova option `relationsOptions` em `MethodOptions` (e, portanto, em `SimpleMethodOptions` e `MergeOptions`) e em `AdapterMethodOptions` para filtrar, ordenar e paginar os registros relacionados carregados por `select` ou `relations`: relações to-many aceitam `where`, `order` e `pagination`, relações to-one que podem ser `null`/`undefined` aceitam `where`, e toda relação aceita um `relationsOptions` aninhado para as relações dela
- `relationsOptions` é tipado por relação: relações inexistentes, `order`/`pagination` em relações to-one e `where` em relações to-one obrigatórias são erros em tempo de compilação, inclusive em métodos dinâmicos declarados com `InferMethodType`
- O `VSQueryBuilder` agora possui o método `relationsOptions()`
- Os métodos dinâmicos agora repassam `relationsOptions` ao adapter, junto com `select` e `relations`
- Os tipos `VSRepoRelationsOptions`, `VSRepoRelationOptions`, `VSRepoOptionalRelationOptions` e `VSRepoToManyRelationOptions` agora são exportados pela raiz do pacote
- O `resolveDynamicMethods()` agora loga em `INFO` o ciclo de vida da resolução adiada (lazy): uma linha quando a resolução começa e um resumo quando ela termina, com quantos métodos dinâmicos e query methods foram resolvidos
- Adicionado `combine(id, obj, options?)`, a versão do `merge()` por chave primária: busca o registro pelo `id` em vez de um `where` e o mescla em memória, sem persistir nada

### Documentação

- Documentado o `relationsOptions` em `select-and-relations`, no query builder, nos utility types e no guia de criação de adapters; ele só configura relações já carregadas por `select`/`relations`
- Documentado o `combine()` junto ao `merge()` nos métodos base e nos utility types

### Removido

- **BREAKING:** Os "perform logs" foram descontinuados: os métodos `startPerformLog()`/`endPerformLog()` foram removidos do `VSLogger` (e o tipo `PerformData`), e as operações não são mais cronometradas em `DEBUG`

## [3.0.0-dev.5] - 2026-11-14

### Added

- `VSRepoAdapter` implementations may now expose an optional static `execInTransaction()` hook when their ORM supports opening a transaction directly from a database client
- Added the optional type-only `configType` property so adapters can expose the type of their constructor configuration
- Added `execInTransaction()` to the `VSRepoAdapterConstructor` contract

## [3.0.0-dev.5] - 2026-11-14 (Português)

### Adicionado

- Implementações de `VSRepoAdapter` agora podem expor um hook estático opcional `execInTransaction()` quando o ORM oferece suporte a abrir uma transação diretamente a partir de um client do banco
- Adicionada a propriedade opcional `configType`, usada apenas para tipagem, para que adapters possam expor o tipo da configuração do seu construtor
- Adicionado `execInTransaction()` ao contrato `VSRepoAdapterConstructor`

## [3.0.0-dev.4] - 2026-11-11

### Added

- Exported the `EnableSoftDelete` decorator, `Class` type and `VSRepoAdapterConstructor` type from the package root
- `VSRepoAdapter` implementations may now expose an optional static `setGlobalConfig()` hook for adapter-specific defaults

### Changed

- **BREAKING:** Renamed the public `VSRepoOptions` type to `VSRepoConfig`
- Expanded the `VSRepoGlobalConfig` documentation with option behavior, precedence and defaults

## [3.0.0-dev.4] - 2026-11-11 (Português)

### Adicionado

- Os exports da raiz do pacote agora incluem o decorator `EnableSoftDelete`, o tipo `Class` e o tipo `VSRepoAdapterConstructor`
- Implementações de `VSRepoAdapter` agora podem expor um hook estático opcional `setGlobalConfig()` para defaults específicos do adapter

### Alterado

- **BREAKING:** O tipo público `VSRepoOptions` foi renomeado para `VSRepoConfig`
- A documentação de `VSRepoGlobalConfig` foi expandida com o comportamento, a precedência e os defaults das options

## [3.0.0-dev.3] - 2026-11-08

### Added

- Dynamic methods now support infixes between the operation and `By`/`Where`, such as `findUsersByName`, across the supported dynamic-method variants
- `VSRepository.setGlobalConfig()` now supports partial `mergeConfig` defaults for `undefinedBehavior` and `nullBehavior`
- `reflect-metadata` is now declared as a peer dependency, supporting versions `0.1.x` and `0.2.x`

### Changed

- `mergeConfig` now merges global, repository and per-call configuration instead of replacing previously configured values; defaults are used when no more specific configuration is provided
- `@EnableSoftDelete` now provides type-safe field inference
- Dynamic-method resolution and internal logging/error messages were simplified and improved

### Removed

- **BREAKING:** Removed the static `VSRepository.getQueryBuilder()` and `VSRepository.getRawQueryBuilder()` helpers; use the repository instance methods instead

## [3.0.0-dev.3] - 2026-11-08 (Português)

### Adicionado

- Métodos dinâmicos agora aceitam infixos entre a operação e `By`/`Where`, como `findUsersByName`, em todas as variantes dinâmicas suportadas
- `VSRepository.setGlobalConfig()` agora aceita defaults parciais de `mergeConfig` para `undefinedBehavior` e `nullBehavior`
- `reflect-metadata` agora é uma peer dependency, aceitando as versões `0.1.x` e `0.2.x`

### Alterado

- `mergeConfig` agora combina as configurações global, do repository e da chamada em vez de substituir os valores já configurados; defaults são usados quando não há uma configuração mais específica
- `@EnableSoftDelete` agora infere o campo de forma tipada
- A resolução de métodos dinâmicos e as mensagens internas de log/erro foram simplificadas e aprimoradas

### Removido

- **BREAKING:** Os helpers estáticos `VSRepository.getQueryBuilder()` e `VSRepository.getRawQueryBuilder()` foram removidos; use os métodos da instância do repository

## [3.0.0-dev.2] - 2026-10-29

### Added

- New base method `findAndCount(where?, options?)`, which returns the matching records and the total of matching records as a `PaginatedResult` (`{ result, count }`) — `result` honors `order`, `pagination` and `defaultOrdering`, while `count` ignores `order` and `pagination`
- New dynamic-method prefixes `findAndCountBy` and `findAndCountWhere`, the dynamic counterparts of `findAndCount` (they accept the `Paginated`, `Ordered` and `OrderBy` suffixes like the rest of the `find…` family)
- `Ordering`/`OrderByField` now accept **to-one relations** as a nested ordering of the related entity (up to 3 levels deep), e.g. `{ author: { company: { name: "asc" } } }`
- Exported `MergeConfig`, `MergeFieldConfig`, `MergeFields`, and `MergeOptions` for public use with `VSRepository.merge()` and per-call merge customization
- Documented the default behavior of the merge options: `undefinedBehavior` defaults to `"ignore"`, `nullBehavior` defaults to `"keep"`, and array `concat` strategies default to `whosFirst: "target"`
- New `mergeConfig` option, in the repository's constructor options and in the options of `merge()` (which replaces the repository's one for that call), to configure how the merge is done: `undefinedBehavior` (default `"ignore"`), `nullBehavior` (default `"keep"`) and per-field strategies in `fields` (`to-one`, `to-many`, `concat` — `whosFirst` defaults to `"target"` — and `custom`)

### Changed

- `AdapterQueryOptions.modifying` is now optional
- `PaginatedResult` is now also the return type of `findAndCount` and of the `findAndCount…` dynamic methods (it was only returned by `VSQueryBuilder.getResultAndCount()`)
- Internal: the dynamic method resolver now describes each supported prefix in a declarative table instead of a long `if`/`else` chain
- Inherited `@DynamicMethod` and `@QueryMethod` declarations with the same property key are now deduplicated, with the child declaration taking precedence
- **BREAKING:** `merge()` now takes a `where` instead of a primary key — `merge(where, obj, options?)` — and accepts `MergeOptions` (`MethodOptions` plus `mergeConfig`); it is implemented by `VSRepository` itself, in memory, on top of the adapter's `findOne` (applying `defaultOrdering`)

### Removed

- **BREAKING:** Dynamic methods without `By` or `Where` are no longer supported for `findOneOrThrow`, `findOne` and `count`; use the corresponding base methods or add a `By`/`Where` filter
- **BREAKING:** The `merge` method was removed from the `VSRepoAdapter` contract — adapters no longer need to implement it

## [3.0.0-dev.2] - 2026-10-29 (Português)

### Adicionado

- Novo método base `findAndCount(where?, options?)`, que retorna os registros que baterem e o total de registros que batem como um `PaginatedResult` (`{ result, count }`) — `result` respeita `order`, `pagination` e `defaultOrdering`, enquanto `count` ignora `order` e `pagination`
- Novos prefixos de métodos dinâmicos `findAndCountBy` e `findAndCountWhere`, as versões dinâmicas do `findAndCount` (aceitam os sufixos `Paginated`, `Ordered` e `OrderBy` como o resto da família `find…`)
- `Ordering`/`OrderByField` agora aceitam **relações to-one** como uma ordenação aninhada da entidade relacionada (até 3 níveis de profundidade), ex.: `{ author: { company: { name: "asc" } } }`
- Tipos exportados `MergeConfig`, `MergeFieldConfig`, `MergeFields` e `MergeOptions` para uso público com `VSRepository.merge()` e customização do merge por chamada
- Documentação do comportamento padrão das opções de merge: `undefinedBehavior` usa `"ignore"`, `nullBehavior` usa `"keep"` e `concat` em arrays usa `whosFirst: "target"` por padrão
- Nova option `mergeConfig`, nas options do construtor do repository e nas options do `merge()` (que substitui a do repository naquela chamada), para configurar como o merge é feito: `undefinedBehavior` (padrão `"ignore"`), `nullBehavior` (padrão `"keep"`) e estratégias por campo em `fields` (`to-one`, `to-many`, `concat` — `whosFirst` tem padrão `"target"` — e `custom`)

### Alterado

- `AdapterQueryOptions.modifying` agora é opcional
- `PaginatedResult` agora também é o tipo de retorno do `findAndCount` e dos métodos dinâmicos `findAndCount…` (antes só era retornado pelo `VSQueryBuilder.getResultAndCount()`)
- Interno: o resolver de métodos dinâmicos agora descreve cada prefixo suportado em uma tabela declarativa, em vez de uma longa cadeia de `if`/`else`
- Declarações herdadas de `@DynamicMethod` e `@QueryMethod` com a mesma chave de propriedade agora são deduplicadas, com a declaração da classe filha tendo precedência
- **BREAKING:** O `merge()` agora recebe um `where` em vez de uma chave primária — `merge(where, obj, options?)` — e aceita `MergeOptions` (`MethodOptions` mais `mergeConfig`); ele é implementado pelo próprio `VSRepository`, em memória, em cima do `findOne` do adapter (aplicando o `defaultOrdering`)

### Removido

- **BREAKING:** Métodos dinâmicos sem `By` ou `Where` não são mais suportados para `findOneOrThrow`, `findOne` e `count`; use os métodos base correspondentes ou adicione um filtro `By`/`Where`
- **BREAKING:** O método `merge` foi removido do contrato do `VSRepoAdapter` — os adapters não precisam mais implementá-lo

## [3.0.0-dev.1] - 2026-10-25

### Added

- The `WithIgnoreConflicts` type is now exported from the package root

### Changed

- CI now runs the type check and runs the test suite with `npm`

### Removed

- Unused dev dependencies: `jest`, `ts-jest`, `@jest/globals`, `@types/jest`, `cross-env`, `dotenv` and `zod`

## [3.0.0-dev.1] - 2026-10-25 (Português)

### Adicionado

- O tipo `WithIgnoreConflicts` agora é exportado pela raiz do pacote

### Alterado

- A CI agora roda a checagem de tipagem e roda a suíte de testes com `npm`

### Removido

- Dev dependencies não utilizadas: `jest`, `ts-jest`, `@jest/globals`, `@types/jest`, `cross-env`, `dotenv` e `zod`

## [3.0.0-dev] - 2026-10-25

> Major release in development. See [Migrating from v2 to v3](./docs/migrating-from-v2-to-v3.md) for the full breakdown. The list below may still change before the stable release.

### Changed

- **BREAKING:** The package is now **ESM** (`"type": "module"`) and requires **Node.js 22+** (it was CommonJS on Node 18+)
- **BREAKING:** Base methods were reworked around `where` filters: `getAll` → `find(where?, options?)`, `getList` → `find` with an `in` filter, `saveList` → `save` (now accepts an array), `removeList` → `deleteMany`, `total` → `count`, `softRemoveList` → `softDeleteMany`, `restore(pk)` → `recover(id)` (`restore` now takes a `where`) and `restoreList` → `restoreMany`
- **BREAKING:** `increment`, `decrement`, `multiply` and `divide` now take `(field, value, where, options?)` instead of `(pk, field, value, options?)`
- **BREAKING:** Soft-delete is now enabled with the `@EnableSoftDelete(field?)` class decorator instead of the `softRemoveKey` constructor option
- **BREAKING:** `getPlaceholder()` is now a required method of `VSRepoAdapter`, and `vsPlaceholders` is **enabled by default**, so raw SQL strings use `?1`, `?2`, ... unless `vsPlaceholders: false` is set
- **BREAKING:** `@QueryMethod` methods always receive plain positional arguments (the `spreadArgs`/`singleArg` options and the `QueryArgs`/`QueryMethodArg` types were removed); `withDb(tx)` is still the optional last argument
- **BREAKING:** Runtime validation was removed along with the `valibot` dependency — validation is now type-level only, and the `VSRepoErrorType.DECORATOR` and `VSRepoErrorType.VALIDATOR` types were removed
- **BREAKING:** Slow-operation logging was removed, including the `logSlowThresholdMs` option — durations are only logged at `DEBUG`
- **BREAKING:** `TransactionIsolationLevel` was renamed to `VSRepoIsolationLevel`, and `isolationLevel` also accepts the enum's string values (e.g. `"Serializable"`)
- **BREAKING:** `distinct` support was removed from dynamic methods (the `Distinct` suffix) and from `VSQueryBuilder` (`distinctOn()`) — only `VSRawQueryBuilder` supports it, through `selectDistinct()`
- **BREAKING:** Dynamic methods no longer support the `create*` prefixes, the `IgnoreConflicts` suffix or the `Optional` keyword — use the new base methods `create`, `createMany` and `createManyReturning` (with `ignoreConflicts`)
- **BREAKING:** `VSQueryBuilder.setDb()` and `VSRawQueryBuilder.setDb()` now return the builder itself instead of `void`, and `VSQueryBuilder.getCount()` only sends the `where` to the adapter
- **BREAKING:** The `VSRepoAdapter` contract changed (required `getPlaceholder()`, new `incrementMany`/`decrementMany`/`multiplyMany`/`divideMany`, `order`/`pagination` forwarded to the read methods, stricter option types) — adapters built for v2 must be updated
- **BREAKING:** `VSSql` errors now have `type: VSRepoErrorType.VSSQL`, and `VSSql.compile()` uses `getVsPlaceholder` by default
- Dynamic methods now forward `options.order` and `options.pagination` to the adapter, and `get`/`getOrThrow` accept `MethodOptions` and apply the repository's `defaultOrdering`
- `VSRepoWhere` typing is stricter and more robust (e.g. `between` only on numbers, bigints, dates and decimals; string filters only on strings; `readonly` arrays in relations)
- `VSRawQueryBuilder.orderBy()` accepts a list of `[column, direction]` tuples, and the generated SQL keywords are lowercase
- `resolveDynamicMethods()` now logs its `WARN` only once, and the resolver only logs the methods to resolve when there is at least one

### Added

- New base methods: `find`, `findOne`, `findOneOrThrow`, `create`, `createMany`, `createManyReturning`, `upsert`, `update`, `updateMany`, `updateManyReturning`, `delete`, `deleteMany`, `deleteManyReturning`, `count`, `exists`, `softDelete`, `softDeleteMany`, `restore`, `restoreMany` and `getAdapter()`
- Atomic batch operations: `incrementMany`, `decrementMany`, `multiplyMany` and `divideMany`
- `@EnableSoftDelete` decorator and `VSRepository.setGlobalConfig()` for shared defaults (`softDeleteField`, `logLevel`, `lazyDynamicMethods`, `vsPlaceholders`)
- Static `VSRepository.getQueryBuilder()` and `VSRepository.getRawQueryBuilder()`
- `VSLogLevel.NONE`, which disables logging completely
- `VSRawQueryBuilder.selectDistinct()`
- New dynamic-method filter aliases (`Is` prefix, `Equal`/`NotEqual`, `Containing`, `StartingWith`, `EndingWith`, `IgnoringCase`, `Gt`/`Gte`/`Lt`/`Lte`, `After`/`Before`, `True`/`False`/`Null`/`NotNull`) and the new `Like`/`NotLike` filters (`like` in `VSRepoWhere`)
- Public placeholder helpers `getVsPlaceholder`, `getPostgresPlaceholder`, `getCockroachPlaceholder`, `getMySqlPlaceholder`, `getSqlServerPlaceholder` and `getSqlitePlaceholder`, plus the `GetPlaceholderFn` type
- `VSRepoErrorType.VSSQL` and `VSRepoErrorType.VS_PLACEHOLDERS`
- New utility types: `ClientOrTransaction`, `SimpleMethodOptions`, `VSRepoGlobalConfig` and `VSRepoLogicalOperators`

### Removed

- Base methods `getAll`, `getList`, `saveList`, `removeList`, `total`, `softRemoveList` and `restoreList` (see the renames above)
- Constructor options `softRemoveKey` and `logSlowThresholdMs`, `@QueryMethod` options `spreadArgs`/`singleArg`, and the `QueryArgs`/`QueryMethodArg` types
- `valibot` dependency and every runtime validation built on it

### Fixed

- Relation keywords (`With`, `Without`, `Some`, `Every`, `None`) in dynamic methods are no longer recognized at the start of a field name, fixing names such as `findByWithDependents` and `findBySonWithWithDependents`
- `get` and `getOrThrow` now apply the repository's `defaultOrdering`
- `VSQueryBuilder` no longer logs the `db` object

### Documentation

- Every guide (English and Portuguese) was updated for v3, and JSDoc was added or updated on every public API surface
- New [Migrating from v2 to v3](./docs/migrating-from-v2-to-v3.md) guide; `migrating-from-v1.md` was renamed to [`migrating-from-v1-to-v2.md`](./docs/migrating-from-v1-to-v2.md)

## [3.0.0-dev] - 2026-10-25 (Português)

> Release major em desenvolvimento. Veja [Migrando da v2 para a v3](./docs/migrating-from-v2-to-v3.pt-BR.md) para o detalhamento completo. A lista abaixo ainda pode mudar antes do release estável.

### Alterado

- **BREAKING:** O pacote agora é **ESM** (`"type": "module"`) e exige **Node.js 22+** (era CommonJS no Node 18+)
- **BREAKING:** Os métodos base foram retrabalhados em torno de filtros `where`: `getAll` → `find(where?, options?)`, `getList` → `find` com filtro `in`, `saveList` → `save` (agora aceita um array), `removeList` → `deleteMany`, `total` → `count`, `softRemoveList` → `softDeleteMany`, `restore(pk)` → `recover(id)` (o `restore` agora recebe um `where`) e `restoreList` → `restoreMany`
- **BREAKING:** `increment`, `decrement`, `multiply` e `divide` agora recebem `(field, value, where, options?)` em vez de `(pk, field, value, options?)`
- **BREAKING:** O soft-delete agora é habilitado com o decorator de classe `@EnableSoftDelete(field?)` em vez da option `softRemoveKey` do construtor
- **BREAKING:** `getPlaceholder()` agora é um método obrigatório do `VSRepoAdapter`, e o `vsPlaceholders` vem **ativo por padrão**, então strings SQL cruas usam `?1`, `?2`, ... a menos que `vsPlaceholders: false` seja definido
- **BREAKING:** Os métodos `@QueryMethod` sempre recebem argumentos posicionais simples (as options `spreadArgs`/`singleArg` e os tipos `QueryArgs`/`QueryMethodArg` foram removidos); `withDb(tx)` continua sendo o último argumento opcional
- **BREAKING:** A validação em runtime foi removida junto com a dependência `valibot` — a validação agora é apenas em nível de tipos, e os tipos `VSRepoErrorType.DECORATOR` e `VSRepoErrorType.VALIDATOR` foram removidos
- **BREAKING:** Os logs de operação lenta foram removidos, incluindo a option `logSlowThresholdMs` — as durações só são logadas em `DEBUG`
- **BREAKING:** `TransactionIsolationLevel` foi renomeado para `VSRepoIsolationLevel`, e `isolationLevel` também aceita os valores string do enum (ex.: `"Serializable"`)
- **BREAKING:** O suporte a `distinct` foi removido dos métodos dinâmicos (sufixo `Distinct`) e do `VSQueryBuilder` (`distinctOn()`) — apenas o `VSRawQueryBuilder` o suporta, via `selectDistinct()`
- **BREAKING:** Os métodos dinâmicos não suportam mais os prefixos `create*`, o sufixo `IgnoreConflicts` nem a palavra-chave `Optional` — use os novos métodos base `create`, `createMany` e `createManyReturning` (com `ignoreConflicts`)
- **BREAKING:** `VSQueryBuilder.setDb()` e `VSRawQueryBuilder.setDb()` agora retornam o próprio builder em vez de `void`, e o `VSQueryBuilder.getCount()` envia apenas o `where` ao adapter
- **BREAKING:** O contrato do `VSRepoAdapter` mudou (`getPlaceholder()` obrigatório, novos `incrementMany`/`decrementMany`/`multiplyMany`/`divideMany`, `order`/`pagination` repassados aos métodos de leitura, tipos de options mais rígidos) — adapters feitos para a v2 precisam ser atualizados
- **BREAKING:** Os erros do `VSSql` agora têm `type: VSRepoErrorType.VSSQL`, e o `VSSql.compile()` usa `getVsPlaceholder` por padrão
- Os métodos dinâmicos agora repassam `options.order` e `options.pagination` ao adapter, e `get`/`getOrThrow` aceitam `MethodOptions` e aplicam o `defaultOrdering` do repository
- A tipagem do `VSRepoWhere` ficou mais rígida e robusta (ex.: `between` apenas em números, bigints, datas e decimais; filtros de string apenas em strings; arrays `readonly` em relações)
- `VSRawQueryBuilder.orderBy()` aceita uma lista de tuplas `[column, direction]`, e as palavras-chave do SQL gerado ficam em minúsculas
- `resolveDynamicMethods()` agora loga o seu `WARN` apenas uma vez, e o resolver só loga os métodos a resolver quando há pelo menos um

### Adicionado

- Novos métodos base: `find`, `findOne`, `findOneOrThrow`, `create`, `createMany`, `createManyReturning`, `upsert`, `update`, `updateMany`, `updateManyReturning`, `delete`, `deleteMany`, `deleteManyReturning`, `count`, `exists`, `softDelete`, `softDeleteMany`, `restore`, `restoreMany` e `getAdapter()`
- Operações atômicas em lote: `incrementMany`, `decrementMany`, `multiplyMany` e `divideMany`
- Decorator `@EnableSoftDelete` e `VSRepository.setGlobalConfig()` para padrões compartilhados (`softDeleteField`, `logLevel`, `lazyDynamicMethods`, `vsPlaceholders`)
- Métodos estáticos `VSRepository.getQueryBuilder()` e `VSRepository.getRawQueryBuilder()`
- `VSLogLevel.NONE`, que desativa o logging por completo
- `VSRawQueryBuilder.selectDistinct()`
- Novos aliases de filtro nos métodos dinâmicos (prefixo `Is`, `Equal`/`NotEqual`, `Containing`, `StartingWith`, `EndingWith`, `IgnoringCase`, `Gt`/`Gte`/`Lt`/`Lte`, `After`/`Before`, `True`/`False`/`Null`/`NotNull`) e os novos filtros `Like`/`NotLike` (`like` no `VSRepoWhere`)
- Helpers públicos de placeholder `getVsPlaceholder`, `getPostgresPlaceholder`, `getCockroachPlaceholder`, `getMySqlPlaceholder`, `getSqlServerPlaceholder` e `getSqlitePlaceholder`, além do tipo `GetPlaceholderFn`
- `VSRepoErrorType.VSSQL` e `VSRepoErrorType.VS_PLACEHOLDERS`
- Novos tipos utilitários: `ClientOrTransaction`, `SimpleMethodOptions`, `VSRepoGlobalConfig` e `VSRepoLogicalOperators`

### Removido

- Os métodos base `getAll`, `getList`, `saveList`, `removeList`, `total`, `softRemoveList` e `restoreList` (veja as renomeações acima)
- As options de construtor `softRemoveKey` e `logSlowThresholdMs`, as options `spreadArgs`/`singleArg` do `@QueryMethod`, e os tipos `QueryArgs`/`QueryMethodArg`
- A dependência `valibot` e todas as validações em runtime que dependiam dela

### Corrigido

- As palavras-chave de relação (`With`, `Without`, `Some`, `Every`, `None`) nos métodos dinâmicos não são mais reconhecidas no começo do nome de um campo, corrigindo nomes como `findByWithDependents` e `findBySonWithWithDependents`
- `get` e `getOrThrow` agora aplicam o `defaultOrdering` do repository
- O `VSQueryBuilder` não loga mais o objeto `db`

### Documentação

- Todos os guias (inglês e português) foram atualizados para a v3, e JSDoc foi adicionado ou atualizado em toda a superfície pública da API
- Novo guia [Migrando da v2 para a v3](./docs/migrating-from-v2-to-v3.pt-BR.md); o `migrating-from-v1.md` foi renomeado para [`migrating-from-v1-to-v2.pt-BR.md`](./docs/migrating-from-v1-to-v2.pt-BR.md)

## [2.7.3] - 2026-09-29

### Fixed

- `@DynamicMethod` and `@QueryMethod` no longer leak the methods declared in a subclass into its parent class and its sibling classes. The decorators read the list of declared methods with `Reflect.getMetadata`, which walks the prototype chain, and appended to it — so a subclass's first decorator pushed into the very array owned by its parent, and every class in the hierarchy ended up sharing one list. The visible effects were a parent (or sibling) repository resolving methods it never declared, and redeclaring a method in a subclass (e.g. with a different `injectOrdering`) also changing how the parent resolved it. Each class now writes to its own list, seeded with a copy of what it inherits: a subclass still inherits every dynamic and query method of its parent, at any depth, but never alters it. Repositories that don't extend another decorated repository are unaffected

### Documentation

- New [Inheriting from another repository](./docs/dynamic-methods.md#inheriting-from-another-repository) section in the Dynamic methods guide (linked from the Query methods guide), describing how `@DynamicMethod`/`@QueryMethod` behave across class inheritance

## [2.7.3] - 2026-09-29 (Português)

### Corrigido

- `@DynamicMethod` e `@QueryMethod` não vazam mais os métodos declarados numa subclasse para a classe pai nem para as classes irmãs. Os decorators liam a lista de métodos declarados com `Reflect.getMetadata`, que percorre a cadeia de protótipos, e acrescentavam nela — então o primeiro decorator de uma subclasse empurrava para o próprio array do pai, e todas as classes da hierarquia acabavam compartilhando uma única lista. Os efeitos visíveis eram um repository pai (ou irmão) resolvendo métodos que nunca declarou, e redeclarar um método numa subclasse (ex.: com outro `injectOrdering`) também alterando a forma como o pai o resolvia. Agora cada classe escreve na sua própria lista, iniciada com uma cópia do que herda: a subclasse continua herdando todos os métodos dinâmicos e query methods do pai, em qualquer profundidade, mas nunca o altera. Repositories que não estendem outro repository decorado não são afetados

### Documentação

- Nova seção [Herdando de outro repository](./docs/dynamic-methods.pt-BR.md#herdando-de-outro-repository) no guia de Métodos dinâmicos (com link a partir do guia de Query methods), descrevendo como `@DynamicMethod`/`@QueryMethod` se comportam com herança de classes

## [2.7.2] - 2026-09-29

### Fixed

- Corrects the typing of the `VSRepoAdapter` `merge` to correctly return `Promise<(K & T) | null>`, correctly aligning with the behavior of the `VSRepository` `merge` which returns `null` when not found.

## [2.7.2] - 2026-09-29 (Português)

### Corrigido

- Corrige a tipagem do método `merge` do `VSRepoAdapter` para retornar corretamente `Promise<(K & T) | null>`, alinhando corretamente ao comportamento do `merge` do `VSRepository` que retorna `null` quando não encontrado

## [2.7.1] - 2026-09-28

### Fixed

- A dynamic method now resolves every parameter by its own position instead of relying on the end of the argument list — the `options` are read from the first argument after the expected parameters, and the payload (`data`/`create`/`update`), `order` and `pagination` of a method called with more than one extra argument are now read from the correct slots instead of shifting onto the `options` object. Arguments beyond the expected parameters plus `options` are ignored
- A failing dynamic method is no longer logged at `ERROR` by the resolver — the error is simply rethrown to the caller and the execution time is still recorded by `endPerformLog`, leaving `ERROR` for validation and guard-clause failures. This is the last call site that still logged it: the base methods, `query()` and the query methods had already stopped in **2.0.0**

### Documentation

- Both logging guides now describe `ERROR` accurately: it is logged for validation and guard-clause failures right before the `VSRepoError` is thrown, while a failure raised by the adapter itself is no longer logged and simply propagates to the caller

## [2.7.1] - 2026-09-28 (Português)

### Corrigido

- Um método dinâmico agora resolve cada parâmetro pela sua própria posição em vez de depender do fim da lista de argumentos — as `options` são lidas do primeiro argumento depois dos parâmetros esperados, e o payload (`data`/`create`/`update`), o `order` e a `pagination` de um método chamado com mais de um argumento extra passam a ser lidos dos slots corretos, em vez de deslocarem para o objeto de options. Argumentos além dos parâmetros esperados mais as options são ignorados
- Um método dinâmico que falha não é mais logado em `ERROR` pelo resolver — o erro simplesmente é relançado para quem chamou e o tempo de execução continua sendo registrado por `endPerformLog`, deixando o `ERROR` para falhas de validação e de guarda. Esta é a última chamada que ainda registrava o erro: os métodos base, o `query()` e os query methods já haviam parado na **2.0.0**

### Documentação

- Os dois guias de logging agora descrevem o `ERROR` com precisão: ele é registrado para falhas de validação e de guarda logo antes do `VSRepoError` ser lançado, enquanto uma falha lançada pelo próprio adapter não é mais registrada e simplesmente propaga para quem chamou

## [2.7.0] - 2026-09-26

### Added

- **`createRawQueryBuilder(db?)`** — new method on every `VSRepository` that returns a fluent, SQL-agnostic `VSRawQueryBuilder` for hand-written `SELECT` queries too SQL-specific (window functions, vendor-specific syntax, ad-hoc subqueries, CTEs, ...) for `createQueryBuilder()`'s `where`/`relations` model. Chain `select`, `from`, `innerJoin`/`leftJoin`/`rightJoin`/`fullJoin`, `where`/`andWhere`/`orWhere`, `groupBy`, `having`/`andHaving`/`orHaving`, `orderBy`, `limit` and `offset` — each accepting either a raw, trusted string (an identifier, or a parameter-free condition for `on`/`where`/`having`, e.g. `.andWhere("deleted_at is null")`) or a `VSSql` fragment for anything parameterized. `from()`/joins also accept another `VSRawQueryBuilder`, or a subquery function (`sub => sub.select(...)...`) that receives a fresh builder sharing the same `db`/adapter/logger, compiled inline as a subquery; any subquery can also be spliced directly into a `VSSql` fragment via `toVSSql()` (e.g. inside a `WHERE ... IN (...)`). `with(name, query, columns?)`/`withRecursive(name, query, columns?)` add named CTEs (a single `WITH RECURSIVE` clause once any CTE is recursive) that the rest of the query can reference like real tables. Run it with `toVSSql()` (the compiled `VSSql` fragment), `toSql()` (the plain SQL string, rendered with the adapter's placeholder syntax) or `execute<T>()` (runs it through the adapter and returns the result); all three require the adapter to implement `getPlaceholder()`. The builder respects `clone()` and lazy `setDb()`, same as `createQueryBuilder()`, and is exported as `VSRawQueryBuilder`/`VSRawQueryBuilderTarget`/`VSRawQueryBuilderCteQuery`. Every raw string accepted as an identifier, condition, alias or CTE name/column is validated as non-empty/non-blank as soon as it's passed, throwing a `VSRepoError` instead of silently compiling into broken SQL
- **`VSSql`** — ORM-agnostic, composable SQL fragments for raw queries: build one with `VSSql.sql` (a tagged template where every interpolated value becomes a bound parameter), `VSSql.raw` (inserts trusted, unparameterized text — for identifiers only, never user input), `VSSql.join` (builds a parameterized list, e.g. an `IN (...)`) and `VSSql.empty` (contributes no text/params, for conditional fragments). Fragments nest freely and the placeholder numbering stays correct; passing one to `VSRepository.query()` compiles it through `adapter.getPlaceholder()` — so `VSSql` works with every database and is safe from SQL injection by construction
- **`vsPlaceholders`** constructor option — when `true`, raw SQL strings passed to `query()` and `@QueryMethod` use VSRepository's own agnostic, 1-based, positional placeholders (`?1`, `?2`, ...) instead of the adapter's native syntax; the same index can repeat (`?1 ... ?1`) to reuse an argument. Requires the adapter to implement `getPlaceholder()` — enabling it without one throws a `VSRepoError`
- **`VSRepoAdapter.getPlaceholder?`** — new optional adapter method declaring the placeholder syntax for the Nth (0-based) bound parameter (e.g. `` `$${index + 1}` `` for PostgreSQL, `"?"` for SQLite/MySQL). Implementing it is what enables `VSSql` fragments and `vsPlaceholders`
- **Query method logs** — `query()` and `@QueryMethod` now log the compiled query and its args at `DEBUG` (the `db` is never logged) and time the execution (`Took Xms ...`, promoted to `WARN` above `logSlowThresholdMs`), like the rest of the library

### Documentation

- New [Raw query builder](./docs/raw-query-builder.md) guide, covering `createRawQueryBuilder()`, building the query, subqueries (builder or function), CTEs with `with()`/`withRecursive()`, running it (`toVSSql`/`toSql`/`execute`), transactions/`setDb()`, cloning, validation and logs — added to both READMEs' documentation index, with a cross-link from the [Query builder](./docs/query-builder.md) guide

## [2.7.0] - 2026-09-26 (Português)

### Adicionado

- **`createRawQueryBuilder(db?)`** — novo método em todo `VSRepository` que retorna um `VSRawQueryBuilder` fluente e agnóstico de SQL para queries `SELECT` escritas à mão, específicas demais (funções de janela, sintaxe específica do banco, subqueries ad-hoc, CTEs, ...) para o modelo `where`/`relations` do `createQueryBuilder()`. Encadeie `select`, `from`, `innerJoin`/`leftJoin`/`rightJoin`/`fullJoin`, `where`/`andWhere`/`orWhere`, `groupBy`, `having`/`andHaving`/`orHaving`, `orderBy`, `limit` e `offset` — cada um aceitando uma string crua e confiável (um identificador, ou uma condição sem parâmetros para `on`/`where`/`having`, ex.: `.andWhere("deleted_at is null")`) ou um fragmento `VSSql` para qualquer coisa parametrizada. `from()`/joins também aceitam outro `VSRawQueryBuilder`, ou uma função de subquery (`sub => sub.select(...)...`) que recebe um builder novo compartilhando o mesmo `db`/adapter/logger, compilada inline como subquery; qualquer subquery também pode ser inserida diretamente num fragmento `VSSql` via `toVSSql()` (ex.: dentro de um `WHERE ... IN (...)`). `with(name, query, columns?)`/`withRecursive(name, query, columns?)` adicionam CTEs nomeadas (uma única cláusula `WITH RECURSIVE` quando qualquer CTE é recursiva) que o resto da query pode referenciar como tabelas normais. Execute com `toVSSql()` (o fragmento `VSSql` compilado), `toSql()` (a string SQL simples, renderizada com a sintaxe de placeholder do adapter) ou `execute<T>()` (executa através do adapter e retorna o resultado); os três exigem que o adapter implemente `getPlaceholder()`. O builder respeita `clone()` e `setDb()` lazy, igual ao `createQueryBuilder()`, e é exportado como `VSRawQueryBuilder`/`VSRawQueryBuilderTarget`/`VSRawQueryBuilderCteQuery`. Toda string crua aceita como identificador, condição, alias ou nome/coluna de CTE é validada como não-vazia/não-em-branco assim que é passada, lançando um `VSRepoError` em vez de compilar silenciosamente em SQL quebrado
- **`VSSql`** — fragmentos SQL agnósticos de ORM e componíveis para queries raw: monte um com `VSSql.sql` (um template literal com tag em que todo valor interpolado vira um parâmetro ligado), `VSSql.raw` (insere texto confiável e não parametrizado — só para identificadores, nunca input do usuário), `VSSql.join` (monta uma lista parametrizada, ex.: um `IN (...)`) e `VSSql.empty` (não contribui com texto nem parâmetros, para fragmentos condicionais). Fragmentos aninham livremente e a numeração dos placeholders continua correta; passar um para o `VSRepository.query()` compila via `adapter.getPlaceholder()` — então `VSSql` funciona com qualquer banco e é seguro contra SQL injection por construção
- **Option `vsPlaceholders`** no construtor — quando `true`, strings SQL cruas passadas para `query()` e `@QueryMethod` usam os placeholders próprios, agnósticos, posicionais e de base 1 do VSRepository (`?1`, `?2`, ...) em vez da sintaxe nativa do adapter; o mesmo índice pode se repetir (`?1 ... ?1`) para reutilizar um argumento. Exige que o adapter implemente `getPlaceholder()` — ligar essa option sem ele lança um `VSRepoError`
- **`VSRepoAdapter.getPlaceholder?`** — novo método opcional no adapter que declara a sintaxe de placeholder para o N-ésimo (base 0) parâmetro ligado (ex.: `` `$${index + 1}` `` para o PostgreSQL, `"?"` para SQLite/MySQL). Implementá-lo é o que habilita os fragmentos `VSSql` e o `vsPlaceholders`
- **Logs dos métodos de query** — `query()` e `@QueryMethod` agora logam a query compilada e seus args em `DEBUG` (o `db` nunca é logado) e medem a execução (`Took Xms ...`, promovido para `WARN` acima do `logSlowThresholdMs`), como no resto da biblioteca

### Documentação

- Novo guia [Raw query builder](./docs/raw-query-builder.pt-BR.md), cobrindo o `createRawQueryBuilder()`, a construção da query, subqueries (builder ou função), CTEs com `with()`/`withRecursive()`, execução (`toVSSql`/`toSql`/`execute`), transações/`setDb()`, clonagem, validação e logs — adicionado ao índice de documentação dos dois READMEs, com um cross-link a partir do guia [Query builder](./docs/query-builder.pt-BR.md)

## [2.6.0] - 2026-09-24

### Added

- **`createQueryBuilder(db?)`** — new method on every `VSRepository` that returns a fluent query builder for queries assembled at runtime. Chain `select`, `relations`, `where`, `orderBy`, `limit`, `offset`, `distinctOn` and `see`, then run it with `getResult()`, `getOneResult()`, `getOneResultOrThrow()`, `getCount()`, `getExistence()` or `getResultAndCount()`. `where()` takes the same `VSRepoWhere` filter used by the rest of the library (including `AND`/`OR`/`NOT`). The last terminal method fetches a page and the total of records matching the `where` (ignoring `order`/`pagination`, so it can be used for pagination) in parallel. The builder respects soft-delete (`see("active")` by default), `clone()` derives independent builders from a common base, and `setDb()` lets you choose lazily where the query runs — e.g. build it first and run it inside a `transaction()`. `distinctOn` only affects `getResult()`, since `count` doesn't support `distinct`
- **`VSQueryBuilder`** — the class is exported from the package entry point, so builders can be typed (e.g. as a function parameter). All its public methods are documented with JSDoc
- **`VSRepoErrorType.QUERY_BUILDER`** — new error type, thrown as a `VSRepoError` when an invalid argument is passed to a query builder method
- **Query builder logs** — the builder uses the repository's logger: at `DEBUG` it traces every chained call and the resolved query of each terminal method (the `db` is never logged), and each terminal method is timed (`Took Xms to run query builder <method>`, promoted to `WARN` above `logSlowThresholdMs`)
- **`Equals` / `NotEquals`** field-filter suffixes for dynamic methods — same effect as no suffix and `Not`, respectively; useful to disambiguate a field name that ends at the same camelCase boundary as an existing keyword suffix (e.g. `findByCheckInEquals` resolves to the field `checkIn`, instead of the default `check` + `In` reading)
- **`lazyDynamicMethods`** constructor option — when `true`, postpones resolving `@DynamicMethod`/`@QueryMethod` methods until the subclass calls the `protected resolveDynamicMethods()` itself, instead of resolving them synchronously in the constructor. Useful for deferring the resolution cost to a more convenient point in the app's lifecycle (e.g. an async init hook), and lets fields annotated with `@DynamicMethod`/`@QueryMethod` skip the `declare` modifier as long as `resolveDynamicMethods()` is called after calls `super()`. Calling `resolveDynamicMethods()` again after it already resolved once logs a `WARN`, since it's redundant

### Changed

- `pagination` validation is now stricter: `limit` and `offset` must be non-negative integers. Negative, decimal and infinite values, previously accepted, are now rejected
- `select` and `relations` passed in the `options` of any method are now validated recursively: every value must be a `boolean` or a nested object (previously any object was accepted)
- Dynamic-method name parsing is significantly more robust (inspired by Spring Data JPA's `PartTree`): keywords and operators (`Or`, `And`, `AND`, `Not`, `In`, `With`, `Without`, `Some`, `Every`, `None`, `Optional`, ...) are now only recognized at a camelCase word boundary, so field names that merely contain one of these words — `organizationId`, `notes`, `orderId`, `instagramHandle`, `withdrawnAt`, `androidVersion`, `everyoneId`, and the like — are no longer misparsed
- Using an ordering/pagination suffix (`Paginated`/`Ordered`/`OrderBy...`), `Distinct` or `IgnoreConflicts` on a dynamic-method prefix that doesn't support it, or using `Or` after an `AND` (all caps) block, now throws a `VSRepoError` (`RESOLVER`) when the repository is constructed, instead of silently becoming part of the field name

### Fixed

- A relation filter (`With`/`Without`/`Some`/`Every`/`None`) combined with equality and `IgnoreCase` (e.g. `findByAddressWithCityEqualsIgnoreCase`) now nests correctly as `{ equals, ignoreCase }`
- A dynamic-method name that places `Distinct` **after** `OrderBy` (e.g. `findByActiveOrderByCreatedAtDescDistinctName`) now throws a `VSRepoError` (`RESOLVER`) when the repository is constructed, instead of silently parsing `Distinct` as part of a non-existent ordering field

### Documentation

- Both READMEs document the query builder: new "Query builder" section, a new row in the base methods table, `QUERY_BUILDER` in the error types tables, and a note about the builder in the Logging section
- Both READMEs document `Equals`/`NotEquals`, the camelCase-boundary rule for keyword collisions (with the `Equals`/`NotEquals` disambiguation example), and the new explicit errors for unsupported suffix/prefix combinations and for `Or` after `AND`
- New "Lazily resolving dynamic methods" section in the dynamic-methods guide, covering `lazyDynamicMethods`, why `declare` becomes unnecessary once resolution is deferred, and the `WARN` logged on a redundant `resolveDynamicMethods()` call; `lazyDynamicMethods` also added to the constructor options table in the base-methods guide
- **Docs restructured**: the root READMEs (EN/PT) are now a short overview — intro, what changed from v1, adapter status, installation, basic usage, development, requirements, contributing — with a documentation index. Feature-by-feature detail (base methods & configuration, soft-delete, `select`/`relations`, dynamic methods, query methods, query builder, transactions, utility types, writing an adapter, error handling, logging) moved into its own guide under [`docs/`](./docs), each in English and Portuguese, with more examples than before (e.g. concrete DEBUG/WARN log output in the logging guide, transaction return-value/rollback and query-builder examples in the transactions guide)

---

## [2.6.0] - 2026-09-24 (Português)

### Adicionado

- **`createQueryBuilder(db?)`** — novo método em todo `VSRepository` que retorna um query builder fluente para queries montadas em tempo de execução. Encadeie `select`, `relations`, `where`, `orderBy`, `limit`, `offset`, `distinctOn` e `see`, e execute com `getResult()`, `getOneResult()`, `getOneResultOrThrow()`, `getCount()`, `getExistence()` ou `getResultAndCount()`. O `where()` recebe o mesmo filtro `VSRepoWhere` usado no resto da biblioteca (inclusive `AND`/`OR`/`NOT`). O último método terminal busca uma página e o total de registros que batem com o `where` (ignorando `order`/`pagination`, então serve para paginação) em paralelo. O builder respeita o soft-delete (`see("active")` por padrão), o `clone()` deriva builders independentes de uma base comum, e o `setDb()` permite escolher de forma lazy onde a query roda — ex.: montá-la antes e executá-la dentro de um `transaction()`. O `distinctOn` só afeta o `getResult()`, já que o `count` não suporta `distinct`
- **`VSQueryBuilder`** — a classe é exportada pelo ponto de entrada do pacote, então dá para tipar builders (ex.: como parâmetro de função). Todos os seus métodos públicos têm JSDoc
- **`VSRepoErrorType.QUERY_BUILDER`** — novo tipo de erro, lançado como `VSRepoError` quando um argumento inválido é passado para um método do query builder
- **Logs do query builder** — o builder usa o logger do repository: em `DEBUG` ele registra cada chamada encadeada e a query resolvida de cada método terminal (o `db` nunca é logado), e cada método terminal tem o tempo medido (`Took Xms to run query builder <método>`, promovido a `WARN` acima de `logSlowThresholdMs`)
- **Sufixos `Equals` / `NotEquals`** para métodos dinâmicos — mesmo efeito de sem sufixo e de `Not`, respectivamente; úteis para desambiguar um campo cujo nome termina na mesma fronteira de camelCase de um sufixo/palavra-chave já existente (ex.: `findByCheckInEquals` resolve para o campo `checkIn`, em vez da leitura padrão `check` + `In`)
- **Option `lazyDynamicMethods` do construtor** — quando `true`, adia a resolução dos métodos `@DynamicMethod`/`@QueryMethod` até que a própria subclasse chame o `protected resolveDynamicMethods()`, em vez de resolvê-los de forma síncrona no construtor. Útil para adiar o custo da resolução para um momento mais oportuno do ciclo de vida da aplicação (ex.: um hook de inicialização assíncrona), e permite que campos anotados com `@DynamicMethod`/`@QueryMethod` dispensem o modificador `declare`, desde que `resolveDynamicMethods()` seja chamado depois de chamar `super()`. Chamar `resolveDynamicMethods()` de novo depois que ele já resolveu uma vez registra um `WARN`, já que é redundante

### Alterado

- A validação de `pagination` ficou mais estrita: `limit` e `offset` precisam ser inteiros não negativos. Valores negativos, decimais e infinitos, antes aceitos, agora são rejeitados
- `select` e `relations` passados nas `options` de qualquer método agora são validados recursivamente: todo valor precisa ser `boolean` ou um objeto aninhado (antes qualquer objeto era aceito)
- A resolução de nomes de métodos dinâmicos ficou bem mais robusta (inspirada no `PartTree` do Spring Data JPA): palavras-chave e operadores (`Or`, `And`, `AND`, `Not`, `In`, `With`, `Without`, `Some`, `Every`, `None`, `Optional`, ...) só são reconhecidos numa fronteira de camelCase, então campos cujo nome apenas contém uma dessas palavras — `organizationId`, `notes`, `orderId`, `instagramHandle`, `withdrawnAt`, `androidVersion`, `everyoneId` e afins — deixam de ser interpretados errado
- Usar um sufixo de ordenação/paginação (`Paginated`/`Ordered`/`OrderBy...`), `Distinct` ou `IgnoreConflicts` num prefixo de método dinâmico que não os suporta, ou usar `Or` depois de um bloco `AND` (maiúsculo), agora lança um `VSRepoError` (`RESOLVER`) ao construir o repository, em vez de virar silenciosamente parte do nome do campo

### Corrigido

- Um filtro de relação (`With`/`Without`/`Some`/`Every`/`None`) combinado com igualdade e `IgnoreCase` (ex.: `findByAddressWithCityEqualsIgnoreCase`) agora aninha corretamente como `{ equals, ignoreCase }`
- Um nome de método dinâmico que coloca `Distinct` **depois** de `OrderBy` (ex.: `findByActiveOrderByCreatedAtDescDistinctName`) agora lança um `VSRepoError` (`RESOLVER`) ao construir o repository, em vez de silenciosamente interpretar o `Distinct` como parte de um campo de ordenação inexistente

### Documentação

- Ambos os READMEs documentam o query builder: nova seção "Query builder", uma nova linha na tabela de métodos base, `QUERY_BUILDER` nas tabelas de tipos de erro, e uma observação sobre o builder na seção de Logging
- Ambos os READMEs documentam `Equals`/`NotEquals`, a regra de fronteira de camelCase para colisões de palavra-chave (com o exemplo de desambiguação via `Equals`/`NotEquals`), e os novos erros explícitos para combinações de sufixo/prefixo não suportadas e para `Or` depois de `AND`
- Nova seção "Resolução lazy dos métodos dinâmicos" no guia de métodos dinâmicos, cobrindo o `lazyDynamicMethods`, o porquê do `declare` deixar de ser necessário quando a resolução é adiada, e o `WARN` registrado numa chamada redundante de `resolveDynamicMethods()`; `lazyDynamicMethods` também foi adicionado à tabela de options do construtor no guia de métodos base
- **Documentação reestruturada**: os READMEs da raiz (EN/PT) agora são uma visão geral curta — intro, o que mudou da v1, status dos adapters, instalação, uso básico, desenvolvimento, requisitos, contribuição — com um índice de documentação. O detalhamento de cada funcionalidade (métodos base & configuração, soft-delete, `select`/`relations`, métodos dinâmicos, query methods, query builder, transações, tipos utilitários, escrevendo um adapter, tratamento de erros, logging) foi para um guia próprio dentro de [`docs/`](./docs), cada um em português e em inglês, com mais exemplos do que antes (ex.: saída real de log em DEBUG/WARN no guia de logging, exemplos de valor de retorno/rollback de transação e de query builder no guia de transações)

---

## [2.5.0] - 2026-09-20

> Promotes `2.5.0-beta` to stable.

---

## [2.5.0] - 2026-09-20 (Português)

> Promove `2.5.0-beta` para estável.

---

## [2.5.0-beta] - 2026-09-19

### Added

- **`InferMethodReturn<T, Options>`** — new opt-in utility type for stricter return typing, exported from the package entry point. It narrows the type returned by a method (`Entity`, `Entity | null` or `Entity[]`) to the fields and relations actually requested through `select`/`relations`, instead of the whole entity: with no options only the scalar fields are returned; with `relations`, the scalar fields plus the requested relations (nested ones included); with `select`, only the selected fields (a relation set to `true` brings all of its scalar fields, and a nested `select` restricts it further). When both are passed, `select` takes precedence and `relations` is ignored. `null`/array-ness and optional (`?`) modifiers are preserved, and if the options are typed as a plain `MethodOptions<T>` (not narrowed) the whole entity is returned unchanged. The default typing of the methods is **not** changed
- **`InferMethodType<Args, Return, OrmTypes?>`** — new utility type, exported from the package entry point, to declare dynamic methods whose return type is inferred on each call from the `select`/`relations` passed in `options`: `@DynamicMethod() declare findByName: InferMethodType<[name: string], User[]>`. Calls without `options` return only the scalar fields. Unknown keys in `select`/`relations` (at any depth) are rejected at compile time, and the editor autocompletes them, just like with a plain `MethodOptions<T>` parameter. The third generic (`OrmTypes`) is optional and types the `db` option
- **`getPkName?(): string`** - new optional method that allows the adapter to declare the entity's primary key field to the repository. When instantiating a `VSRepository`, you can omit `pkName` from the constructor options, and it will be read from `adapter.getPkName()`. If you omit it and the adapter does not implement `getPkName()`, the constructor throws a `VSRepoError`

### Documentation

- Both READMEs document the new types: new "Strict return typing with `InferMethodReturn`" and "Strict return typing with `InferMethodType`" sections, a pointer in the dynamic-methods intro, and two new rows in the utility types table
- Documents the new optional `getPkName?(): string` method of `VSRepoAdapter`

### Fixed

- Fixed the `OrderByField` typing so it doesn't claim to accept nested ordering

---

## [2.5.0-beta] - 2026-09-19 (Português)

### Adicionado

- **`InferMethodReturn<T, Options>`** — novo tipo utilitário opt-in para uma tipagem de retorno mais restrita, exportado pelo entry point do pacote. Ele estreita o tipo retornado por um método (`Entity`, `Entity | null` ou `Entity[]`) para os campos e relações realmente pedidos via `select`/`relations`, em vez da entidade inteira: sem options, apenas os campos escalares; com `relations`, os campos escalares mais as relações pedidas (inclusive as aninhadas); com `select`, apenas os campos selecionados (uma relação com `true` traz todos os seus campos escalares, e um `select` aninhado a restringe ainda mais). Quando os dois são passados, `select` tem precedência e `relations` é ignorado. `null`/array e os modificadores opcionais (`?`) são preservados, e se as options estiverem tipadas como um `MethodOptions<T>` genérico (sem estreitamento) a entidade inteira é retornada sem alterações. A tipagem padrão dos métodos **não** foi alterada
- **`InferMethodType<Args, Return, OrmTypes?>`** — novo tipo utilitário, exportado pelo entry point do pacote, para declarar métodos dinâmicos cujo tipo de retorno é inferido a cada chamada a partir do `select`/`relations` passados em `options`: `@DynamicMethod() declare findByName: InferMethodType<[name: string], User[]>`. Chamadas sem `options` retornam apenas os campos escalares. Chaves inexistentes em `select`/`relations` (em qualquer profundidade) são rejeitadas em tempo de compilação, e o editor as sugere via autocomplete, igual a um parâmetro `MethodOptions<T>` comum. A terceira generic (`OrmTypes`) é opcional e tipa a option `db`
- **`getPkName?(): string`** - novo método opcional permite que o adapter declare ao repository qual campo é a primary key da entidade. Ao instanciar um `VSRepository`, você pode omitir o `pkName` das options do construtor e ele será lido do `adapter.getPkName()`. Se você omitir e o adapter não implementar o `getPkName()`, o construtor lança um `VSRepoError`

### Documentação

- Ambos os READMEs documentam os novos tipos: novas seções "Tipagem de retorno restrita com `InferMethodReturn`" e "Tipagem de retorno restrita com `InferMethodType`", uma indicação na introdução de métodos dinâmicos, e duas novas linhas na tabela de tipos utilitários
- Documenta o novo método opcional `getPkName?(): string` do `VSRepoAdapter`

### Corrigido

- Corrigida a tipagem do `OrderByField` para não dizer que aceita nested ordering

---

## [2.4.0] - 2026-09-16

### Added

- **`logSlowThresholdMs: false`** — passing `false` to `logSlowThresholdMs` (on `VSRepoOptions` or on the `VSLogger` constructor) now disables slow-operation warnings entirely, without having to set an arbitrarily large threshold. Passing `true` or omitting the option keeps the existing 300 ms default. The accepted type is now `number | boolean` instead of `number`

### Changed

- `@vsrepo/drizzle-adapter` is now available as an **alpha** release on npm — install it with `npm i @vsrepo/drizzle-adapter@alpha`. The API may still change before the stable release; check the [`DrizzleAdapter`](https://github.com/jaobrabo123/VSRepoDrizzleAdapter) repository for the current status and known limitations

### Documentation

- `proxyTo` decorator option now has a dedicated code example in both READMEs, showing the main use case: giving a method a custom name (e.g. a non-English name) while internally resolving it to a valid dynamic-method pattern
- `groupBy` is documented as **not planned** for v2; `aggregate` as a dynamic-method prefix is also unlikely to be added since the most common aggregate operations are already available as dedicated base methods (`sum`, `average`, `min`, `max`, `increment`, `decrement`, `multiply`, `divide`) — `@QueryMethod` with raw SQL is the recommended escape hatch for anything more complex
- Multiple README improvements: fixed and expanded the constructor-options table, corrected examples in the dynamic-methods section, improved descriptions across several utility-type entries, and removed the outdated TypeORM `relations` note from the `select`/`relations` section

---

## [2.4.0] - 2026-09-16 (Português)

### Adicionado

- **`logSlowThresholdMs: false`** — passar `false` em `logSlowThresholdMs` (no `VSRepoOptions` ou no construtor do `VSLogger`) agora desabilita completamente os avisos de operação lenta, sem precisar definir um threshold arbitrariamente grande. Passar `true` ou omitir a option mantém o padrão existente de 300 ms. O tipo aceito agora é `number | boolean` em vez de `number`

### Alterado

- `@vsrepo/drizzle-adapter` agora está disponível como versão **alpha** no npm — instale com `npm i @vsrepo/drizzle-adapter@alpha`. A API ainda pode mudar antes do release estável; veja o repositório do [`DrizzleAdapter`](https://github.com/jaobrabo123/VSRepoDrizzleAdapter) para o estado atual e limitações conhecidas

### Documentação

- A option `proxyTo` do decorador agora tem um exemplo de código dedicado em ambos os READMEs, mostrando o principal caso de uso: dar um nome customizado a um método (ex.: um nome em outro idioma) enquanto ele resolve internamente para um padrão de método dinâmico válido
- `groupBy` está documentado como **não planejado** para a v2; `aggregate` como prefixo de método dinâmico também dificilmente será adicionado, já que as operações de agregação mais comuns já estão disponíveis como métodos base dedicados (`sum`, `average`, `min`, `max`, `increment`, `decrement`, `multiply`, `divide`) — `@QueryMethod` com SQL raw é o escape hatch recomendado para qualquer coisa mais complexa
- Diversas melhorias nos READMEs: tabela de constructor options corrigida e expandida, exemplos na seção de métodos dinâmicos corrigidos, descrições melhoradas em várias entradas de tipos utilitários, e remoção da nota desatualizada sobre TypeORM e `relations` na seção `select`/`relations`

---

## [2.3.0] - 2026-09-14

### Added

- **`AdapterErrorCode.TRANSACTION_ROLLED_BACK`** — new adapter error code to signal that a database transaction was rolled back. Adapters can now throw `VSRepoAdapterError` with this code to give callers a clear, typed signal that the transaction did not commit

### Fixed

- Documentation and JSDoc across READMEs and JavaDocs now correctly state that SQL placeholders are **database-specific** (e.g. `?` for MySQL, `$1`/`$2` for PostgreSQL) instead of implying a single universal syntax

### Documentation

- Documented the current state of `VSRepoDrizzleAdapter` — available features, limitations, and planned work
- Documented the new `AdapterErrorCode.TRANSACTION_ROLLED_BACK` in all relevant READMEs and JSDoc

---

## [2.3.0] - 2026-09-14 (Português)

### Adicionado

- **`AdapterErrorCode.TRANSACTION_ROLLED_BACK`** — novo código de erro de adapter para sinalizar que uma transação no banco de dados foi revertida (_rolled back_). Adapters agora podem lançar `VSRepoAdapterError` com esse código para dar ao chamador um sinal claro e tipado de que a transação não foi commitada

### Corrigido

- A documentação e o JSDoc nos READMEs e JavaDocs agora informam corretamente que os placeholders de SQL são **específicos do banco de dados** (ex.: `?` para MySQL, `$1`/`$2` para PostgreSQL) em vez de implicar uma sintaxe universal única

### Documentação

- Documentado o estado atual do `VSRepoDrizzleAdapter` — funcionalidades disponíveis, limitações e trabalho planejado
- Documentado o novo `AdapterErrorCode.TRANSACTION_ROLLED_BACK` em todos os READMEs e JSDoc relevantes

---

## [2.2.1] - 2026-09-09

### Changed

- Build now generates **sourcemap files** (`sourceMap: true`) for easier debugging of the published package
- Added `stripInternal: true` to the build config — declarations for members marked `@internal` are now stripped from the published `.d.ts` files, keeping the public API surface clean
- Added `noImplicitOverride: true` to the TypeScript config, enforcing the `override` keyword on subclass members that override a parent

### Fixed

- Documentation and JSDoc for `VSRepoErrorType.DYNAMIC` now correctly state that the error can be thrown by both **dynamic** and **query** methods (previously only mentioned dynamic methods)

---

## [2.2.1] - 2026-09-09 (Português)

### Alterado

- A build agora gera **arquivos sourcemap** (`sourceMap: true`) para facilitar a depuração do pacote publicado
- Adicionado `stripInternal: true` na config de build — declarações de membros marcados com `@internal` agora são removidas dos arquivos `.d.ts` publicados, mantendo a superfície da API pública limpa
- Adicionado `noImplicitOverride: true` no config do TypeScript, forçando a palavra-chave `override` em membros de subclasses que sobrescrevem um pai

### Corrigido

- A documentação e o JSDoc do `VSRepoErrorType.DYNAMIC` agora informam corretamente que o erro pode ser lançado tanto por métodos **dynamic** quanto por **query methods** (antes mencionava apenas métodos dinâmicos)

---

## [2.2.0] - 2026-09-06

### Added

- **`singleResult` option** on `@QueryMethod` and `query()` — collapses an array result into its first element (`null` if the array is empty) instead of leaving it as an array. Has no effect on non-array results (e.g. a `modifying` query's affected-row count). Useful for queries known to return at most one row (a `SELECT ... LIMIT 1` or a lookup by a unique column)
- **`spreadArgs` option** on `@QueryMethod` — receive SQL placeholder values as separate positional arguments (`method(a, b, c)`), JpaRepository style, instead of a single `QueryMethodArg` object (`method({ args: [a, b, c] })`). Calling a method declared without `spreadArgs` using more than one argument now throws a `VSRepoError` (`type: VALIDATOR`), since the single-object call style is expected instead
- **`DbArg<T>` / `withDb()`** — wrap a database client or transaction (`withDb(tx)`) to pass it as the trailing argument of a `spreadArgs` call, running that query against `tx` instead of the repository's default client. Recognized via `instanceof`, so it never collides with a regular positional argument, even one that happens to be an object
- New public type `QueryArgs<T, O>` — types the spread parameter list of a `@QueryMethod` declared with `{ spreadArgs: true }`: `T`'s values in order, followed by an optional trailing `DbArg<O>`
- Implementation tests covering `singleResult` and `spreadArgs` (including the `DbArg`/`withDb` extraction and the call-arity guard), plus README docs and JSDoc for every new option, type and function

### Changed

- `QueryMethodOptions.modifying` is now optional (defaults to `false` at runtime, matching the decorator's existing behavior when `options` is omitted entirely) — previously required at the type level even though omitting it worked fine

---

## [2.2.0] - 2026-09-06 (Português)

### Adicionado

- **Option `singleResult`** no `@QueryMethod` e no `query()` — transforma um resultado em array no seu primeiro elemento (`null` se o array estiver vazio) em vez de deixá-lo como array. Não tem efeito em resultados que não são array (ex.: o número de linhas afetadas de uma query `modifying`). Útil para queries que já se sabe que retornam no máximo uma linha (um `SELECT ... LIMIT 1` ou uma busca por uma coluna única)
- **Option `spreadArgs`** no `@QueryMethod` — recebe os valores dos placeholders SQL como argumentos posicionais separados (`method(a, b, c)`), no estilo do JpaRepository, em vez de um único objeto `QueryMethodArg` (`method({ args: [a, b, c] })`). Chamar um método declarado sem `spreadArgs` usando mais de um argumento agora lança um `VSRepoError` (`type: VALIDATOR`), já que o estilo de chamada com objeto único é o esperado
- **`DbArg<T>` / `withDb()`** — embrulha um client ou transação do banco (`withDb(tx)`) para passá-lo como argumento final de uma chamada com `spreadArgs`, rodando aquela query contra `tx` em vez do client padrão do repository. Reconhecido via `instanceof`, então nunca é confundido com um argumento posicional comum, mesmo que esse argumento seja um objeto
- Novo tipo público `QueryArgs<T, O>` — tipa a lista de parâmetros via spread de um `@QueryMethod` declarado com `{ spreadArgs: true }`: os valores de `T`, em ordem, seguidos de um `DbArg<O>` opcional
- Testes de implementação cobrindo `singleResult` e `spreadArgs` (incluindo a extração de `DbArg`/`withDb` e o guard de arity da chamada), além de documentação nos READMEs e JSDoc para cada nova option, tipo e função

### Alterado

- `QueryMethodOptions.modifying` agora é opcional (default `false` em runtime, alinhado ao comportamento já existente do decorator quando `options` é omitido por completo) — antes era obrigatório no nível de tipos, mesmo que omiti-lo já funcionasse normalmente

---

## [2.1.0] - 2026-09-04

### Added

- **Atomic operations** — new `increment(pk, field, value)`, `decrement`, `multiply` and `divide` methods on `VSRepository`. They are evaluated **server-side** against the row's _current_ value (`UPDATE ... SET field = field + value`), not as a client-side read-modify-write, and each returns the record reflecting the state _after_ the write. The `value` argument accepts `number`, `bigint` or `DecimalLike` and is validated at runtime
- **Aggregation methods** — new `sum`, `average`, `min` and `max` methods that compute the value across every record matching an optional `where` (all records if omitted). All four return `number | null` — `null` when no record matches, mirroring SQL's `SUM()`/`AVG()`/`MIN()`/`MAX()`, which return `NULL` (not `0`) over an empty set
- **`VSRepoAdapter` contract extended** with the 8 corresponding abstract methods: `incrementOne`, `decrementOne`, `multiplyOne`, `divideOne`, `sum`, `average`, `min`, `max`
- New public types: `NumericKeys<T>` (extracts the numeric fields eligible as `field`), `NumericLike` (`number | bigint | DecimalLike`), `DecimalLike` (structural shape of arbitrary-precision decimals such as Prisma's `Prisma.Decimal`), and `RestrictMethodOptions`
- `Primitive` now also includes `DecimalLike`, so Decimal-typed fields are treated as scalar (non-relation) values when walking an entity's shape
- Implementation and typing tests covering the atomic and aggregate methods, plus README docs and JSDoc for every new method and type

> **Note for adapter authors:** the new abstract methods are **breaking** for anyone implementing a custom `VSRepoAdapter` — existing adapters must implement all 8 before they compile against 2.1.0. Published adapters (e.g. `@vsrepo/prisma7-adapter`) may not implement them yet; confirm the adapter version supports them before relying on `increment`/`sum`/etc.

### Changed

- `total`, `has`, `removeList`, `softRemoveList` and `restoreList` now accept the narrowed `RestrictMethodOptions` (`db`/`see` only) instead of the full `MethodOptions` — these methods don't shape/return an `Entity`, so `select`/`relations` no longer apply at the type level
- The `v1` folder was removed from the `main` branch — the v1 source and docs now live exclusively on the dedicated `v1` branch (READMEs updated to point there)

---

## [2.1.0] - 2026-09-04 (Português)

### Adicionado

- **Operações atômicas** — novos métodos `increment(pk, field, value)`, `decrement`, `multiply` e `divide` no `VSRepository`. Elas são avaliadas **server-side** contra o valor _atual_ do registro (`UPDATE ... SET field = field + value`), e não como um read-modify-write no cliente, e cada uma retorna o registro refletindo o estado _após_ a escrita. O argumento `value` aceita `number`, `bigint` ou `DecimalLike` e é validado em tempo de execução
- **Métodos de agregação** — novos métodos `sum`, `average`, `min` e `max` que calculam o valor entre todos os registros que correspondem a um `where` opcional (todos os registros se omitido). Os quatro retornam `number | null` — `null` quando nenhum registro corresponde, espelhando o `SUM()`/`AVG()`/`MIN()`/`MAX()` do SQL, que retornam `NULL` (não `0`) sobre um conjunto vazio
- **Contrato do `VSRepoAdapter` estendido** com os 8 métodos abstratos correspondentes: `incrementOne`, `decrementOne`, `multiplyOne`, `divideOne`, `sum`, `average`, `min`, `max`
- Novos tipos públicos: `NumericKeys<T>` (extrai os campos numéricos elegíveis como `field`), `NumericLike` (`number | bigint | DecimalLike`), `DecimalLike` (formato estrutural de decimais de alta precisão, como o `Prisma.Decimal` do Prisma) e `RestrictMethodOptions`
- `Primitive` agora também inclui `DecimalLike`, então campos com tipo Decimal são tratados como valores escalares (não-relation) ao percorrer a forma da entidade
- Testes de implementação e de tipagem cobrindo os métodos atômicos e de agregação, além de documentação nos READMEs e JSDoc para cada novo método e tipo

> **Nota para autores de adapters:** os novos métodos abstratos são uma mudança **breaking** para quem implementa um `VSRepoAdapter` customizado — adapters existentes precisam implementar os 8 antes de compilarem contra a 2.1.0. Adapters publicados (ex.: `@vsrepo/prisma7-adapter`) podem ainda não os implementar; confirme que a versão do adapter suporta antes de usar `increment`/`sum`/etc.

### Alterado

- `total`, `has`, `removeList`, `softRemoveList` e `restoreList` agora aceitam o `RestrictMethodOptions` restrito (somente `db`/`see`) em vez do `MethodOptions` completo — esses métodos não moldam/retornam uma `Entity`, então `select`/`relations` não se aplicam mais no nível de tipos
- A pasta `v1` foi removida da branch `main` — o código-fonte e a documentação da v1 agora vivem exclusivamente na branch `v1` dedicada (READMEs atualizados para apontar para lá)

---

## [2.0.0] - 2026-09-01

> Major rewrite. If you're upgrading from v1, see the [Migrating from v1](./docs/migrating-from-v1-to-v2.md) guide for the full breakdown before migrating.

### Changed

- **BREAKING:** VSRepository is now **ORM-agnostic** — the core no longer talks to Prisma directly, it delegates every operation to a pluggable `VSRepoAdapter`. ORM support now ships as separate packages (e.g. `@vsrepo/prisma7-adapter`) instead of being bundled in the core `vsrepo` package
- **BREAKING:** Repositories are now defined with a single **class-based** API — `extends VSRepository<Entity, PKType, OrmTypes>` — replacing the v1 functional `setupVSRepo<T, M>()({...}).build(prisma)` and the `DynamicRepository` class
- **BREAKING:** Dynamic methods are now declared only with the `@DynamicMethod()` decorator on a `declare` field, replacing the `methods: { findByEmail: { map: true } }` config object
- **BREAKING:** Data projections are now ad-hoc `select`/`relations` passed per call — named, reusable `selectModels`/`defaultSelectModel` were removed
- **BREAKING:** Eager loading now uses an ORM-agnostic `relations` option instead of the Prisma-specific `include`/`includeModels`
- **BREAKING:** `requiredWhere` was removed; global scoping is now limited to `softRemoveKey` + a `see: "active" | "removed" | "all"` option
- **BREAKING:** The case-insensitive filter suffix was renamed from `Insensitive` to `IgnoreCase`
- **BREAKING:** The `createMany` duplicate-handling suffix was renamed from `SkipDuplicates` to `IgnoreConflicts`
- **BREAKING:** Error types were reworked — `VSRepoError` now carries a `type: VSRepoErrorType` field (`DECORATOR`, `RESOLVER`, `DYNAMIC`, `VALIDATOR`, `BASE`, `ADAPTER`); the old subclasses (`VSRepoConfigError`, `VSRepoBuildError`, `VSRepoExtendError`) were replaced by the new `VSRepoAdapterError`, which carries an `AdapterErrorCode` and the original ORM error
- **BREAKING:** Debug logging changed from a `showWorking: true` boolean to a `logLevel: VSLogLevel` (`DEBUG`/`INFO`/`WARN`/`ERROR`) option, plus a new `logSlowThresholdMs` for slow-query warnings
- **BREAKING:** The `vsrepo generate` CLI type-generation step is no longer part of the v2 core — types now come directly from your entity/ORM types
- Runtime validation (ordering, pagination, where, adapter config) now uses `valibot` instead of `zod`, for a lighter footprint
- Inline ordering can now be baked directly into a dynamic method name via `OrderBy<Field>Asc`/`OrderBy<Field>Desc` chains
- v1 source and docs moved to a dedicated `v1` branch for anyone who still needs the previous Prisma-only release

### Added

- An ad-hoc `query()` method for raw SQL queries, with transaction support via `db: tx`
- `VSRepoAdapterError` with a dedicated `AdapterErrorCode`, including a new `INVALID_ADAPTER_CONFIG` code, for surfacing adapter-level failures
- `VSLogger` exported for use inside custom adapters
- JSDoc added to every public API surface (everything marked `@publicApi`)
- First official adapter published: [`@vsrepo/prisma7-adapter`](https://github.com/VSRepository/VSRepoPrisma7Adapter) (Prisma 7); other ORMs (Prisma 8, TypeORM, Drizzle) are planned but not yet published

### Fixed

- The case-insensitive mode was being injected in the wrong place when combined with relation filters, producing an incorrect `where`
- Corrected the argument-index preview shown when an argument is a `where` object

### Removed

- `patchList` — for a batch partial update, use an `updateManyBy`/`updateManyWhere` dynamic method instead
- `aggregate`/`groupBy` passthrough support — not implemented yet in v2

---

## [2.0.0] - 2026-09-01 (Português)

> Reescrita major. Se você está migrando da v1, veja o guia [Migrando da v1](./docs/migrating-from-v1-to-v2.pt-BR.md) para o detalhamento completo antes de migrar.

### Alterado

- **BREAKING:** O VSRepository agora é **agnóstico de ORM** — o core não conversa mais diretamente com o Prisma, delegando toda operação a um `VSRepoAdapter` plugável. O suporte a ORMs agora é publicado em pacotes separados (ex.: `@vsrepo/prisma7-adapter`) em vez de vir embutido no pacote core `vsrepo`
- **BREAKING:** Repositories agora são definidos com uma única API **baseada em classes** — `extends VSRepository<Entity, PKType, OrmTypes>` — substituindo o `setupVSRepo<T, M>()({...}).build(prisma)` funcional da v1 e a classe `DynamicRepository`
- **BREAKING:** Métodos dinâmicos agora são declarados somente com o decorator `@DynamicMethod()` em um campo `declare`, substituindo o objeto de config `methods: { findByEmail: { map: true } }`
- **BREAKING:** Projeções de dados agora são `select`/`relations` ad-hoc passados em cada chamada — os `selectModels`/`defaultSelectModel` nomeados e reutilizáveis foram removidos
- **BREAKING:** Eager loading agora usa uma option agnóstica de ORM chamada `relations`, no lugar do `include`/`includeModels` específico do Prisma
- **BREAKING:** O `requiredWhere` foi removido; o escopo global agora se limita a `softRemoveKey` + uma option `see: "active" | "removed" | "all"`
- **BREAKING:** O sufixo de filtro case-insensitive foi renomeado de `Insensitive` para `IgnoreCase`
- **BREAKING:** O sufixo de tratamento de duplicados do `createMany` foi renomeado de `SkipDuplicates` para `IgnoreConflicts`
- **BREAKING:** Os tipos de erro foram reformulados — `VSRepoError` agora carrega um campo `type: VSRepoErrorType` (`DECORATOR`, `RESOLVER`, `DYNAMIC`, `VALIDATOR`, `BASE`, `ADAPTER`); as antigas subclasses (`VSRepoConfigError`, `VSRepoBuildError`, `VSRepoExtendError`) foram substituídas pelo novo `VSRepoAdapterError`, que carrega um `AdapterErrorCode` e o erro original do ORM
- **BREAKING:** O log de debug mudou de um boolean `showWorking: true` para uma option `logLevel: VSLogLevel` (`DEBUG`/`INFO`/`WARN`/`ERROR`), além de um novo `logSlowThresholdMs` para avisos de queries lentas
- **BREAKING:** O passo de geração de tipos via CLI `vsrepo generate` não faz mais parte do core da v2 — os tipos agora vêm diretamente das suas entidades/tipos do ORM
- A validação em tempo de execução (ordering, pagination, where, config do adapter) agora usa `valibot` em vez de `zod`, por ser mais leve
- A ordenação inline agora pode ser embutida diretamente no nome do método dinâmico via cadeias `OrderBy<Campo>Asc`/`OrderBy<Campo>Desc`
- O código-fonte e a documentação da v1 foram movidos para uma branch `v1` dedicada, para quem ainda precisar da release anterior baseada apenas em Prisma

### Adicionado

- Um método `query()` ad-hoc para queries SQL raw, com suporte a transações via `db: tx`
- `VSRepoAdapterError` com um `AdapterErrorCode` dedicado, incluindo um novo código `INVALID_ADAPTER_CONFIG`, para expor falhas em nível de adapter
- `VSLogger` agora é exportado para uso dentro de adapters customizados
- JSDoc adicionado a toda a API pública (tudo marcado com `@publicApi`)
- Primeiro adapter oficial publicado: [`@vsrepo/prisma7-adapter`](https://github.com/VSRepository/VSRepoPrisma7Adapter) (Prisma 7); outros ORMs (Prisma 8, TypeORM, Drizzle) estão planejados mas ainda não publicados

### Corrigido

- O modo case-insensitive estava sendo injetado no lugar errado quando combinado com filtros de relação, gerando um `where` incorreto
- Corrigida a preview do índice do argumento exibida quando um argumento é um objeto `where`

### Removido

- `patchList` — para uma atualização parcial em lote, use um método dinâmico `updateManyBy`/`updateManyWhere`
- Suporte de passthrough para `aggregate`/`groupBy` — ainda não implementado na v2

---

## [1.4.2] - 2026-09-02

### Fixed

- `merge` method now strips `undefined` fields from the source object before merging — previously, when merging objects without relations, `undefined` values from the source were carried into the result, which could overwrite existing fields with `undefined`

---

## [1.4.2] - 2026-09-02 (Português)

### Corrigido

- O método `merge` agora remove campos com valor `undefined` do objeto de origem antes de mesclar — antes, ao mesclar objetos sem relations, valores `undefined` do objeto de origem eram propagados para o resultado, o que poderia sobrescrever campos existentes com `undefined`

---

## [1.4.1] - 2026-09-01

### Fixed

- `mode: "insensitive"` was being injected at the wrong level in relation filters — previously, `otherProps` (which includes `mode`) was being assigned to `path[argName]` (the nested relation object) instead of the current filter level, causing the insensitive mode to be placed incorrectly in the generated `where`

---

## [1.4.1] - 2026-09-01 (Português)

### Corrigido

- `mode: "insensive"` estava sendo injetado no nível errado em filtros de relations — antes, `otherProps` (que inclui `mode`) era atribuído a `path[argName]` (o objeto da relation aninhada) em vez do nível atual do filtro, causando colocação incorreta do modo insensitive no `where` gerado

---

## [1.4.0] - 2026-08-11

### Fixed

- Dynamic methods combining multiple filters on the **same relation** no longer lose all but the last filter — previously, filters like `findBy...AndEnderecoWithEstadoAndEnderecoWithCidadeNormalizadaStartsWith...` produced a `where` with only the last relation filter (`estado` was lost), because `resolveSpecificWhere` merged the generated paths with `Object.assign` (shallow merge). It now uses `deepmerge` (deep merge), so relation filters coexist correctly (e.g. `endereco: { is: { estado, cidadeNormalizada } }`)

### Added

- Regression tests (`test/implementation/specific-where.test.ts`) covering multiple filters on the same relation in `resolveSpecificWhere`, including plain fields, relation filters, OR/AND groups, pure `With` combined with `WithField`, and `betweenMode` combined with another operator on the same field

---

## [1.4.0] - 2026-08-11 (Português)

### Corrigido

- Métodos dinâmicos que combinam múltiplos filtros na **mesma relation** não perdem mais todos os filtros exceto o último — antes, filtros como `findBy...AndEnderecoWithEstadoAndEnderecoWithCidadeNormalizadaStartsWith...` geravam um `where` apenas com o último filtro da relation (`estado` era perdido), porque o `resolveSpecificWhere` mesclava os caminhos gerados com `Object.assign` (merge raso). Agora ele usa `deepmerge` (merge profundo), fazendo os filtros de relation coexistirem corretamente (ex.: `endereco: { is: { estado, cidadeNormalizada } }`)

### Adicionado

- Testes de regressão (`test/implementation/specific-where.test.ts`) cobrindo múltiplos filtros na mesma relation em `resolveSpecificWhere`, incluindo campos simples, filtros de relation, grupos OR/AND, `With` puro combinado com `WithCampo`, e `betweenMode` combinado com outro operador no mesmo campo

---

## [1.3.9] - 2026-08-10

### Added

- Now `README.md` and `README.pt-BR.md` include the `VSRepository` logo for visual identity.

---

## [1.3.9] - 2026-08-10 (Português)

### Adicionado

- Agora `README.md` e `README.pt-BR.md` contém a logo do `VSRepository` para identidade visual.

---

## [1.3.8] - 2026-08-03

### Fixed

- `vsrepo generate` now copies the README files from the `vsrepo` package root (`node_modules/vsrepo` or the repository itself) instead of the consumer project's root — previously it copied the consumer's own `README.md` and failed to find the other READMEs (`README.pt-BR.md`, `README-DynamicRepo.md`, `README-DynamicRepo.pt-BR.md`) when they didn't exist in the consumer project

### Changed

- The `files` field in `package.json` now explicitly includes the README files (`README.md`, `README.pt-BR.md`, `README-DynamicRepo.md`, `README-DynamicRepo.pt-BR.md`) so they are shipped inside the published npm package — previously only `README.md` and `README.pt-BR.md` were included automatically by npm, leaving the `README-DynamicRepo*` files missing from the installed package

---

## [1.3.8] - 2026-08-03 (Português)

### Corrigido

- `vsrepo generate` agora copia os READMEs da raiz do pacote `vsrepo` (`node_modules/vsrepo` ou o próprio repositório) em vez da raiz do projeto do consumidor — antes ele copiava o `README.md` do próprio consumidor e falhava ao não encontrar os demais READMEs (`README.pt-BR.md`, `README-DynamicRepo.md`, `README-DynamicRepo.pt-BR.md`) quando eles não existiam no projeto do consumidor

### Alterado

- O campo `files` no `package.json` agora inclui explicitamente os arquivos README (`README.md`, `README.pt-BR.md`, `README-DynamicRepo.md`, `README-DynamicRepo.pt-BR.md`) para que sejam empacotados no pacote npm publicado — antes apenas `README.md` e `README.pt-BR.md` eram incluídos automaticamente pelo npm, deixando os arquivos `README-DynamicRepo*` ausentes do pacote instalado

---

## [1.3.7] - 2026-08-03

### Added

- `vsrepo generate` now copies the project READMEs (`README.md`, `README.pt-BR.md`, `README-DynamicRepo.md`, `README-DynamicRepo.pt-BR.md`) to a `docs/` folder inside the generated output directory

### Changed

- The generated output now includes a `docs/` directory containing the project documentation

---

## [1.3.7] - 2026-08-03 (Português)

### Adicionado

- `vsrepo generate` agora copia os READMEs do projeto (`README.md`, `README.pt-BR.md`, `README-DynamicRepo.md`, `README-DynamicRepo.pt-BR.md`) para uma pasta `docs/` dentro do diretório de saída gerado

### Alterado

- A saída gerada agora inclui um diretório `docs/` contendo a documentação do projeto

---

## [1.3.6] - 2026-08-01

### Added

- `ordering` support in method options, replacing `ordenation` as the preferred name while keeping full backward compatibility — `ordenation` is now marked as deprecated
- GitHub Actions CI workflow (`.github/workflows/ci.yml`) to lint, typecheck and test the project on every push and pull request
- Error handling tests (`test/implementation/error-handling.test.ts`) covering the `VSRepoRuntimeError` error codes
- Documentation of all `VSRepoRuntimeError` error codes in README.md and README.pt-BR.md

### Fixed

- Generated `index.ts` now exports the `VSRepoDecoratorError` class (previously missing from the generated output, preventing consumers from importing it)
- Fixed internal typo `dinamic` → `dynamic` in file names, constants and types (e.g. `dynamic-method-info`, `dynamic-method-customization`, `dynamic-methods-key`)

### Changed

- Tests, examples and documentation updated to use `ordering` instead of `ordenation`
- `ordenation` marked as deprecated in favor of `ordering` (still fully supported)
- Reformatted Markdown documentation files for better consistency and readability

---

## [1.3.6] - 2026-08-01 (Português)

### Adicionado

- Suporte a `ordering` nas options dos métodos, substituindo `ordenation` como nome preferido mantendo compatibilidade total com versões anteriores — `ordenation` agora está marcado como deprecated
- Workflow de CI do GitHub Actions (`.github/workflows/ci.yml`) para executar lint, typecheck e testes a cada push e pull request
- Testes de error handling (`test/implementation/error-handling.test.ts`) cobrindo os códigos de erro do `VSRepoRuntimeError`
- Documentação de todos os códigos de erro do `VSRepoRuntimeError` no README.md e README.pt-BR.md

### Corrigido

- O `index.ts` gerado agora exporta a classe `VSRepoDecoratorError` (antes ausente na saída gerada, impedindo que consumidores conseguissem importá-la)
- Corrigido typo interno `dinamic` → `dynamic` em nomes de arquivos, constantes e tipos (ex.: `dynamic-method-info`, `dynamic-method-customization`, `dynamic-methods-key`)

### Alterado

- Testes, exemplos e documentação atualizados para usar `ordering` no lugar de `ordenation`
- `ordenation` marcado como deprecated em favor de `ordering` (ainda totalmente suportado)
- Reformatados os arquivos de documentação Markdown para melhor consistência e legibilidade

---

## [1.3.5] - 2026-07-27

### Added

- Raw `select` support in method options (`options.select`): pass a raw Prisma `select` directly in a method call, without registering it beforehand in `selectModels` — mirrors the existing raw `include` (`options.include`)
- Full typing for `options.select`: works across all base methods (`get`, `getOrThrow`, `getList`, `remove`, `save`, `saveList`, `patch`, `patchList`, `merge`, `getAll`, `softRemove`, `restore`) and dynamics, narrows the return type to exactly the selected fields, and is mutually exclusive with `selectModel`, `includeModel` and `include`
- `select` field added to `DynamicMethodOptions` (class-based `DynamicRepository` API)
- Documentation for raw `select` in README.md, README-DynamicRepo.md and their Portuguese counterparts
- Runtime validation for `QueryMethod`'s `value` parameter — throws `VSRepoDecoratorError` if it isn't a string
- Reorganized the project's tests into a dedicated `test/` folder: `test/implementation` (Jest-based runtime tests, replacing the old root-level `teste.ts`/`teste-class.ts`) and `test/typing` (compile-time type tests checked via `tsc --noEmit`, using `@ts-expect-error` to assert invalid usages are rejected)
- New npm scripts: `test`, `test:implementation`, `test:implementation:watch`, `test:typing`
- Implementation and typing tests for raw `select`, covering both the functional (`setupVSRepo`) and class-based (`DynamicRepository`) APIs

### Fixed

- Generated `VSRepoError.ts` now also exports `VSRepoDecoratorError` (previously missing from the generated output, causing consumers to be unable to import it)

### Changed

- Updated the generated file tree diagram in the README to include the `DynamicRepository.ts`/`DynamicRepository.types.d.ts` files

---

## [1.3.5] - 2026-07-27 (Português)

### Adicionado

- Suporte a `select` cru nas options dos métodos (`options.select`): permite passar um `select` bruto do Prisma diretamente na chamada, sem precisar registrá-lo antecipadamente em `selectModels` — espelha o `include` cru (`options.include`) já existente
- Tipagem completa para `options.select`: funciona em todos os métodos base (`get`, `getOrThrow`, `getList`, `remove`, `save`, `saveList`, `patch`, `patchList`, `merge`, `getAll`, `softRemove`, `restore`) e dinâmicos, restringe o tipo de retorno exatamente aos campos selecionados, e é mutuamente exclusivo com `selectModel`, `includeModel` e `include`
- Campo `select` adicionado ao `DynamicMethodOptions` (API baseada em classes `DynamicRepository`)
- Documentação do `select` cru no README.md, README-DynamicRepo.md e suas versões em português
- Validação em tempo de execução do parâmetro `value` do `QueryMethod` — lança `VSRepoDecoratorError` caso não seja uma string
- Reorganização dos testes do projeto em uma pasta `test/` dedicada: `test/implementation` (testes de runtime com Jest, substituindo os antigos `teste.ts`/`teste-class.ts` na raiz) e `test/typing` (testes de tipagem em tempo de compilação, checados com `tsc --noEmit`, usando `@ts-expect-error` para garantir que usos inválidos são rejeitados)
- Novos scripts npm: `test`, `test:implementation`, `test:implementation:watch`, `test:typing`
- Testes de implementação e de tipagem para o `select` cru, cobrindo tanto a API funcional (`setupVSRepo`) quanto a baseada em classes (`DynamicRepository`)

### Corrigido

- O `VSRepoError.ts` gerado agora também exporta `VSRepoDecoratorError` (antes ausente na saída gerada, impedindo que consumidores conseguissem importá-lo)

### Alterado

- Atualizado o diagrama da árvore de arquivos gerados no README para incluir os arquivos `DynamicRepository.ts`/`DynamicRepository.types.d.ts`

---

## [1.3.4] - 2026-07-25

### Added

- Query Methods: new `@QueryMethod` decorator (class-based) and `query` config (functional) for defining raw SQL query methods that bypass the name-parsing engine
- Support for non-modifying queries (`$queryRawUnsafe`) and modifying queries (`$executeRawUnsafe`, `modifying: true`)
- `QueryMethodArg` type for typing the `{ args, db? }` parameter
- Transaction support for query methods via `db: tx` parameter
- Query methods documentation
- Query methods examples
- Tests for query methods in both functional and class-based approaches

### Changed

- Clarified in documentation that the `WRelations` generic in `DynamicRepository` is optional and explained when to use it
- Translated documentation to Portuguese

---

## [1.3.4] - 2026-07-25 (Português)

### Adicionado

- Query Methods: novo decorador `@QueryMethod` (abordagem class-based) e config `query` (abordagem funcional) para definir métodos de query SQL raw que ignoram o engine de parsing por nome
- Suporte para queries não-modificantes (`$queryRawUnsafe`) e modificantes (`$executeRawUnsafe`, `modifying: true`)
- Tipo `QueryMethodArg` para tipar o parâmetro `{ args, db? }`
- Suporte a transações para query methods via parâmetro `db: tx`
- Documentação dos query methods
- Exemplos dos query methods
- Testes para query methods nas abordagens funcional e class-based

### Alterado

- Esclarecido na documentação que a generic `WRelations` no `DynamicRepository` é opcional e explicado quando utilizá-la
- Documentação traduzida para português

---

## [1.3.3] - 2026-07-22

### Added

- DynamicRepository: base structure for dynamic repository functionality
- Complete typing for DynamicRepository and DynamicMethod
- Native Prisma `include` support in method options typing
- Real implementation for raw include support
- Improved build logging
- DynamicRepository documentation (README-DynamicRepo.md)
- DynamicRepository examples
- Tests for DynamicRepository and include parameter

### Fixed

- Fixed typing for objects with relations
- Fixed DynamicRepository typing
- Fixed DynamicMethod typing
- Fixed pushWhere error in some dynamic methods

### Changed

- Translated package.json description to English

---

## [1.3.3] - 2026-07-22 (Português)

### Adicionado

- DynamicRepository: estrutura base da funcionalidade de repositório dinâmico
- Tipagem completa para DynamicRepository e DynamicMethod
- Suporte nativo ao `include` do Prisma na tipagem das opções de método
- Implementação real do suporte ao include raw
- Melhoria nos logs de build
- Documentação do DynamicRepository (README-DynamicRepo.md)
- Exemplos para DynamicRepository
- Testes para DynamicRepository e parâmetro include

### Corrigido

- Correção da tipagem dos objetos com relations
- Correção da tipagem do DynamicRepository
- Correção da tipagem do DynamicMethod
- Correção do erro do pushWhere em alguns métodos dinâmicos

### Alterado

- Descrição do package.json traduzida para inglês

---
