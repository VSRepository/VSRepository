import { VSRepoAdapter } from "../../VSRepoAdapter.js";
import { Class } from "../utils/class.type.js";
import { VSRepoTransactionOptions } from "./vsrepo-transaction-options.type.js";

/**
 * Constructor type for a `VSRepoAdapter` implementation.
 *
 * @publicApi
 */
export interface VSRepoAdapterConstructor extends Class<VSRepoAdapter> {
    /** Configures adapter-specific defaults shared by adapter instances. */
    setGlobalConfig?(config: unknown): void;

    /**
     * Opens a transaction directly from a database client when the underlying ORM supports it.
     *
     * Adapters should expose this method when their ORM can start a transaction directly from a
     * `db`. When `db` is already a transaction, it must open a nested transaction (a save point)
     * inside it instead.
     *
     * @param db Database client to open the transaction on, or an existing transaction to nest it in.
     */
    execInTransaction?<R>(
        db: any,
        fn: (tx: any) => Promise<R>,
        options?: Omit<VSRepoTransactionOptions, "db">,
    ): Promise<R>;
}
