<a id="top"></a>

# Configuration

🇺🇸 English | [🇧🇷 Português](./configuration.pt-BR.md)

[← Back to the table of contents](./README.md)

## Constructor config

`VSRepoConfig<Entity, PKType>`, passed to `super(...)` inside your repository's constructor:

| Option                   | Type                            | Description                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------ | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `adapter`                | `VSRepoAdapter<Entity>`         | **Required.** The adapter instance that translates repository calls into calls against the underlying ORM/database.                                                                                                                                                                                                                                                                                                  |
| `pkName`                 | `KeysOfType<Entity, PKType>`    | Optional. Name of the field that represents the entity's primary key. When omitted, the repository falls back to the adapter's `getPkName()`. If the adapter does not implement it either, the constructor throws a `VSRepoError`.                                                                                                                                                                                   |
| `defaultOrdering`        | `Ordering<Entity>`              | Optional. Default ordering applied automatically to queries that accept `order`, unless overridden per call.                                                                                                                                                                                                                                                                                                         |
| `logLevel`               | `VSLogLevel`                    | Optional. Minimum severity printed by the internal logger. Defaults to `VSLogLevel.WARN`; use `VSLogLevel.NONE` to disable logging completely.                                                                                                                                                                                                                                                                       |
| `lazyDynamicMethods`     | `boolean`                       | Optional. Defaults to `false`. When `true`, postpones resolving `@DynamicMethod`/`@QueryMethod` methods — the repository itself must call `resolveDynamicMethods()` manually later. See [Lazily resolving dynamic methods](./dynamic-methods.md#lazily-resolving-dynamic-methods).                                                                                                                                   |
| `vsPlaceholders`         | `boolean`                       | Optional. Defaults to `true`. Raw SQL strings passed to `query()` and `@QueryMethod` use VSRepository's own placeholders (`?1`, `?2`, ...) instead of your adapter's native syntax. Pass `false` to write the native syntax instead. See [Agnostic placeholders with `vsPlaceholders`](./query-methods.md#agnostic-placeholders-with-vsplaceholders).                                                                |
| `validateDynamicMethods` | `boolean \| "warn"`             | Optional. Defaults to `true`. Validates the field names of dynamic methods against the entity (via the adapter's `getEntityFields()`) when they are resolved: `true` throws listing every problem, `"warn"` only logs them (but, like `true`, still throws if the adapter doesn't implement `getEntityFields()`) and `false` disables it. See [Validating field names](./dynamic-methods.md#validating-field-names). |
| `mergeConfig`            | `MergeConfig<Entity>`           | Optional. Default configuration used by `merge()`/`combine()`, merged over the global one; a call can override parts of it with `options.mergeConfig`. See [Merging records with `merge`](./base-methods.md#merging-records-with-merge).                                                                                                                                                                             |
| `relationsConfig`        | `VSRepoRelationsConfig<Entity>` | Optional. Default behavior of the relations of the entity when they are loaded or used as a filter, such as hiding soft-deleted related records. See [Soft-delete in loaded relations](./soft-delete.md#soft-delete-in-loaded-relations).                                                                                                                                                                            |
| `registerEntity`         | `boolean`                       | Optional. Defaults to `true`. Whether this repository represents its entity in the context, so that other repositories can apply soft-delete to it when they load it as a relation. See [Registered entities](./soft-delete.md#registered-entities).                                                                                                                                                                 |
| `contextName`            | `string`                        | Optional. Name of the context the repository belongs to. Defaults to the context of the adapter, or to the default context if it doesn't have one. See [Contexts](#contexts).                                                                                                                                                                                                                                        |

## Global configuration

`VSRepository.setGlobalConfig()` sets defaults shared by every repository. Per-repository config takes precedence, and only repositories created **after** the call are affected, so call it once at startup, before instantiating any repository:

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

Each call **replaces** the whole previous configuration of the same [context](#contexts), it isn't merged with it: a field left out of the second call goes back to its default.

| Field                    | Description                                                                                                                                                                                                 |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `softDeleteField`        | Soft-delete field used by `@EnableSoftDelete()` when it doesn't specify one itself.                                                                                                                         |
| `logLevel`               | Default for the `logLevel` option.                                                                                                                                                                          |
| `lazyDynamicMethods`     | Default for the `lazyDynamicMethods` option.                                                                                                                                                                |
| `vsPlaceholders`         | Default for the `vsPlaceholders` option.                                                                                                                                                                    |
| `validateDynamicMethods` | Default for the `validateDynamicMethods` option.                                                                                                                                                            |
| `mergeConfig`            | Default `undefinedBehavior` and `nullBehavior` for `merge()`/`combine()`. Repository and call configs are merged over it, see [Merging records with `merge`](./base-methods.md#merging-records-with-merge). |

### Contexts

Each context has its own global configuration and its own [registered entities](./soft-delete.md#registered-entities), so an application with several databases can keep them apart. Pass the name of the context as the second argument of `setGlobalConfig()`, and set the `contextName` of its repositories:

```typescript
VSRepository.setGlobalConfig({ softDeleteField: "deletedAt" }); // default context
VSRepository.setGlobalConfig({ softDeleteField: "removed_at" }, "analytics"); // "analytics" context

class EventRepository extends VSRepository<Event, string> {
    constructor() {
        super({ adapter, contextName: "analytics" });
    }
}
```

Contexts don't inherit from each other: a repository of `"analytics"` ignores the global configuration of the default context. `contextName` can be omitted if the adapter already reports its context.

#### Resetting a context

The global configuration and the registered entities live as long as the process. If it creates more than one application, such as in a test suite, call `resetContext()` before creating the repositories of each one, so they don't inherit what the previous one left:

```typescript
VSRepository.resetContext(); // default context
VSRepository.resetContext("analytics"); // "analytics" context
```

Repositories that already exist aren't affected: they keep the context they were created in.

[⬆️ Back to top](#top)
