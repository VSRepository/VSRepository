<a id="top"></a>

# Soft-delete

🇧🇷 Português | [🇺🇸 English](./soft-delete.md)

[← Voltar para o Sumário](./README.pt-BR.md)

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

Se nenhum registro for encontrado, `softDelete`, `softRemove`, `restore` e `recover` lançam o mesmo erro `NOT_FOUND` do `update` — veja [Quando nenhum registro é encontrado](./base-methods.pt-BR.md#quando-nenhum-registro-é-encontrado).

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

## Soft-delete nas relações carregadas

O `see` de uma chamada só vale para os registros do próprio repository. Por padrão, as relações carregadas via `select`/`relations` trazem **todos** os registros relacionados, inclusive os que estão com soft-delete. Para mudar isso, defina o padrão de cada relação com o `relationsConfig`, na config do construtor:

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

Uma chamada pode sobrescrevê-lo, ou filtrar uma relação que não está configurada, com o `see` do `relationsOptions`:

```typescript
await userRepository.find({}, { relations: { posts: true }, relationsOptions: { posts: { see: "all" } } });
```

| Campo          | Padrão  | Descrição                                                                                                  |
| -------------- | ------- | ---------------------------------------------------------------------------------------------------------- |
| `see`          | `"all"` | Quais registros relacionados são carregados: `"active"`, `"removed"` ou `"all"`.                           |
| `applyOnMerge` | `false` | Se o `see` também vale para as relações carregadas pelo `merge()` e pelo `combine()`. Veja o aviso abaixo. |

- A precedência é: `see` do `relationsOptions` da chamada, depois `see` do `relationsConfig`, depois `"all"`.
- Relações aninhadas seguem o `relationsConfig` do repository da entidade dona delas: em `{ posts: { comments: true } }`, `comments` segue o `relationsConfig` do `PostRepository`.
- Funciona nos métodos base, nos [métodos dinâmicos](./dynamic-methods.pt-BR.md) e no [query builder](./query-builder.pt-BR.md).
- Só relações to-many e relações to-one que podem ser `null`/`undefined` o aceitam.
- Ele também é a visibilidade padrão dos [filtros de relação](#soft-delete-nos-filtros-de-relação) do `where`.

Com `"active"` ou `"removed"`, o repository da entidade relacionada precisa estar [registrado](#entidades-registradas) no mesmo contexto e ter o `@EnableSoftDelete`. Caso contrário, a chamada que carrega a relação lança um `VSRepoError` do tipo `VSRepoErrorType.RELATIONS`.

> [!WARNING]
>
> O `merge()` e o `combine()` ignoram o `see` do `relationsConfig` por padrão, porque o resultado deles é feito para ser salvo: os registros relacionados escondidos pelo `see` estariam faltando nele, e um adapter que substitui a lista inteira na escrita poderia desconectá-los ou removê-los. Só defina `applyOnMerge: true` se isso não for um problema para a relação. Um `see` passado no `relationsOptions` da chamada sempre prevalece.

> [!WARNING]
>
> Cuidado ao salvar um registro que foi carregado com relações escondidas. Uma relação to-one escondida vem como `null` e um item escondido fica faltando na lista, e o `save()` não consegue diferenciar isso de uma relação que você removeu de propósito. Dependendo do adapter e da configuração dele, os registros escondidos podem ser desconectados ou **removidos permanentemente**. O mesmo vale para relações filtradas com `where`.

Se você não vai alterar a relação, deixe-a fora do que salvar, por exemplo com `patch(id, { name: "Maria" })`. Se vai, veja a próxima seção.

### Salvando registros com relações escondidas

O `see` só afeta o que é lido: na escrita, o adapter recebe exatamente a relação que você passar. Há três formas de alterar uma relação sem perder os registros escondidos dela. Os exemplos usam `relationsConfig: { posts: { see: "active" } }`.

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

- Sem uma estratégia para o campo, a lista recebida **substitui** a carregada, e os registros escondidos se perdem do mesmo jeito. Veja [Mesclando registros com `merge`](./base-methods.pt-BR.md#mesclando-registros-com-merge).
- O `to-many` só atualiza e adiciona: um item que falta na lista recebida não é removido. Para remover um, use uma das outras duas formas.
- Uma relação to-one escondida chega como `null`, o que sobrescreve a armazenada. Deixe o campo de fora, ou passe `nullBehavior: "ignore"`, que ignora todo `null` dos dados recebidos.

**2. Carregue todos os registros relacionados antes de alterar a lista.** Use quando o próprio código edita a lista:

```typescript
const user = await userRepository.getOrThrow(id, {
    relations: { posts: true },
    relationsOptions: { posts: { see: "all" } },
});

user.posts = user.posts.map(post => {...});
await userRepository.save(user);
```

**3. Altere a relação no repository dela.** É a forma mais simples e segura quando você só precisa adicionar, editar ou remover registros relacionados, já que a lista do pai não é gravada:

```typescript
await postRepository.create({ title: "Post novo", authorId: id });
await postRepository.patch(postId, { title: "Título novo" });
await postRepository.softRemove(postId);
```

Para alterar o pai também, faça as duas escritas na mesma [transação](./transactions.pt-BR.md).

### Entidades registradas

Quando um repository é instanciado, ele registra a sua entidade no seu [contexto](./configuration.pt-BR.md#contextos). É assim que os outros repositories encontram o campo de soft-delete e o `relationsConfig` das entidades que carregam como relações, então o repository da entidade relacionada precisa ser instanciado antes de a query rodar (a ordem entre os repositories não importa).

Uma entidade só pode ser registrada por uma classe de repository por contexto: uma segunda, com outro nome de classe, faz o construtor lançar um `VSRepoError`. Se você tem mais de um repository para a mesma entidade, defina `registerEntity: false` nos outros:

```typescript
class UserReportRepository extends VSRepository<User, string> {
    constructor() {
        super({ adapter, registerEntity: false }); // o UserRepository é quem representa User
    }
}
```

---

## Soft-delete nos filtros de relação

O `see` de uma relação também vale quando ela é usada como filtro, com `_some`, `_every`, `_none`, `_with` e `_without`. Com `relationsConfig: { posts: { see: "active" } }`:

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
- A relação não precisa ser carregada.
- Relações to-one obrigatórias aceitam `whereSee`, mas não `see`: `relationsConfig: { author: { whereSee: "active" } }`.
- Ele é somado ao filtro, mesmo que o filtro já use o campo de soft-delete: com `"active"`, `{ posts: { _some: { deletedAt: { not: null } } } }` não encontra nada. Use `whereSee: "all"` nessa chamada.
- Filtros aninhados seguem o `relationsConfig` do repository da entidade dona de cada relação.
- Tem as mesmas exigências, e lança o mesmo erro, que o `see` de uma relação carregada.
- O `merge()` o aplica independentemente do `applyOnMerge`, já que ele só afeta qual registro é encontrado.

[⬆️ Voltar ao topo](#top)
