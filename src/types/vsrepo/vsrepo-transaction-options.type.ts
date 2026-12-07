import { VSRepoIsolationLevel } from "../../internal/enums/vsrepo-isolation-level.enum.js";
import { ClientOrTransaction } from "../utils/client-or-transaction.type.js";
import { VSRepoAdapterOptions } from "./vsrepo-adapter-options.type.js";
import { VSRepoOrmTypes } from "./vsrepo-orm-types.type.js";

/**
 * Options accepted by `VSRepository.transaction()`.
 *
 * @template T ORM types, used to type `adapterOptions`.
 *
 * @publicApi
 */
export type VSRepoTransactionOptions<T extends VSRepoOrmTypes = VSRepoOrmTypes> = {
    /** Isolation level to use for the transaction. Defaults to the underlying ORM's default. */
    isolationLevel?: VSRepoIsolationLevel | `${VSRepoIsolationLevel}`;
    /** Maximum time (in ms) the transaction is allowed to run before being aborted. */
    timeoutMs?: number;
    /**
     * ORM-specific options forwarded as-is to the adapter.
     */
    adapterOptions?: VSRepoAdapterOptions<T>;

    /**
     * Database client or transaction the transaction must be opened on. Defaults to the repository's own client.
     *
     * Pass a client to run the transaction on a specific connection, or an existing transaction (e.g. the `tx` of
     * an outer `transaction()` callback) to create a nested transaction (a save point) inside it.
     */
    db?: ClientOrTransaction<T>;
};
