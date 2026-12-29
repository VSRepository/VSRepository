import { DecimalLike } from "../utils/decimal-like.type.js";
import { FieldKind, FieldType } from "../utils/field-kind.type.js";

type VSRepoNullable<V> = undefined extends V ? V | null : V;

/**
 * Operators available to filter a single scalar field's value.
 *
 * @publicApi
 */
export type VSRepoFieldOperators<V> = {
    /** Matches records where the field equals `V`. */
    equals?: VSRepoNullable<V>;
    /** Negates the given value or operator object. */
    not?: VSRepoNullable<V> | VSRepoFieldOperators<V>;
} & (NonNullable<V> extends infer U
    ? (U extends number | bigint | Date | DecimalLike
          ? {
                /** Matches records where the field is between the given `[min, max]` tuple, inclusive. */
                between?: readonly [Exclude<V, null | undefined>, Exclude<V, null | undefined>];
            }
          : {}) &
          (U extends string
              ? {
                    /** Matches records where the field contains the given substring. */
                    contains?: string;
                    /** Matches records where the field starts with the given substring. */
                    startsWith?: string;
                    /** Matches records where the field ends with the given substring. */
                    endsWith?: string;
                    /** Applies all the filters of the field case-insensitively, including the ones inside its `not`. */
                    ignoreCase?: boolean;
                    /** Matches records where the field matches the given SQL `LIKE` pattern (e.g. `"na%"`). */
                    like?: string;
                }
              : {})
    : {}) &
    ([NonNullable<V>] extends [boolean]
        ? {}
        : {
              /** Matches records where the field is one of the given values. */
              in?: readonly NonNullable<V>[];
              /** Matches records where the field is none of the given values. */
              notIn?: readonly NonNullable<V>[];
              /** Matches records where the field is greater than the given value. */
              gt?: NonNullable<V>;
              /** Matches records where the field is greater than or equal to the given value. */
              gte?: NonNullable<V>;
              /** Matches records where the field is less than the given value. */
              lt?: NonNullable<V>;
              /** Matches records where the field is less than or equal to the given value. */
              lte?: NonNullable<V>;
          });

/**
 * Value accepted for a single scalar field in a `VSRepoWhere`/`VSRepoWherePlain`
 * filter: either a direct value (shorthand for `equals`) or a `VSRepoFieldOperators` object.
 *
 * @publicApi
 */
export type VSRepoFieldWhere<V> = VSRepoNullable<V> | VSRepoFieldOperators<V>;

/**
 * Field-level filters for an entity, without the top-level `AND`/`OR`/`NOT`
 * logical operators (see `VSRepoWhere` for those).
 *
 * @publicApi
 */
export type VSRepoWherePlain<T> = {
    [P in keyof T]?: FieldKind<T[P]> extends "scalar"
        ? VSRepoFieldWhere<FieldType<T[P]>>
        : FieldKind<T[P]> extends "to-many"
          ? {
                /** Matches records where at least one related record matches the given filter. */
                _some?: VSRepoWhere<FieldType<T[P]>>;
                /** Matches records where every related record matches the given filter. */
                _every?: VSRepoWhere<FieldType<T[P]>>;
                /** Matches records where no related record matches the given filter. */
                _none?: VSRepoWhere<FieldType<T[P]>>;
            }
          : {
                /** Matches records whose related record matches the given filter. */
                _with?: VSRepoWhere<FieldType<T[P]>>;
                /** Matches records whose related record does not match the given filter. */
                _without?: VSRepoWhere<FieldType<T[P]>>;
            };
};

/**
 * Top-level logical operators, which can be nested arbitrarily.
 *
 * @publicApi
 */
export type VSRepoLogicalOperators<T> = {
    /** Combines multiple filters, matching records that satisfy all of them. */
    AND?: VSRepoWhere<T> | VSRepoWhere<T>[];
    /** Combines multiple filters, matching records that satisfy at least one of them. */
    OR?: VSRepoWhere<T> | VSRepoWhere<T>[];
    /** Negates one or more filters, matching records that satisfy none of them. */
    NOT?: VSRepoWhere<T> | VSRepoWhere<T>[];
};

/**
 * Filter shape accepted by the `where` clause of repository/adapter methods.
 *
 * @publicApi
 */
export type VSRepoWhere<T> = VSRepoWherePlain<T> & VSRepoLogicalOperators<T>;
