/** Modifier that applies a filter to a relation instead of a scalar field. */
export type DynamicMethodRelationOp = "with" | "without" | "some" | "every" | "none";

/**
 * A field referenced by the name of a dynamic method, collected so it can be validated against
 * the entity.
 */
export type DynamicMethodFieldRef = {
    /** Part of the method name it comes from. */
    source: "where" | "orderBy";
    /** Field (or relation) name, as parsed from the method name. */
    name: string;
    /** Field of the related entity, for the relation modifiers (e.g. `city` in `findByAddressWithCity`). */
    nestedField?: string;
    /** The relation modifier used with `name`, if any. */
    relationOp?: DynamicMethodRelationOp;
    /**
     * Operator keyword (`In`, `Is`...) that was removed from the name while parsing it, and the field names that
     * would result if it weren't one. Used to hint that the user probably meant a field that merely
     * looks like it has an operator (`inStock`, `checkIn`, `isActive`).
     */
    operator?: { text: string; name?: string; nestedField?: string };
};
