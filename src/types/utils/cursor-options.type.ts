import { CollectionLike } from "./collection-like.type.js";
import { FieldKind, FieldType } from "./field-kind.type.js";

/**
 * Values of an entity's scalar fields, except arrays and binaries. It is the object form of a cursor (`after`/`before`)
 * of `VSQueryBuilder.getCursorResult()`: it needs a value for every field of the `orderBy`, and any other
 * key is ignored, so the last item of a page can be passed as is.
 *
 * @publicApi
 */
export type CursorValues<T> = {
    [
        P in keyof T as FieldKind<T[P]> extends "scalar"
            ? NonNullable<FieldType<T[P]>> extends readonly unknown[] | CollectionLike | ArrayBuffer | ArrayBufferView
                ? never
                : P
            : never
    ]?: FieldType<T[P]>;
};

/**
 * A position in the result set: a cursor returned by `getCursorResult()` (`startCursor`/`endCursor`),
 * base64url-encoded, or an object with the values of the `orderBy` fields.
 *
 * @publicApi
 */
export type CursorPosition<T> = string | CursorValues<T>;

/**
 * Options of `VSQueryBuilder.getCursorResult()`. The page size comes from the builder's `limit()` and the
 * direction (and position) from its `after()`/`before()`.
 *
 * @publicApi
 */
export type CursorOptions = {
    /** Also run a count of the records matching the filter and return it as `totalCount`. Defaults to `false`. */
    count?: boolean;
};
