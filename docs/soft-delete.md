<a id="top"></a>

# Soft-delete

🇺🇸 English | [🇧🇷 Português](./soft-delete.pt-BR.md)

[← Back to the table of contents](./README.md)

Soft-delete is a **first-class, built-in concept**, enabled per repository with the `@EnableSoftDelete` class decorator. Pass the (nullable date) field that marks a record as deleted:

```typescript
@EnableSoftDelete("deletedAt")
class UserRepository extends VSRepository<User, string> {
    constructor() {
        super({ adapter });
    }
}
```

If the field is the same across your repositories, set it once with `VSRepository.setGlobalConfig({ softDeleteField: "deletedAt" })` and use `@EnableSoftDelete()` with no argument. Enabling soft-delete without a field — in the decorator or globally — makes the constructor throw a `VSRepoError`.

> [!WARNING]
>
> If your ORM has a native soft-delete, choose a single one for each entity: the native one or the one of VSRepository. Mixing both can lead to unexpected behavior: a filter that the ORM adds by itself (such as the one of TypeORM's `@DeleteDateColumn`) would hide the removed records even with `see: "all"`, and break `restore`.

This unlocks eight extra methods:

| Method                                     | Effect                                                       |
| ------------------------------------------ | ------------------------------------------------------------ |
| `softDelete(where, options?)`              | Sets `deletedAt` to the current date on the matching record. |
| `softRemove(id, options?)`                 | Same as `softDelete`, by primary key.                        |
| `softDeleteMany(where, options?)`          | Same, in batch — returns how many records were affected.     |
| `softDeleteManyReturning(where, options?)` | Same as `softDeleteMany`, but returns the updated records.   |
| `restore(where, options?)`                 | Sets `deletedAt` back to `null` on the matching record.      |
| `recover(id, options?)`                    | Same as `restore`, by primary key.                           |
| `restoreMany(where, options?)`             | Same, in batch — returns how many records were affected.     |
| `restoreManyReturning(where, options?)`    | Same as `restoreMany`, but returns the updated records.      |

Calling any of them on a repository without `@EnableSoftDelete` throws a `VSRepoError`. `delete`, `remove` and the other delete methods stay **permanent**, even with soft-delete enabled.

If no record is found, `softDelete`, `softRemove`, `restore` and `recover` throw the same `NOT_FOUND` error as `update` — see [When no record is found](./base-methods.md#when-no-record-is-found).

Every method accepts a `see` option controlling visibility of soft-deleted rows — including the eight methods above:

```typescript
await userRepository.find({}, { see: "active" }); // default — only non-deleted records
await userRepository.find({}, { see: "removed" }); // only soft-deleted records
await userRepository.find({}, { see: "all" }); // everything, ignoring soft-delete
```

The default for `see` is `"active"` on every method, **except** the eight soft-delete methods, whose default is `"all"` — so by default they find the record whether or not it is already removed (for example, `restore` has to find a record that is already soft-deleted):

```typescript
await userRepository.recover(id); // same as { see: "all" } — finds the record even if removed
await userRepository.recover(id, { see: "removed" }); // only restores it if it is soft-deleted
await userRepository.softRemove(id, { see: "active" }); // only removes it if it is still active
```

This matters most in the `*ManyReturning` methods: by default, `softDeleteManyReturning` also returns the records that were already removed, with a new date. Pass `see` to get only the ones changed by the call.

## Soft-delete in loaded relations

The `see` of a call only applies to the records of the repository itself. By default, the relations loaded through `select`/`relations` bring **every** related record, including the soft-deleted ones. To change that, set the default of each relation with `relationsConfig`, in the constructor config:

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

await userRepository.find({}, { relations: { posts: true } }); // only the non-deleted posts of each user
```

A call can override it, or filter a relation that isn't configured, with the `see` of `relationsOptions`:

```typescript
await userRepository.find({}, { relations: { posts: true }, relationsOptions: { posts: { see: "all" } } });
```

| Field          | Default | Description                                                                                          |
| -------------- | ------- | ---------------------------------------------------------------------------------------------------- |
| `see`          | `"all"` | Which related records are loaded: `"active"`, `"removed"` or `"all"`.                                |
| `applyOnMerge` | `false` | Whether `see` also applies to the relations loaded by `merge()` and `combine()`. See the note below. |

- The precedence is: `see` of the call's `relationsOptions`, then `see` of `relationsConfig`, then `"all"`.
- Nested relations follow the `relationsConfig` of the repository of the entity that owns them: in `{ posts: { comments: true } }`, `comments` follows the `relationsConfig` of `PostRepository`.
- It works on base methods, [dynamic methods](./dynamic-methods.md) and the [query builder](./query-builder.md).
- Only to-many relations and to-one relations that can be `null`/`undefined` accept it.
- It is also the default visibility of the [relation filters](#soft-delete-in-relation-filters) of the `where`.

With `"active"` or `"removed"`, the repository of the related entity must be [registered](#registered-entities) in the same context and have `@EnableSoftDelete`. Otherwise, the call that loads the relation throws a `VSRepoError` of type `VSRepoErrorType.RELATIONS`.

> [!WARNING]
>
> `merge()` and `combine()` ignore the `see` of `relationsConfig` by default, because their result is meant to be saved: the related records hidden by `see` would be missing from it, and an adapter that replaces the whole list on write could disconnect or delete them. Only set `applyOnMerge: true` if that isn't a problem for the relation. A `see` passed in the `relationsOptions` of the call always applies.

> [!WARNING]
>
> Be careful when saving a record that was loaded with hidden relations. A hidden to-one relation comes as `null` and a hidden item is missing from its list, and `save()` can't tell that apart from a relation you removed on purpose. Depending on the adapter and its configuration, the hidden records can be disconnected or **permanently deleted**. The same goes for relations filtered with `where`.

If you aren't changing the relation, leave it out of what you save, for example with `patch(id, { name: "Maria" })`. If you are, see the next section.

### Saving records with hidden relations

`see` only affects what is read: on write, the adapter receives exactly the relation you pass. There are three ways to change a relation without losing its hidden records. The examples use `relationsConfig: { posts: { see: "active" } }`.

**1. Merge the changes before saving.** Use it when the data comes from outside, such as a request from a client that only saw the active records. Since `applyOnMerge` is `false` by default, `merge()` and `combine()` load every related record, and the `to-many` strategy keeps the ones missing from the received list:

```typescript
const merged = await userRepository.combine(
    id,
    { name: "Maria", posts: [{ id: postId, title: "New title" }] },
    {
        relations: { posts: true }, // without it, the stored posts aren't loaded
        mergeConfig: { fields: { posts: { strategy: "to-many", pk: "id" } } },
    },
);

if (merged) await userRepository.save(merged);
```

- Without a strategy for the field, the received list **replaces** the loaded one, and the hidden records are lost again. See [Merging records with `merge`](./base-methods.md#merging-records-with-merge).
- `to-many` only updates and adds: an item missing from the received list isn't removed. To remove one, use one of the other two ways.
- A hidden to-one relation arrives as `null`, which overwrites the stored one. Leave the field out, or pass `nullBehavior: "ignore"`, which ignores every `null` of the received data.

**2. Load every related record before changing the list.** Use it when the code itself edits the list:

```typescript
const user = await userRepository.getOrThrow(id, {
    relations: { posts: true },
    relationsOptions: { posts: { see: "all" } },
});

user.posts = user.posts.map(post => {...});
await userRepository.save(user);
```

**3. Change the relation in its own repository.** It is the simplest and safest way when you only need to add, edit or remove related records, since the list of the parent isn't written:

```typescript
await postRepository.create({ title: "New post", authorId: id });
await postRepository.patch(postId, { title: "New title" });
await postRepository.softRemove(postId);
```

To change the parent too, run both writes in the same [transaction](./transactions.md).

### Registered entities

When a repository is instantiated, it registers its entity in its [context](./configuration.md#contexts). This is how the other repositories find the soft-delete field and the `relationsConfig` of the entities they load as relations, so the repository of the related entity must be instantiated before the query runs (the order between the repositories doesn't matter).

An entity can only be registered by one repository class per context: a second one, with a different class name, makes the constructor throw a `VSRepoError`. If you have more than one repository for the same entity, set `registerEntity: false` in the others:

```typescript
class UserReportRepository extends VSRepository<User, string> {
    constructor() {
        super({ adapter, registerEntity: false }); // UserRepository is the one that represents User
    }
}
```

---

## Soft-delete in relation filters

The `see` of a relation also applies when it is used as a filter, through `_some`, `_every`, `_none`, `_with` and `_without`. With `relationsConfig: { posts: { see: "active" } }`:

```typescript
await userRepository.find({ posts: { _some: { published: true } } }); // at least one non-deleted post is published
await userRepository.find({ posts: { _every: { published: true } } }); // every non-deleted post is published
await userRepository.find({ posts: { _none: {} } }); // no post, or only soft-deleted ones
```

To give the filters a visibility of their own, use `whereSee`, in `relationsConfig` or in the `relationsOptions` of a call:

```typescript
super({ adapter, relationsConfig: { posts: { see: "active", whereSee: "all" } } });

await userRepository.find(
    { posts: { _some: { published: true } } },
    { relationsOptions: { posts: { whereSee: "all" } } },
);
```

- The precedence is: `whereSee` of the call, `see` of the call, `whereSee` of `relationsConfig`, `see` of `relationsConfig`, then `"all"`.
- It applies to every operation that receives a `where`: reads, writes, aggregations, `softDelete`/`restore`, dynamic methods and the query builder. Raw SQL isn't affected.
- The relation doesn't have to be loaded.
- Required to-one relations accept `whereSee`, but not `see`: `relationsConfig: { author: { whereSee: "active" } }`.
- It is added to the filter, even if the filter already uses the soft-delete field: with `"active"`, `{ posts: { _some: { deletedAt: { not: null } } } }` matches nothing. Use `whereSee: "all"` in that call.
- Nested filters follow the `relationsConfig` of the repository of the entity that owns each relation.
- It has the same requirements, and throws the same error, as the `see` of a loaded relation.
- `merge()` applies it regardless of `applyOnMerge`, since it only affects which record is found.

[⬆️ Back to top](#top)
