import { FieldKind, UnwrapReference } from "../utils/field-kind.type.js";
import { SeeMode } from "../utils/see-mode.type.js";
import { RelationKeys } from "./vsrepo-relations.type.js";

/**
 * Default behavior of a relation when it is loaded through `select` or `relations`, and when it is used as a
 * filter in a `where`.
 *
 * @publicApi
 */
export type VSRepoRelationConfig = {
    /**
     * Soft-delete visibility of the related records. The `see` given in the `relationsOptions` of a call
     * takes precedence, and the `see` of the call itself never affects the relations.
     *
     * With `"active"` or `"removed"`, the repository of the related entity must be registered in the same
     * context (see `registerEntity`) and decorated with `@EnableSoftDelete`; otherwise, loading the
     * relation throws a `VSRepoError`.
     *
     * @default "all"
     */
    see?: SeeMode;
    /**
     * Soft-delete visibility of the related records in the relation filters (`_some`, `_every`, `_none`, `_with`
     * and `_without`) of every operation that receives a `where`, writes included. The `whereSee` and the `see`
     * given in the `relationsOptions` of a call take precedence.
     *
     * It has the same requirements as `see` when it is `"active"` or `"removed"`.
     *
     * default: The `see` of the relation, or `"all"`
     */
    whereSee?: SeeMode;
    /**
     * Whether `see` also applies to the relations loaded by `merge()` and `combine()`.
     *
     * **Careful:** the result of these methods is meant to be saved. With this on, the related records hidden
     * by `see` are missing from it, so an adapter that replaces the whole list on write can disconnect or
     * delete them.
     *
     * @default false
     */
    applyOnMerge?: boolean;
};

/**
 * Default behavior of a required to-one relation, which can only be configured as a filter.
 *
 * @publicApi
 */
export type VSRepoRequiredRelationConfig = Pick<VSRepoRelationConfig, "whereSee">;

/**
 * Keys of the relations of `T` whose loaded records can be filtered: to-many and optional to-one. A required
 * to-one is left out, since filtering it would make a field that can't be `null` come as `null`.
 */
type FilterableRelationKeys<T> = {
    [P in keyof T]-?: FieldKind<T[P]> extends "to-many"
        ? P
        : FieldKind<T[P]> extends "to-one"
          ? null extends UnwrapReference<T[P]>
              ? P
              : undefined extends UnwrapReference<T[P]>
                ? P
                : never
          : never;
}[keyof T];

/**
 * Shape of the `relationsConfig` of a repository: the default behavior of the relations of its entity.
 * It also applies when the entity is loaded as a nested relation of another repository.
 *
 * Required to-one relations only accept `whereSee`.
 *
 * @template T Entity type managed by the repository.
 *
 * @publicApi
 */
export type VSRepoRelationsConfig<T> = {
    [P in RelationKeys<T>]?: P extends FilterableRelationKeys<T> ? VSRepoRelationConfig : VSRepoRequiredRelationConfig;
};
