<a id="top"></a>

🇺🇸 English | [🇧🇷 Português](./where.pt-BR.md)

[← Back to the table of contents](./README.md)

# Filters (`where`)

The `where` is the object that says which records an operation reaches. It has the same format in the [base methods](./base-methods.md#base-methods), in the `*Where` [dynamic methods](./dynamic-methods.md#available-prefixes) and in the [query builder](./query-builder.md), with any ORM:

```typescript
await userRepository.find({ active: true, age: { gte: 18 } }); // active AND 18 or older
```

> [!NOTE]
> - Fields side by side must **all** match, and so must operators side by side in the same field.
> - A field whose value is `undefined` is **ignored**.

- [Operators](#operators)
- [Combining conditions](#combining-conditions)
- [Filtering by relations](#filtering-by-relations)
- [`null` in filters](#null-in-filters)
- [Empty filters](#empty-filters)
- [Building a filter at runtime](#building-a-filter-at-runtime)
- [Differences between databases and adapters](#differences-between-databases-and-adapters)

The examples use these entities:

```typescript
interface User {
    id: string;
    name: string;
    email: string;
    age: number | null;
    active: boolean;
    createdAt: Date;
    company: Company | null; // to-one relation
    posts: Post[]; // to-many relation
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

## Operators

| Operator                 | Matches when the field...                       | Field types                              |
| ------------------------ | ----------------------------------------------- | ---------------------------------------- |
| _(direct value)_         | is equal to the value                           | all                                      |
| `equals`                 | is equal to the value                           | all                                      |
| `not`                    | doesn't match the value or the operators        | all                                      |
| `in` / `notIn`           | is / isn't one of the values in the list        | all, except `boolean`                    |
| `gt` / `gte`             | is greater than / greater than or equal to      | all, except `boolean`                    |
| `lt` / `lte`             | is less than / less than or equal to            | all, except `boolean`                    |
| `between`                | is between `[min, max]`, both included          | `number`, `bigint`, `Date` and decimals  |
| `contains`               | contains the text                               | `string`                                 |
| `startsWith`, `endsWith` | starts / ends with the text                     | `string`                                 |
| `like`                   | matches the SQL `LIKE` pattern, such as `"An%"` | `string`                                 |
| `ignoreCase`             | _(option)_ ignores the case in the whole field  | `string`, together with another operator |

```typescript
// Equality
await userRepository.find({ name: "Ana" });
await userRepository.find({ name: { equals: "Ana" } }); // the same
await userRepository.find({ name: { not: "Ana" } });

// Lists
await userRepository.find({ name: { in: ["Ana", "Bruno"] } });
await userRepository.find({ name: { notIn: ["Ana", "Bruno"] } });

// Comparison
await userRepository.find({ age: { gte: 18, lt: 60 } }); // 18 or older AND under 60
await userRepository.find({ age: { between: [18, 30] } });
await userRepository.find({ createdAt: { gte: new Date("2026-01-01") } });

// Text
await userRepository.find({ email: { endsWith: "@acme.com" } });
await userRepository.find({ name: { contains: "ana", ignoreCase: true } });
await userRepository.find({ name: { like: "An%" } });
```

`not` also accepts operators, and negates them together:

```typescript
await userRepository.find({ name: { not: { startsWith: "A" } } });
await userRepository.find({ age: { not: { gte: 18, lt: 60 } } }); // under 18 OR 60 or older
```

## Combining conditions

| Operator | Matches when...             |
| -------- | --------------------------- |
| `AND`    | all of the filters match    |
| `OR`     | at least one filter matches |
| `NOT`    | none of the filters match   |

Each one accepts a filter or a list of filters, and they can be nested:

```typescript
await userRepository.find({ OR: [{ name: "Ana" }, { age: { gte: 60 } }] });
await userRepository.find({ NOT: [{ name: "Ana" }, { name: "Bruno" }] }); // neither Ana nor Bruno

// active AND (Ana OR 60 or older)
await userRepository.find({ active: true, OR: [{ name: "Ana" }, { age: { gte: 60 } }] });
```

`AND` is only needed when the same key would appear twice in the object, such as two `OR`:

```typescript
await userRepository.find({
    AND: [{ OR: [{ name: "Ana" }, { name: "Bruno" }] }, { OR: [{ age: { lt: 25 } }, { active: false }] }],
});
```

## Filtering by relations

The filter inside a relation is a complete `where` of the related entity. The relation doesn't have to be loaded with `relations`.

| Operator   | Relation | Matches when...                                           |
| ---------- | -------- | --------------------------------------------------------- |
| `_some`    | to-many  | at least one related record matches                       |
| `_every`   | to-many  | all related records match, **or there are none**          |
| `_none`    | to-many  | no related record matches, or there are none              |
| `_with`    | to-one   | the related record exists and matches                     |
| `_without` | to-one   | the related record doesn't match, **or it doesn't exist** |

```typescript
// To-many
await userRepository.find({ posts: { _some: { published: true } } });
await userRepository.find({ posts: { _every: { published: true } } });
await userRepository.find({ posts: { _none: { published: true } } });

// To-one
await userRepository.find({ company: { _with: { name: "Acme" } } });
await userRepository.find({ company: { _without: { name: "Acme" } } });
```

With `{}`, they only check whether there is a related record:

```typescript
await userRepository.find({ posts: { _some: {} } }); // has posts
await userRepository.find({ posts: { _none: {} } }); // has no posts
await userRepository.find({ company: { _with: {} } }); // has a company
await userRepository.find({ company: { _without: {} } }); // has no company
```

Conditions inside the same `_some` apply to the **same** related record. For different records, use `AND`:

```typescript
// a single post that is published and has 10 likes or more
await userRepository.find({ posts: { _some: { published: true, likes: { gte: 10 } } } });

// a published post, and a post with 10 likes or more, which may be another one
await userRepository.find({
    AND: [{ posts: { _some: { published: true } } }, { posts: { _some: { likes: { gte: 10 } } } }],
});
```

If the related entity uses soft-delete, see [Soft-delete in relation filters](./base-methods.md#soft-delete-in-relation-filters).

## `null` in filters

Use `null` directly to find empty fields, and `not: null` to find filled ones:

```typescript
await userRepository.find({ age: null }); // no age
await userRepository.find({ age: { not: null } }); // has an age
```

As in SQL, the other comparisons **never match a `null` field**, not even the negated ones. To include those records, ask for them:

```typescript
await userRepository.find({ age: { not: 30 } }); // leaves out users with no age
await userRepository.find({ OR: [{ age: { not: 30 } }, { age: null }] }); // includes them
```

## Empty filters

| Filter                                | Result                                                   |
| ------------------------------------- | -------------------------------------------------------- |
| `{}`, or only fields with `undefined` | every record                                             |
| `AND: []`, `NOT: []`                  | no restriction, as if they weren't there                 |
| `OR: []`, `in: []`                    | **no record**                                            |
| `OR: [{}, { name: "Ana" }]`           | the empty item is ignored: the same as `{ name: "Ana" }` |

With [`@EnableSoftDelete`](./base-methods.md#soft-delete), "every record" doesn't include the soft-deleted ones, unless you use `see`.

## Differences between databases and adapters

- **Upper and lower case:** without `ignoreCase`, whether `contains`, `startsWith`, `endsWith` and `like` tell them apart depends on the database. PostgreSQL does; SQLite, MySQL and SQL Server usually don't.
- **`ignoreCase` in Prisma:** only on PostgreSQL and CockroachDB. On the other databases, the adapter throws `NOT_SUPPORTED`.
- **`like` in Prisma:** not supported on any database, and the adapter throws `NOT_SUPPORTED`. Use `contains`, `startsWith` or `endsWith`.
- **`%` and `_`:** in `contains`, `startsWith` and `endsWith` they work as `LIKE` wildcards, so `contains: "100%"` also finds `"1000"`. The adapters' `escapeLikeWildcards` option makes them literal, on the databases that support it.

The complete list is in the documentation of each adapter: [Prisma 7](https://github.com/VSRepository/VSRepoPrisma7Adapter#provider-specific-limitations) and [MikroORM](https://github.com/VSRepository/VSRepoMikroOrmAdapter#provider-specific-limitations).

[⬆️ Back to the top](#top)
