import { VSRepoOrmTypes } from "../vsrepo/vsrepo-orm-types.type.js";
import { DeepPartial } from "./deep-partial.type.js";
import { IsWrapperField } from "./field-kind.type.js";
import { MethodOptions } from "./method-options.type.js";
import { Primitive } from "./primitive.type.js";

type ArrayItem<T> = NonNullable<T> extends readonly (infer U)[] ? U : never;
type IsEntity<T> = T extends Primitive ? false : T extends readonly unknown[] ? false : true;

/**
 * Merge strategy for a single field of the entity:
 *
 * - `"to-one"` — nested entity. The source object is merged into the target object, instead of replacing it. With
 *   `pk`, it replaces the target object when both have a `pk` value and they differ.
 * - `"to-many"` — array of entities. Items are matched between target and source through the
 *   `pk` field: matched items are merged, items present only in the target are kept, and items
 *   present only in the source are appended. Items without a `pk` value can't be matched, so those from the
 *   target are kept and those from the source are appended.
 * - `"concat"` — array of scalars. Concatenates the lists.
 * - `"custom"` — available for any field. Stores whatever `customFn(target, source)` returns.
 *
 * Fields without a strategy are simply overwritten by the source value (nested objects and arrays included).
 *
 * `customFn` receives the source as a `DeepPartial` of the field (for ORM wrappers, an array, a partial
 * entity, the wrapper itself...). `CollectionLike` and `ReferenceLike` fields (ORM wrappers) only accept
 * `"custom"`: the core can't build new wrappers or entities, so merging them is up to `customFn`.
 *
 * @template T Type of the field being configured.
 *
 * @publicApi
 */
export type MergeFieldConfig<T> =
    | {
          strategy: "custom";
          /**
           * Receives the current (target) and incoming (source) values and returns the value to store.
           * `target` is `undefined` when the stored record doesn't have the field (e.g. a relation that wasn't loaded).
           */
          customFn: (target: T | undefined, source: DeepPartial<T>) => T;
      }
    | ([T] extends [never]
          ? {
                strategy: "concat";
                /**
                 * Which list comes first in the result: `"target"` (the stored items) or `"source"` (the incoming items).
                 *
                 * @default "target"
                 */
                whosFirst?: "source" | "target";
                /**
                 * @default false
                 */
                deduplicate?: boolean;
            }
          : IsWrapperField<T> extends true
            ? never
            : NonNullable<T> extends readonly unknown[]
              ? IsEntity<ArrayItem<T>> extends true
                  ? {
                        strategy: "to-many";
                        /** Field of the items that identifies them, used to match target and source items. */
                        pk: keyof ArrayItem<T> & string;
                        /**
                         * Per-field strategies applied when merging two matched items. When omitted, the source
                         * item's fields simply overwrite the target item's.
                         */
                        fields?: MergeFields<ArrayItem<T>>;
                    }
                  : {
                        strategy: "concat";
                        /**
                         * Which list comes first in the result: `"target"` (the stored items) or `"source"` (the incoming items).
                         *
                         * @default "target"
                         */
                        whosFirst?: "source" | "target";
                        /**
                         * @default false
                         */
                        deduplicate?: boolean;
                    }
              : IsEntity<NonNullable<T>> extends true
                ? {
                      strategy: "to-one";
                      /**
                       * Field that identifies the nested entity. When the target and the source have different values in it
                       * (compared with `===`), they are different records, so the source replaces the target instead of
                       * being merged into it. When omitted, or when one of them has no value, they are always merged.
                       */
                      pk?: keyof NonNullable<T> & string;
                      /**
                       * Per-field strategies applied when merging the nested entity. When omitted, the source
                       * object's fields simply overwrite the target object's.
                       */
                      fields?: MergeFields<NonNullable<T>>;
                  }
                : never);

/**
 * @publicApi
 */
export type MergeFields<T> = Partial<{
    [K in keyof T]: MergeFieldConfig<T[K]>;
}>;

/**
 * Controls how `VSRepository.merge()` combines the stored record (target) with the given object (source).
 * `undefinedBehavior` and `nullBehavior` are also applied to nested
 * entities merged through `"to-one"`/`"to-many"`.
 *
 * @template T Entity type managed by the repository.
 *
 * @publicApi
 */
export interface MergeConfig<T> {
    /**
     * What to do with source fields whose value is `undefined`:
     * - `"ignore"` — skip them, so the target keeps its current value.
     * - `"keep"` — write the `undefined` over the target's value.
     *
     * @default "ignore"
     */
    undefinedBehavior?: "keep" | "ignore";
    /**
     * What to do with source fields whose value is `null`:
     * - `"keep"` — write the `null` over the target's value.
     * - `"ignore"` — skip them, so the target keeps its current value.
     *
     * @default "keep"
     */
    nullBehavior?: "keep" | "ignore";
    /**
     * Per-field merge strategies (see `MergeFieldConfig`). Fields not listed here are overwritten by the source value.
     */
    fields?: MergeFields<T>;
}

/**
 * Options accepted by `VSRepository.merge()`: everything in `MethodOptions` plus `mergeConfig`.
 *
 * @template T Entity type managed by the repository.
 * @template K ORM client/transaction types, used to type `db`.
 *
 * @publicApi
 */
export interface MergeOptions<T, K extends VSRepoOrmTypes = VSRepoOrmTypes> extends MethodOptions<T, K> {
    /**
     * Merge configuration for this call. It is **merged** over the repository's `mergeConfig`
     * (which already includes the global one), so only the properties it sets are overridden.
     *
     * default: The repository's `mergeConfig`, or no configuration if it doesn't have one
     */
    mergeConfig?: MergeConfig<T>;
}
