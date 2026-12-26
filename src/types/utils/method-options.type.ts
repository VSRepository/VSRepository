import { SeeMode } from "./see-mode.type.js";
import { VSRepoOrmTypes } from "../vsrepo/vsrepo-orm-types.type.js";
import { VSRepoRelations } from "../vsrepo/vsrepo-relations.type.js";
import { VSRepoRelationsOptions } from "../vsrepo/vsrepo-relations-options.type.js";
import { VSRepoSelect } from "../vsrepo/vsrepo-select.type.js";
import { ClientOrTransaction } from "./client-or-transaction.type.js";
import { Pagination } from "./pagination.type.js";
import { Ordering } from "./ordering.type.js";
import { VSRepoAdapterOptions } from "../vsrepo/vsrepo-adapter-options.type.js";

/**
 * Options accepted by the repository methods.
 *
 * @template T Entity type managed by the repository.
 * @template K ORM client/transaction types, used to type `db`.
 *
 * @publicApi
 */
export type MethodOptions<T, K extends VSRepoOrmTypes = VSRepoOrmTypes> = {
    /** Fields (and nested relation fields) to select in the result. */
    select?: VSRepoSelect<T>;
    /** Relations to eagerly load alongside the result. */
    relations?: VSRepoRelations<T>;
    /**
     * Filter, order and pagination of the related records loaded by `select` or `relations`.
     * Only configures relations that are already being loaded; it doesn't load them by itself.
     * Its `whereSee` (or `see`) also sets the soft-delete visibility of the relation filters of the `where`.
     */
    relationsOptions?: VSRepoRelationsOptions<T>;
    /** Visibility mode for records with soft-delete. Defaults to `"active"`. It doesn't affect the loaded relations. */
    see?: SeeMode;
    /** Database client or transaction to run this operation in, instead of the repository's default client. */
    db?: ClientOrTransaction<K>;
    /** Limit and offset to apply to the query. */
    pagination?: Pagination;
    /** Ordering to apply to the query. Overrides the repository's `defaultOrdering`. */
    order?: Ordering<T>;
    /**
     * ORM-specific options forwarded as-is to the adapter (e.g. lock mode, load strategy).
     */
    adapterOptions?: VSRepoAdapterOptions<K>;
};
