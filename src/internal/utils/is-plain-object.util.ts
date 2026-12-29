/**
 * Whether `value` is an object literal, as opposed to an array or a class instance (`Date`, `Decimal`,
 * `Uint8Array`, ...), which is a value of its own in a `where`.
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
    if (typeof value !== "object" || value === null) return false;

    const prototype = Object.getPrototypeOf(value);

    return prototype === Object.prototype || prototype === null;
}
