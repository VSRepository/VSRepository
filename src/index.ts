import "reflect-metadata";

// Public classes / constructors
export { VSRepository } from "./VSRepository.js";
export { VSRepoAdapter } from "./VSRepoAdapter.js";
export { VSRepoError } from "./errors/VSRepoError.js";
export { VSRepoAdapterError } from "./errors/VSRepoAdapterError.js";
export { DbArg } from "./internal/utils/db-arg.util.js";
export { VSQueryBuilder } from "./internal/utils/vs-query-builder.util.js";
export { VSRawQueryBuilder } from "./internal/utils/vs-raw-query-builder.util.js";
export { VSBrackets } from "./internal/utils/vs-brackets.util.js";
export { VSql } from "./internal/utils/vs-sql.util.js";

// Decorators
export { DynamicMethod } from "./decorators/dynamic-method.decorator.js";
export { QueryMethod } from "./decorators/query-method.decorator.js";
export { EnableSoftDelete } from "./decorators/enable-soft-delete.decorator.js";

// Public enums
export { VSRepoErrorType } from "./internal/enums/vsrepo-error-type.enum.js";
export { VSLogLevel } from "./internal/enums/vs-log-level.enum.js";
export { VSRepoIsolationLevel } from "./internal/enums/vsrepo-isolation-level.enum.js";
export { AdapterErrorCode } from "./internal/enums/adapter-error-code.enum.js";

// Public functions
export { withDb } from "./internal/utils/with-db.util.js";
export {
    getVsPlaceholder,
    getCockroachPlaceholder,
    getMySqlPlaceholder,
    getPostgresPlaceholder,
    getSqlServerPlaceholder,
    getSqlitePlaceholder,
} from "./internal/utils/placeholder-fns.util.js";

// Public types
export type { VSRepoConfig } from "./types/vsrepo/vsrepo-config.type.js";
export type { VSRepoOrmTypes } from "./types/vsrepo/vsrepo-orm-types.type.js";
export type { VSRepoAdapterOptions } from "./types/vsrepo/vsrepo-adapter-options.type.js";
export type {
    VSRepoWhere,
    VSRepoWherePlain,
    VSRepoFieldWhere,
    VSRepoLogicalOperators,
    VSRepoFieldOperators,
} from "./types/vsrepo/vsrepo-where.type.js";
export type { VSRepoRelations, RelationKeys } from "./types/vsrepo/vsrepo-relations.type.js";
export type {
    VSRepoRelationsOptions,
    VSRepoRelationOptions,
    VSRepoOptionalRelationOptions,
    VSRepoToManyRelationOptions,
} from "./types/vsrepo/vsrepo-relations-options.type.js";
export type {
    VSRepoRelationsConfig,
    VSRepoRelationConfig,
    VSRepoRequiredRelationConfig,
} from "./types/vsrepo/vsrepo-relations-config.type.js";
export type { VSRepoSelect } from "./types/vsrepo/vsrepo-select.type.js";
export type { VSRepoTransactionOptions } from "./types/vsrepo/vsrepo-transaction-options.type.js";
export type { AdapterMethodOptions } from "./types/adapter/adapter-method-options.type.js";
export type { AdapterQueryOptions } from "./types/adapter/adapter-query-options.type.js";
export type { DynamicMethodOptions } from "./types/decorators/dynamic-method-options.type.js";
export type { QueryMethodOptions } from "./types/decorators/query-method-options.type.js";
export type { DeepPartial } from "./types/utils/deep-partial.type.js";
export type { CollectionLike } from "./types/utils/collection-like.type.js";
export type { ReferenceLike } from "./types/utils/reference-like.type.js";
export type { FieldKind, FieldType, UnwrapReference } from "./types/utils/field-kind.type.js";
export type { MergeConfig, MergeFieldConfig, MergeFields, MergeOptions } from "./types/utils/merge-config.type.js";
export type { KeysOfType } from "./types/utils/keys-of-type.type.js";
export type { MethodOptions } from "./types/utils/method-options.type.js";
export type { InferMethodReturn } from "./types/utils/infer-method-return.type.js";
export type { InferMethodType } from "./types/utils/infer-method-type.type.js";
export type { Ordering, OrderByField, SortDirection } from "./types/utils/ordering.type.js";
export type { Pagination } from "./types/utils/pagination.type.js";
export type { Primitive } from "./types/utils/primitive.type.js";
export type { SeeMode } from "./types/utils/see-mode.type.js";
export type { VSRepoQueryOptions } from "./types/vsrepo/vsrepo-query-options.type.js";
export type { DecimalLike } from "./types/utils/decimal-like.type.js";
export type { NumericKeys } from "./types/utils/numeric-keys.type.js";
export type { NumericLike } from "./types/utils/numeric-like.type.js";
export type { RestrictMethodOptions } from "./types/utils/restrict-method-options.type.js";
export type { VSRawQueryBuilderTarget } from "./types/vsrepo/vs-raw-query-builder-target.type.js";
export type { VSRawQueryBuilderCondition } from "./types/vsrepo/vs-raw-query-builder-condition.type.js";
export type { VSRawQueryBuilderCteQuery } from "./types/vsrepo/vs-raw-query-builder-cte-query.type.js";
export type { GetPlaceholderFn } from "./types/utils/get-placeholder-fn.type.js";
export type { OrderTuple } from "./types/utils/order-tuple.type.js";
export type { PaginatedResult } from "./types/utils/paginated-result.type.js";
export type { CursorResult } from "./types/utils/cursor-result.type.js";
export type { CursorOptions, CursorPosition, CursorValues } from "./types/utils/cursor-options.type.js";
export type { ResolvedMethodsResult } from "./types/utils/resolved-methods-result.type.js";
export type { ClientOrTransaction } from "./types/utils/client-or-transaction.type.js";
export type { VSRepoGlobalConfig } from "./types/vsrepo/vsrepo-global-config.type.js";
export type { SimpleMethodOptions } from "./types/utils/simple-method-options.type.js";
export type { SimpleAdapterMethodOptions } from "./types/adapter/simple-adapter-method-options.type.js";
export type { RestrictAdapterMethodOptions } from "./types/adapter/restrict-adapter-method-options.type.js";
export type { CompiledQuery } from "./types/utils/compiled-query.type.js";
export type { WithIgnoreConflicts } from "./types/utils/with-ignore-conflicts.type.js";
export type { Class } from "./types/utils/class.type.js";
export type { VSRepoAdapterConstructor } from "./types/vsrepo/vsrepo-adapter-constructor.type.js";
export type { Between } from "./types/utils/between.type.js";
export type { VSRepoEntityFields, VSRepoRelationField } from "./types/adapter/vsrepo-entity-fields.type.js";
export type { VSRepoValidateDynamicMethods } from "./types/vsrepo/vsrepo-validate-dynamic-methods.type.js";

// Internal features
export { VSLogger } from "./internal/utils/vs-logger.util.js";
