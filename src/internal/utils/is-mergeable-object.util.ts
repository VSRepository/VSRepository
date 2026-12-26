/**
 * `isMergeableObject` of deepmerge for a `where`: keeps class instances (`Decimal`, `Uint8Array`, ...) as they are,
 * instead of cloning them into plain objects.
 */
export function isMergeableObject(value: unknown): value is object {
    if (typeof value !== "object" || value === null) return false;
    if (Array.isArray(value)) return true;

    const prototype = Object.getPrototypeOf(value);

    return prototype === Object.prototype || prototype === null;
}
