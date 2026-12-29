import { DYNAMIC_METHODS_KEY } from "../internal/constants/dynamic-methods-key.constant.js";
import { QUERY_METHODS_KEY } from "../internal/constants/query-methods-key.constant.js";
import { DynamicMethodOptions } from "../types/decorators/dynamic-method-options.type.js";
import { VSRepoMethod } from "../types/vsrepo/vsrepo-method.type.js";
import { getQueryMethodsMap } from "./query-method.decorator.js";

export function getDynamicMethodsMap(target: object): Map<string | symbol, VSRepoMethod> {
    return (
        Reflect.getOwnMetadata(DYNAMIC_METHODS_KEY, target) ?? new Map(Reflect.getMetadata(DYNAMIC_METHODS_KEY, target))
    );
}

/**
 * Declares a dynamic method on a `VSRepository` subclass. Applied to a `declare` field, its behavior
 * is inferred from the field name (e.g. `findOneByEmail`, `findByStatusPaginated`, `upsertById`)
 * when the repository is created.
 *
 * @param options Use `proxyTo` for names that don't follow the convention and `injectOrdering` for a fixed ordering.
 *
 * @example
 * ```typescript
 * class UserRepository extends VSRepository<User, string> {
 *     *@DynamicMethod()
 *     declare findByName: (name: string) => Promise<User[]>;
 * }
 * ```
 *
 * @publicApi
 */
export function DynamicMethod<T = any>(options?: DynamicMethodOptions<T>): PropertyDecorator {
    return (target: object, propertyKey: string | symbol) => {
        const methodsMap = getDynamicMethodsMap(target);
        methodsMap.set(propertyKey, { ...options, propertyKey });

        const queryMethodsMap = getQueryMethodsMap(target);

        // the map may be a copy of the parent's, so it has to be stored
        if (queryMethodsMap.delete(propertyKey)) {
            Reflect.defineMetadata(QUERY_METHODS_KEY, queryMethodsMap, target);
        }

        Reflect.defineMetadata(DYNAMIC_METHODS_KEY, methodsMap, target);
    };
}
