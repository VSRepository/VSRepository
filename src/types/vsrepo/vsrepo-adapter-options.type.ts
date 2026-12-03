import { VSRepoOrmTypes } from "./vsrepo-orm-types.type.js";

/**
 * ORM-specific options of the given ORM types, passed through the `adapterOptions` option of the
 * repository methods.
 *
 * @publicApi
 */
export type VSRepoAdapterOptions<T extends VSRepoOrmTypes = VSRepoOrmTypes> = T["adapterOptions"];
