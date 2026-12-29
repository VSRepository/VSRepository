import { ClientOrTransaction } from "../../types/utils/client-or-transaction.type.js";
import { VSRepoOrmTypes } from "../../types/vsrepo/vsrepo-orm-types.type.js";

/**
 * Marks the `db` override passed as the last argument of a `@QueryMethod`.
 * Create it with `withDb` instead of instantiating it directly.
 *
 * @publicApi
 */
export class DbArg<T extends VSRepoOrmTypes = VSRepoOrmTypes> {
    /** @param db Client or transaction to wrap. When `undefined`, the call runs on the repository's default client. */
    constructor(private readonly db?: ClientOrTransaction<T>) {}

    /** Returns the wrapped database client or transaction, or `undefined` if there is none. */
    getDb(): ClientOrTransaction<T> | undefined {
        return this.db;
    }
}
