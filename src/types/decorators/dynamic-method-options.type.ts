import { Ordering } from "../utils/ordering.type.js";
import { VSRepoValidateDynamicMethods } from "../vsrepo/vsrepo-validate-dynamic-methods.type.js";

/**
 * Options accepted by the `@DynamicMethod` decorator.
 *
 * @publicApi
 */
export type DynamicMethodOptions<T = any> = {
    /** Redirects the method's logic to another valid dynamic-method pattern. Useful for method names that don't follow the naming convention. */
    proxyTo?: string;
    /** Fixed ordering automatically injected into the query, overriding the repository's `defaultOrdering`. */
    injectOrdering?: Ordering<T>;
    /**
     * Overrides `validateDynamicMethods` (instance and global) for this method. Use `false` for a method whose
     * name the validation can't check properly (e.g. a field the adapter doesn't report).
     */
    validate?: VSRepoValidateDynamicMethods;
};
