import { VSRepoValidateDynamicMethods } from "./vsrepo-validate-dynamic-methods.type.js";
import { VSRepoRelationsConfig } from "./vsrepo-relations-config.type.js";
import { VSRepoAdapter } from "../../VSRepoAdapter.js";
import { VSLogLevel } from "../../internal/enums/vs-log-level.enum.js";
import { KeysOfType } from "../utils/keys-of-type.type.js";
import { MergeConfig } from "../utils/merge-config.type.js";
import { Ordering } from "../utils/ordering.type.js";

/**
 * Configuration passed to the `VSRepository` constructor.
 *
 * @template T Entity type managed by the repository.
 * @template K Type of the entity's primary key value.
 *
 * @publicApi
 */
export type VSRepoConfig<T, K> = {
    /** Adapter that translates the repository's operations into calls against the underlying ORM/database. */
    adapter: VSRepoAdapter<T>;
    /** Name of the field that represents the entity's primary key (PK). */
    pkName?: KeysOfType<T, K>;
    /** Minimum severity of messages printed by the repository's internal logger. Defaults to `VSLogLevel.WARN`. */
    logLevel?: VSLogLevel;
    /** Default ordering automatically applied to queries that accept `order`, unless the call overrides it. */
    defaultOrdering?: Ordering<T>;
    /**
     * When `true`, the constructor skips resolving `@DynamicMethod`/`@QueryMethod` fields and the
     * subclass must call `resolveDynamicMethods()` itself.
     *
     * @default false
     */
    lazyDynamicMethods?: boolean;
    /**
     * When `true` (or omitted), raw SQL strings given to `VSRepository.query()` and `@QueryMethod` use
     * VSRepository's own positional placeholders (`?1`, `?2`, ...; 1-based, an index can be repeated)
     * instead of the database's native syntax.
     *
     * @default true
     */
    vsPlaceholders?: boolean;
    /**
     * Validates the field names of dynamic methods against the entity (via `VSRepoAdapter.getEntityFields()`) when
     * they are resolved, so a typo fails on startup instead of on the first call. It covers the fields of the
     * conditions and the `OrderBy` of the method name. All problems found are reported at once, with a
     * "Did you mean" suggestion when possible.
     *
     * - `true`: throws a `VSRepoError` (`VSRepoErrorType.VALIDATION`) listing every problem. It also throws if
     *   the adapter doesn't implement `getEntityFields()`;
     * - `"warn"`: only logs the problems (`WARN`);
     * - `false`: no validation.
     *
     * It can be disabled per method with `@DynamicMethod({ validate: false })`.
     *
     * @default true
     */
    validateDynamicMethods?: VSRepoValidateDynamicMethods;
    /**
     * Default configuration used by `merge()` to combine the stored record with the given object.
     * It is **merged** over the global `mergeConfig` (`VSRepository.setGlobalConfig()`), so only the
     * properties it sets are overridden. The `mergeConfig` given in a `merge()` call is merged over this one.
     */
    mergeConfig?: MergeConfig<T>;
    /**
     * Default behavior of the relations of the entity when they are loaded, such as hiding soft-deleted related
     * records, and when they are used as a filter in a `where`. Required to-one relations only accept `whereSee`.
     *
     * @example
     * ```typescript
     * super({ adapter, relationsConfig: { posts: { see: "active" } } });
     * ```
     */
    relationsConfig?: VSRepoRelationsConfig<T>;
    /**
     * Whether this repository represents its entity in the context, which is how other repositories find the
     * soft-delete field and the `relationsConfig` of the entities they load as relations. An entity can only be
     * registered by one repository class per context: set it to `false` in the others.
     *
     * @default true
     */
    registerEntity?: boolean;
    /**
     * Name of the context the repository belongs to. Each context has its own global config
     * (`VSRepository.setGlobalConfig(config, contextName)`) and its own registered entities.
     *
     * default: The context of the adapter, or the default context if it doesn't have one
     */
    contextName?: string;
};
