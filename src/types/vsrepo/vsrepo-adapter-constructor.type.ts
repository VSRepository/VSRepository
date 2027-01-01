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
    setGlobalConfig?(config: unknown, contextName?: string): void;

    /**
     * Discards the static state the adapter class keeps for a context, including its global configuration.
     *
     * Adapters only need it when they keep more than the configuration, such as a registry or a cache per context:
     * the configuration alone is already replaced by `setGlobalConfig()`. `@vsrepo/nestjs` calls it once per
     * application, before `setGlobalConfig()`, so an application doesn't inherit what a previous one in the same
     * process left.
     *
     * Instances that already exist must keep working, with the state they were created with.
     *
     * @param contextName Context to reset. Without it, resets the default one.
     */
    resetContext?(contextName?: string): void;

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

    /**
     * Returns a database client that works outside of any active transaction, derived from `db` (the root
     * client or a transaction client).
     *
     * It is meant for ORMs with an implicit transaction context (e.g. MikroORM, whose `EntityManager`
     * resolves to the active transaction of the async context), where the root client keeps resolving to the
     * active transaction while one is open. `@vsrepo/nestjs` uses it to open an independent transaction
     * (the `REQUIRES_NEW` propagation) and to run code outside of the active one
     * (`NOT_SUPPORTED`). Adapters of ORMs without such a context (e.g. Prisma, whose root client is always
     * outside of any transaction) don't need it: `@vsrepo/nestjs` uses `db` itself when it's missing.
     *
     * The returned client must not take part in any transaction, must use a connection of its own when it
     * runs a query, and must not see uncommitted changes of the active transaction. `execInTransaction()`
     * receiving it must open a new, independent transaction.
     *
     * @param db The root database client or a transaction client.
     */
    detachDbClient?(db: any): any;
}
