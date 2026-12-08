import { NumericLike } from "./numeric-like.type.js";

/**
 * Inclusive `[min, max]` range tuple accepted by the `Between`/`NotBetween`
 * filter.
 *
 * @publicApi
 */
export type Between<T extends NumericLike | Date> = readonly [T, T];
