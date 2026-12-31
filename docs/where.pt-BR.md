<a id="top"></a>

🇧🇷 Português | [🇺🇸 English](./where.md)

[← Voltar para o Sumário](./README.pt-BR.md)

# Filtros (`where`)

O `where` é o objeto que diz quais registros uma operação alcança. Ele tem o mesmo formato nos [métodos base](./base-methods.pt-BR.md#métodos-base), nos [métodos dinâmicos](./dynamic-methods.pt-BR.md#prefixos-disponíveis) `*Where` e no [query builder](./query-builder.pt-BR.md), com qualquer ORM:

```typescript
await userRepository.find({ active: true, age: { gte: 18 } }); // ativo E com 18 anos ou mais
```

> [!NOTE]
> - Campos lado a lado precisam bater **todos**, assim como operadores lado a lado no mesmo campo.
> - Um campo com valor `undefined` é **ignorado**.

- [Operadores](#operadores)
- [Combinando condições](#combinando-condições)
- [Filtrando por relations](#filtrando-por-relations)
- [`null` nos filtros](#null-nos-filtros)
- [Filtros vazios](#filtros-vazios)
- [Montando um filtro em tempo de execução](#montando-um-filtro-em-tempo-de-execução)
- [Diferenças entre bancos e adapters](#diferenças-entre-bancos-e-adapters)

Os exemplos usam estas entidades:

```typescript
interface User {
    id: string;
    name: string;
    email: string;
    age: number | null;
    active: boolean;
    createdAt: Date;
    company: Company | null; // relation to-one
    posts: Post[]; // relation to-many
}

interface Company {
    id: string;
    name: string;
}

interface Post {
    id: string;
    title: string;
    likes: number;
    published: boolean;
}
```

## Operadores

| Operador                 | Bate quando o campo...                                    | Tipos de campo                        |
| ------------------------ | --------------------------------------------------------- | ------------------------------------- |
| _(valor direto)_         | é igual ao valor                                          | todos                                 |
| `equals`                 | é igual ao valor                                          | todos                                 |
| `not`                    | não bate com o valor ou com os operadores                 | todos                                 |
| `in` / `notIn`           | é / não é um dos valores da lista                         | todos, menos `boolean`                |
| `gt` / `gte`             | é maior que / maior ou igual a                            | todos, menos `boolean`                |
| `lt` / `lte`             | é menor que / menor ou igual a                            | todos, menos `boolean`                |
| `between`                | está entre `[min, max]`, incluindo os dois                | `number`, `bigint`, `Date` e decimais |
| `contains`               | contém o texto                                            | `string`                              |
| `startsWith`, `endsWith` | começa / termina com o texto                              | `string`                              |
| `like`                   | bate com o padrão `LIKE` do SQL, como `"An%"`             | `string`                              |
| `ignoreCase`             | _(opção)_ ignora maiúsculas e minúsculas no campo inteiro | `string`, junto de outro operador     |

```typescript
// Igualdade
await userRepository.find({ name: "Ana" });
await userRepository.find({ name: { equals: "Ana" } }); // o mesmo
await userRepository.find({ name: { not: "Ana" } });

// Listas
await userRepository.find({ name: { in: ["Ana", "Bruno"] } });
await userRepository.find({ name: { notIn: ["Ana", "Bruno"] } });

// Comparação
await userRepository.find({ age: { gte: 18, lt: 60 } }); // 18 anos ou mais E menos de 60
await userRepository.find({ age: { between: [18, 30] } });
await userRepository.find({ createdAt: { gte: new Date("2026-01-01") } });

// Texto
await userRepository.find({ email: { endsWith: "@acme.com" } });
await userRepository.find({ name: { contains: "ana", ignoreCase: true } });
await userRepository.find({ name: { like: "An%" } });
```

O `not` também aceita operadores, e nega todos juntos:

```typescript
await userRepository.find({ name: { not: { startsWith: "A" } } });
await userRepository.find({ age: { not: { gte: 18, lt: 60 } } }); // menos de 18 OU 60 ou mais
```

## Combinando condições

| Operador | Bate quando...            |
| -------- | ------------------------- |
| `AND`    | todos os filtros batem    |
| `OR`     | pelo menos um filtro bate |
| `NOT`    | nenhum dos filtros bate   |

Cada um aceita um filtro ou uma lista de filtros, e eles podem ser aninhados:

```typescript
await userRepository.find({ OR: [{ name: "Ana" }, { age: { gte: 60 } }] });
await userRepository.find({ NOT: [{ name: "Ana" }, { name: "Bruno" }] }); // nem Ana, nem Bruno

// ativo E (Ana OU com 60 anos ou mais)
await userRepository.find({ active: true, OR: [{ name: "Ana" }, { age: { gte: 60 } }] });
```

O `AND` só é necessário quando a mesma chave apareceria duas vezes no objeto, como dois `OR`:

```typescript
await userRepository.find({
    AND: [{ OR: [{ name: "Ana" }, { name: "Bruno" }] }, { OR: [{ age: { lt: 25 } }, { active: false }] }],
});
```

## Filtrando por relations

O filtro dentro de uma relation é um `where` completo da entidade relacionada. A relation não precisa ser carregada com `relations`.

| Operador   | Relation | Bate quando...                                                  |
| ---------- | -------- | --------------------------------------------------------------- |
| `_some`    | to-many  | pelo menos um registro relacionado bate                         |
| `_every`   | to-many  | todos os registros relacionados batem, **ou não existe nenhum** |
| `_none`    | to-many  | nenhum registro relacionado bate, ou não existe nenhum          |
| `_with`    | to-one   | o registro relacionado existe e bate                            |
| `_without` | to-one   | o registro relacionado não bate, **ou não existe**              |

```typescript
// To-many
await userRepository.find({ posts: { _some: { published: true } } });
await userRepository.find({ posts: { _every: { published: true } } });
await userRepository.find({ posts: { _none: { published: true } } });

// To-one
await userRepository.find({ company: { _with: { name: "Acme" } } });
await userRepository.find({ company: { _without: { name: "Acme" } } });
```

Com `{}`, eles só verificam se existe um registro relacionado:

```typescript
await userRepository.find({ posts: { _some: {} } }); // tem posts
await userRepository.find({ posts: { _none: {} } }); // não tem posts
await userRepository.find({ company: { _with: {} } }); // tem empresa
await userRepository.find({ company: { _without: {} } }); // não tem empresa
```

Condições dentro do mesmo `_some` valem para o **mesmo** registro relacionado. Para registros diferentes, use `AND`:

```typescript
// um único post que está publicado e tem 10 likes ou mais
await userRepository.find({ posts: { _some: { published: true, likes: { gte: 10 } } } });

// um post publicado, e um post com 10 likes ou mais, que pode ser outro
await userRepository.find({
    AND: [{ posts: { _some: { published: true } } }, { posts: { _some: { likes: { gte: 10 } } } }],
});
```

Se a entidade relacionada usa soft-delete, veja [Soft-delete nos filtros de relation](./base-methods.pt-BR.md#soft-delete-nos-filtros-de-relation).

## `null` nos filtros

Use `null` direto para achar os campos vazios, e `not: null` para achar os preenchidos:

```typescript
await userRepository.find({ age: null }); // sem idade
await userRepository.find({ age: { not: null } }); // com idade
```

Como no SQL, as outras comparações **nunca batem com um campo `null`**, nem mesmo as negadas. Para incluir esses registros, peça por eles:

```typescript
await userRepository.find({ age: { not: 30 } }); // deixa de fora quem não tem idade
await userRepository.find({ OR: [{ age: { not: 30 } }, { age: null }] }); // inclui
```

## Filtros vazios

| Filtro                             | Resultado                                              |
| ---------------------------------- | ------------------------------------------------------ |
| `{}`, ou só campos com `undefined` | todos os registros                                     |
| `AND: []`, `NOT: []`               | nenhuma restrição, como se não estivessem ali          |
| `OR: []`, `in: []`                 | **nenhum registro**                                    |
| `OR: [{}, { name: "Ana" }]`        | o item vazio é ignorado: o mesmo que `{ name: "Ana" }` |

Com o [`@EnableSoftDelete`](./base-methods.pt-BR.md#soft-delete), "todos os registros" não inclui os removidos por soft-delete, a não ser que você use o `see`.

## Diferenças entre bancos e adapters

- **Maiúsculas e minúsculas:** sem `ignoreCase`, depende do banco se `contains`, `startsWith`, `endsWith` e `like` diferenciam uma da outra. O PostgreSQL diferencia; SQLite, MySQL e SQL Server normalmente não.
- **`ignoreCase` no Prisma:** só no PostgreSQL e no CockroachDB. Nos outros bancos, o adapter lança `NOT_SUPPORTED`.
- **`like` no Prisma:** não é suportado em nenhum banco, e o adapter lança `NOT_SUPPORTED`. Use `contains`, `startsWith` ou `endsWith`.
- **`%` e `_`:** em `contains`, `startsWith` e `endsWith`, funcionam como curingas do `LIKE`, então `contains: "100%"` também acha `"1000"`. A opção `escapeLikeWildcards` dos adapters faz com que sejam literais, nos bancos que têm suporte.

A lista completa está na documentação de cada adapter: [Prisma 7](https://github.com/VSRepository/VSRepoPrisma7Adapter#provider-specific-limitations) e [MikroORM](https://github.com/VSRepository/VSRepoMikroOrmAdapter#provider-specific-limitations).

[⬆️ Voltar ao topo](#top)
