import { RELATION_OPERATORS } from "../constants/relation-operators.constant.js";
import { isMergeableObject } from "./is-mergeable-object.util.js";

type Where = Record<string, unknown>;

const isPlainObject = (value: unknown): value is Where => isMergeableObject(value, false);

const isRelationFilter = (value: unknown): value is Where => {
    if (!isPlainObject(value)) return false;

    const keys = Object.keys(value);

    return keys.some(key => RELATION_OPERATORS.has(key));
};

/**
 * Joins two filters of the same relation, so the conditions under the same operator apply to the same record
 * (`{ _some: { title, draft } }`). Returns `undefined` when they can't be joined without changing their meaning.
 */
function joinRelationFilters(current: unknown, added: unknown): Where | undefined {
    if (!isRelationFilter(current) || !isRelationFilter(added)) return undefined;

    const joined = { ...current };

    for (const [operator, where] of Object.entries(added)) {
        if (!Object.hasOwn(joined, operator)) {
            joined[operator] = where;
            continue;
        }

        const currentWhere = joined[operator];

        if (!isPlainObject(currentWhere) || !isPlainObject(where)) return undefined;

        // an empty filter means "any record": joining `_none: {}` with `_none: { title }` would lose the first one
        if (Object.keys(currentWhere).length === 0 || Object.keys(where).length === 0) return undefined;

        joined[operator] = addCondition(currentWhere, where);
    }

    return joined;
}

/**
 * Adds a condition to a group of conditions joined by "and", without modifying either of them. A field that is
 * already in the group goes to its `AND`, since two conditions in the same object could overwrite each other or,
 * inside a `not`, be negated together.
 */
export function addCondition(group: Where, condition: Where): Where {
    const result = { ...group };

    for (const [field, value] of Object.entries(condition)) {
        if (!Object.hasOwn(result, field)) {
            result[field] = value;
            continue;
        }

        const joined = joinRelationFilters(result[field], value);

        if (joined) {
            result[field] = joined;
        } else {
            result.AND = [...((result.AND as Where[] | undefined) ?? []), { [field]: value }];
        }
    }

    return result;
}
