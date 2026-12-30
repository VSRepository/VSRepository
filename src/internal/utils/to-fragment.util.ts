import { VSRepoError } from "../../errors/VSRepoError.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import { VSql } from "./vs-sql.util.js";

export function validateNonEmptyString(value: string, context: string): void {
    if (value.trim().length === 0) {
        throw new VSRepoError(
            `${context}: Invalid value: Expected a non-empty string but received ${value}`,
            VSRepoErrorType.QUERY_BUILDER,
        );
    }
}

/** Converts a raw string into a `VSql.raw` fragment (validating it isn't empty/blank first,
 * since that would silently compile into broken SQL — e.g. a trailing comma or an empty
 * `where ()`) or passes an already-built `VSql` fragment through untouched.
 *
 * @param context Name of the calling method/argument, used in the `VSRepoError` message. */
export function toFragment(value: string | VSql, context: string): VSql {
    if (typeof value !== "string") {
        return value;
    }

    validateNonEmptyString(value, context);

    return VSql.raw(value);
}
