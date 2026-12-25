/**
 * Category of a `VSRepoError`, identifying which layer of the library raised it.
 *
 * @publicApi
 */
export enum VSRepoErrorType {
    /** Failure while resolving a dynamic or query method's configuration into a callable method. */
    RESOLVER = "RESOLVER",
    /** The field names of one or more dynamic methods don't match the entity. */
    VALIDATION = "VALIDATION",
    /** Failure while executing a resolved dynamic/query method at runtime. */
    DYNAMIC = "DYNAMIC",
    /** Failure while trying to resolve VSPlaceholders in a query. */
    VS_PLACEHOLDERS = "VS_PLACEHOLDERS",
    /** Invalid usage of a base method (`get`, `save`, `remove`, etc). */
    BASE = "BASE",
    /** Failure raised by a `VSRepoAdapter` while talking to the underlying ORM/database. */
    ADAPTER = "ADAPTER",
    /** An invalid argument was passed to a `VSQueryBuilder` or `VSRawQueryBuilder` method (e.g. a negative `limit`). */
    QUERY_BUILDER = "QUERY_BUILDER",
    /** Invalid usage of the `VSql` class. */
    VSQL = "VSQL",
    /** Invalid soft-delete visibility (`see` or `whereSee`) of a relation, in `relationsConfig` or `relationsOptions`. */
    RELATIONS = "RELATIONS",
}
