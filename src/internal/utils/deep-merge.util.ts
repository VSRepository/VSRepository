import { PlainObject } from "../../types/utils/plain-object.type.js";
import { isPlainObject } from "./is-plain-object.util.js";

/**
 * Merges two plain objects into a new one, without changing them. The values of `override` win, except for the
 * `undefined` ones, which keep the value of `base`.
 */
export function deepMerge<T extends object>(base: T, override: T): T {
    const result: PlainObject = { ...base };

    for (const [key, value] of Object.entries(override)) {
        if (value === undefined) continue;

        const current = Object.hasOwn(result, key) ? result[key] : undefined;

        result[key] = isPlainObject(current) && isPlainObject(value) ? deepMerge(current, value) : value;
    }

    return result as T;
}
