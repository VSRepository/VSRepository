import { UnwrapReference } from "./field-kind.type.js";
import { NumericLike } from "./numeric-like.type.js";

/**
 * Extracts the keys of `T` whose (non-nullable) value type is assignable to
 * `NumericLike` — i.e. the fields eligible as the `field` argument of
 * `increment`/`decrement`/`multiply`/`divide`/`sum`/`average`/`min`/`max`.
 *
 * @publicApi
 */
export type NumericKeys<T> = 0 extends 1 & T
    ? any
    : {
          [P in keyof T]-?: NonNullable<UnwrapReference<T[P]>> extends NumericLike ? P : never;
      }[keyof T];
