import { CollectionLike } from "./collection-like.type.js";
import { FieldKind, FieldType } from "./field-kind.type.js";

/**
 * Values of an entity's scalar, non-array fields. It is the object form of a cursor (`after`/`before`)
 * of `VSQueryBuilder.getCursorResult()`: it needs a value for every field of the `orderBy`, and any other
 * key is ignored, so the last item of a page can be passed as is.
 *
 * @publicApi
 */
export type CursorValues<T> = {
    [
        P in keyof T as FieldKind<T[P]> extends "scalar"
            ? NonNullable<FieldType<T[P]>> extends readonly unknown[] | CollectionLike
                ? never
                : P
            : never
    ]?: NonNullable<FieldType<T[P]>>;
};

/**
 * A position in the result set: a cursor returned by `getCursorResult()` (`startCursor`/`endCursor`),
 * base64url-encoded, or an object with the values of the `orderBy` fields.
 *
 * @publicApi
 */
export type CursorPosition<T> = string | CursorValues<T>;

/**
 * Options of `VSQueryBuilder.getCursorResult()`. Paginate forwards with `first`/`after`
 * or backwards with `last`/`before`; the two ways can't be mixed.
 *
 * @publicApi
 */
export type CursorOptions<T> = {
    /** Also run a count of the records matching the filter and return it as `totalCount`. Defaults to `false`. */
    count?: boolean;
} & (
    | {
          /** Page size when paginating forwards. Defaults to the builder's `limit()`. */
          first?: number;
          /** Returns the records after this position. Without it, the page starts at the first record. */
          after?: CursorPosition<T>;
          last?: never;
          before?: never;
      }
    | {
          /** Page size when paginating backwards. Defaults to the builder's `limit()`. */
          last?: number;
          /** Returns the records before this position. Without it, the page ends at the last record. */
          before?: CursorPosition<T>;
          first?: never;
          after?: never;
      }
);
