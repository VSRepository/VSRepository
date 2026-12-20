import { DynamicMethodFieldRef } from "../dynamic-methods/dynamic-method-field-ref.type.js";

export type VSRepoUglyWhere = {
    pushProperty: string;
    autoInjectVal?: boolean | {} | null;
    properties?: {
        ignoreCase?: boolean;
    };
    betweenMode?: boolean;
    name: string;
    nestedField?: string;
    /** Field referenced by this part of the method name, used to validate it against the entity. */
    fieldRef?: DynamicMethodFieldRef;
};
