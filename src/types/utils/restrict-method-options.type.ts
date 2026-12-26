import { VSRepoOrmTypes } from "../vsrepo/vsrepo-orm-types.type.js";
import { MethodOptions } from "./method-options.type.js";

/**
 * Narrowed variant of `MethodOptions` exposing only `db`, `see`, `relationsOptions` and `adapterOptions`.
 *
 * @publicApi
 */
export type RestrictMethodOptions<T, O extends VSRepoOrmTypes = VSRepoOrmTypes> = Pick<
    MethodOptions<T, O>,
    "db" | "see" | "relationsOptions" | "adapterOptions"
>;
