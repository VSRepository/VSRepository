import { VSRepoError } from "../../errors/VSRepoError.js";
import { DecimalLike } from "../../types/utils/decimal-like.type.js";
import { Ordering } from "../../types/utils/ordering.type.js";
import { VSRepoWhere } from "../../types/vsrepo/vsrepo-where.type.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";

type CursorDirection = "asc" | "desc";

/** A field of the `orderBy` used by the cursor pagination. */
export type CursorOrderField = { field: string; direction: CursorDirection };

type EncodedCursorValue = string | number | boolean | { $d: string } | { $b: string } | { $n: string };

type CursorPayload = { o: string[]; v: EncodedCursorValue[] };

function cursorError(message: string, cause?: unknown): VSRepoError {
    return new VSRepoError(message, VSRepoErrorType.QUERY_BUILDER, cause);
}

function isDecimalLike(value: object): value is DecimalLike {
    return typeof (value as any).toNumber === "function" && typeof (value as any).decimalPlaces === "function";
}

function encodeValue(field: string, value: unknown): EncodedCursorValue {
    if (value === null) {
        throw cursorError(
            `orderBy.${field}: Cursor pagination doesn't support null values in the fields of the orderBy`,
        );
    }

    switch (typeof value) {
        case "string":
        case "boolean":
            return value;
        case "number":
            if (!Number.isFinite(value)) {
                throw cursorError(`orderBy.${field}: Expected a finite number but received ${value}`);
            }

            return value;
        case "bigint":
            return { $b: value.toString() };
        case "object":
            if (value instanceof Date) {
                if (Number.isNaN(value.getTime())) {
                    throw cursorError(`orderBy.${field}: Invalid Date`);
                }

                return { $d: value.toISOString() };
            }
            if (isDecimalLike(value)) {
                return { $n: value.toString() };
            }
    }

    throw cursorError(`orderBy.${field}: Unsupported value type for a cursor`);
}

function decodeValue(value: unknown): unknown {
    if (typeof value === "string" || typeof value === "boolean") return value;
    if (typeof value === "number" && Number.isFinite(value)) return value;

    if (typeof value === "object" && value !== null) {
        const keys = Object.keys(value);
        const tagged = value as Record<string, unknown>;

        if (keys.length === 1 && typeof tagged.$d === "string") {
            const date = new Date(tagged.$d);

            if (!Number.isNaN(date.getTime())) return date;
        }
        if (keys.length === 1 && typeof tagged.$b === "string") {
            try {
                return BigInt(tagged.$b);
            } catch {
                // falls to the error below
            }
        }
        if (keys.length === 1 && typeof tagged.$n === "string") return tagged.$n;
    }

    throw cursorError("cursor: Invalid cursor");
}

function signatureOf(fields: CursorOrderField[]): string[] {
    return fields.map(({ field, direction }) => `${field}:${direction}`);
}

/**
 * Flattens an `Ordering` into a list of fields with a normalized direction.
 * Only scalar fields of the entity are supported.
 */
export function normalizeCursorOrder<T>(order: Ordering<T> | undefined): CursorOrderField[] {
    const fields: CursorOrderField[] = [];

    for (const orderBy of Array.isArray(order) ? order : order ? [order] : []) {
        for (const [field, direction] of Object.entries(orderBy)) {
            if (direction === undefined) continue;

            if (typeof direction !== "string") {
                throw cursorError(`orderBy.${field}: Cursor pagination doesn't support ordering by relations`);
            }
            if (fields.some(f => f.field === field)) {
                throw cursorError(`orderBy.${field}: The field appears more than once in the orderBy`);
            }

            fields.push({ field, direction: direction.toLowerCase() as CursorDirection });
        }
    }

    if (!fields.length) {
        throw cursorError("orderBy: Cursor pagination requires an orderBy");
    }

    return fields;
}

/** The same ordering with every direction inverted, used to paginate backwards. */
export function invertCursorOrder<T>(fields: CursorOrderField[]): Ordering<T> {
    return fields.map(({ field, direction }) => ({
        [field]: direction === "asc" ? "desc" : "asc",
    })) as Ordering<T>;
}

/** Encodes the values of the `orderBy` fields of `item` as an opaque base64url cursor. */
export function encodeCursor(fields: CursorOrderField[], item: object): string {
    const values = fields.map(({ field }) => {
        const value = (item as Record<string, unknown>)[field];

        if (value === undefined) {
            throw cursorError(`orderBy.${field}: The field isn't in the result; include it in the select`);
        }

        return encodeValue(field, value);
    });
    const payload: CursorPayload = { o: signatureOf(fields), v: values };

    return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

/**
 * Returns the values of the `orderBy` fields (in the order of `fields`) held by a cursor, that can be
 * a string generated by `encodeCursor()` or an object with the values.
 */
export function resolveCursorValues(fields: CursorOrderField[], cursor: string | object): unknown[] {
    if (typeof cursor === "object") {
        return fields.map(({ field }) => {
            const value = (cursor as Record<string, unknown>)[field];

            if (value === undefined) {
                throw cursorError(`cursor.${field}: Missing value of an orderBy field`);
            }

            return decodeValue(encodeValue(field, value));
        });
    }

    let payload: Partial<CursorPayload> | null;

    try {
        payload = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    } catch (error) {
        throw cursorError("cursor: Invalid cursor", error);
    }

    if (!payload || !Array.isArray(payload.o) || !Array.isArray(payload.v) || payload.o.length !== payload.v.length) {
        throw cursorError("cursor: Invalid cursor");
    }

    const signature = signatureOf(fields);

    if (payload.o.length !== signature.length || payload.o.some((entry, i) => entry !== signature[i])) {
        throw cursorError("cursor: The cursor was generated with a different orderBy");
    }

    return payload.v.map(decodeValue);
}

/**
 * Builds the filter of the records that come after (or before, when `backward`) the position
 * described by `values`: `OR[{a > va}, {a = va, b < vb}, {a = va, b = vb, c > vc}]`.
 */
export function buildKeysetWhere<T>(fields: CursorOrderField[], values: unknown[], backward: boolean): VSRepoWhere<T> {
    const clauses = fields.map(({ field, direction }, index) => {
        const clause: Record<string, unknown> = {};

        fields.slice(0, index).forEach((previous, i) => {
            clause[previous.field] = values[i];
        });

        clause[field] = { [(direction === "asc") !== backward ? "gt" : "lt"]: values[index] };

        return clause;
    });

    return (clauses.length === 1 ? clauses[0] : { OR: clauses }) as VSRepoWhere<T>;
}
