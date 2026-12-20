import { DynamicMethodFieldRef } from "./dynamic-method-field-ref.type.js";

export interface DynamicMethodCustomization {
    orderPosition?: number;
    paginationPosition?: number;
    injectOrdering?: object | object[];
    /** Fields of the `OrderBy` in the method name. */
    orderByRefs?: DynamicMethodFieldRef[];
}
