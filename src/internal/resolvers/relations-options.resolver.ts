import { VSRepoError } from "../../errors/VSRepoError.js";
import { AdapterMethodOptions } from "../../types/adapter/adapter-method-options.type.js";
import { SeeMode } from "../../types/utils/see-mode.type.js";
import { VSRepoEntitiesRegistry, VSRepoRegisteredEntity } from "../../types/vsrepo/vsrepo-context.type.js";
import { VSRepoRelationsOptions } from "../../types/vsrepo/vsrepo-relations-options.type.js";
import { VSRepoWhere } from "../../types/vsrepo/vsrepo-where.type.js";
import { RELATION_OPERATORS } from "../constants/relation-operators.constant.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import { isPlainObject } from "../utils/is-plain-object.util.js";
import { VSLogger } from "../utils/vs-logger.util.js";

type LoadTree = Record<string, unknown>;

type RelationOptions = {
    see?: SeeMode;
    whereSee?: SeeMode;
    where?: VSRepoWhere<any>;
    relationsOptions?: RelationsOptions;
};

type RelationsOptions = Record<string, RelationOptions | undefined>;

type Where = Record<string, unknown>;

const LOGICAL_OPERATORS = new Set(["AND", "OR", "NOT"]);

const isObject = (value: unknown): value is Where => typeof value === "object" && value !== null;

const isRelationFilter = (value: unknown): value is Where =>
    isObject(value) && Object.keys(value).some(key => RELATION_OPERATORS.has(key));

/** Whether the operators of a field don't restrict anything. Relation operators always do, even with `{}`. */
const isEmptyFieldFilter = (filter: unknown): boolean =>
    isPlainObject(filter) &&
    Object.entries(filter).every(
        ([operator, value]) =>
            value === undefined || operator === "ignoreCase" || (operator === "not" && isEmptyFieldFilter(value)),
    );

/** Whether `where` doesn't restrict anything. An `OR` always does: without any valid item, it matches nothing. */
const isEmptyWhere = (where: Where): boolean =>
    Object.entries(where).every(([key, value]) => {
        if (value === undefined) return true;
        if (key === "OR") return false;
        if (key === "AND" || key === "NOT") {
            return (Array.isArray(value) ? value : [value]).every(
                item => item === undefined || (isObject(item) && isEmptyWhere(item)),
            );
        }

        return isEmptyFieldFilter(value);
    });

/** Options of relations that aren't loaded, without the `see` and the `whereSee` that adapters don't know. */
function withoutVisibility(relationsOptions: RelationsOptions | undefined): RelationsOptions | undefined {
    const resolved: RelationsOptions = {};

    for (const [relation, relationOptions] of Object.entries(relationsOptions ?? {})) {
        const { see: _see, whereSee: _whereSee, ...options }: RelationOptions = relationOptions ?? {};

        if (options.relationsOptions) options.relationsOptions = withoutVisibility(options.relationsOptions);
        if (Object.values(options).some(value => value !== undefined)) resolved[relation] = options;
    }

    return Object.keys(resolved).length > 0 ? resolved : undefined;
}

/**
 * Turns the soft-delete visibility of the relations into filters, so adapters don't have to know about soft
 * delete: `see` into the `where` of the `relationsOptions` of the loaded relations, and `whereSee` into the
 * relation filters of the `where`.
 */
export class RelationsOptionsResolver<T> {
    constructor(
        private readonly entity: VSRepoRegisteredEntity,
        private readonly entities: VSRepoEntitiesRegistry,
        private readonly logger?: VSLogger,
    ) {}

    /** Same resolver, but its errors are only thrown, not logged. */
    withoutLogs(): RelationsOptionsResolver<T> {
        return new RelationsOptionsResolver<T>(this.entity, this.entities);
    }

    /**
     * @param merging Whether the result is going to be merged (`merge()`/`combine()`), which skips the
     * relations configured without `applyOnMerge`.
     */
    resolve(
        options: Pick<AdapterMethodOptions<T>, "select" | "relations" | "relationsOptions">,
        merging = false,
    ): VSRepoRelationsOptions<T> | undefined {
        // `select` wins over `relations`, as in the adapters
        const tree = options.select ?? options.relations;
        const relationsOptions = options.relationsOptions;

        if (!tree) return withoutVisibility(relationsOptions);

        return this.resolveLevel(this.entity, tree, relationsOptions, merging);
    }

    /** Applies the `whereSee` of the relations to the relation filters of `where`. */
    resolveWhere(
        where: VSRepoWhere<T> | undefined,
        relationsOptions?: VSRepoRelationsOptions<T>,
    ): VSRepoWhere<T> | undefined {
        return where && (this.resolveWhereLevel(this.entity, where, relationsOptions, "") as VSRepoWhere<T>);
    }

    private resolveWhereLevel(
        entity: VSRepoRegisteredEntity | undefined,
        where: Where,
        relationsOptions: RelationsOptions | undefined,
        parentPath: string,
    ): Where {
        const resolveNested = (nested: unknown) =>
            isObject(nested) ? this.resolveWhereLevel(entity, nested, relationsOptions, parentPath) : nested;

        const resolved: Where = {};

        for (const [key, value] of Object.entries(where)) {
            if (LOGICAL_OPERATORS.has(key)) {
                resolved[key] = Array.isArray(value) ? value.map(resolveNested) : resolveNested(value);
            } else if (isRelationFilter(value)) {
                resolved[key] = this.resolveRelationFilter(entity, key, value, relationsOptions?.[key], parentPath);
            } else {
                resolved[key] = value;
            }
        }

        return resolved;
    }

    private resolveRelationFilter(
        entity: VSRepoRegisteredEntity | undefined,
        relation: string,
        filter: Where,
        options: RelationOptions | undefined,
        parentPath: string,
    ): Where {
        const path = parentPath + relation;
        const { target, knownReference } = this.findTarget(entity, relation);
        const config = entity?.relationsConfig?.[relation];
        const see = options?.whereSee ?? options?.see ?? config?.whereSee ?? config?.see ?? "all";
        const resolved: Where = {};

        for (const [operator, value] of Object.entries(filter)) {
            if (!RELATION_OPERATORS.has(operator) || !isObject(value)) {
                resolved[operator] = value;
                continue;
            }

            const nested = this.resolveWhereLevel(target, value, options?.relationsOptions, `${path}.`);

            if (see === "all") {
                resolved[operator] = nested;
                continue;
            }

            this.assertSoftDelete(target, path, "whereSee", see, knownReference);

            const isActive = { [target.softDeleteField]: null };
            const isRemoved = { [target.softDeleteField]: { not: null } };
            const [visible, hidden] = see === "active" ? [isActive, isRemoved] : [isRemoved, isActive];

            if (operator === "_every") {
                // Hidden records can't make it fail, and an empty one doesn't restrict anything
                resolved[operator] = isEmptyWhere(nested) ? nested : { OR: [nested, hidden] };
            } else {
                resolved[operator] = isEmptyWhere(nested) ? visible : { AND: [nested, visible] };
            }
        }

        return resolved;
    }

    /** Finds the registered entity of a relation. */
    private findTarget(entity: VSRepoRegisteredEntity | undefined, relation: string) {
        const entityReference = entity?.relations?.[relation]?.entityReference;
        const knownReference = entityReference !== undefined;

        return { target: knownReference ? this.entities.get(entityReference) : undefined, knownReference };
    }

    /** `entity` is `undefined` when no repository of it is registered. */
    private resolveLevel(
        entity: VSRepoRegisteredEntity | undefined,
        tree: LoadTree,
        relationsOptions: RelationsOptions | undefined,
        merging: boolean,
        parentPath = "",
    ): RelationsOptions | undefined {
        const resolved: RelationsOptions = { ...withoutVisibility(relationsOptions) };

        for (const [relation, children] of Object.entries(tree)) {
            if (!children) continue;

            const path = parentPath + relation;
            const { target, knownReference } = this.findTarget(entity, relation);
            const { see: callSee, whereSee: _, ...options }: RelationOptions = relationsOptions?.[relation] ?? {};
            const config = entity?.relationsConfig?.[relation];
            const see = callSee ?? (merging && !config?.applyOnMerge ? undefined : config?.see) ?? "all";

            if (options.where) {
                options.where = this.resolveWhereLevel(
                    target,
                    options.where,
                    options.relationsOptions,
                    `${path}.`,
                ) as VSRepoWhere<any>;
            }

            if (see !== "all") {
                this.assertSoftDelete(target, path, "see", see, knownReference);

                options.where = target.mergeWheresResolver.resolve(see, options.where);
            }

            if (typeof children === "object") {
                const nested = this.resolveLevel(
                    target,
                    children as LoadTree,
                    options.relationsOptions,
                    merging,
                    `${path}.`,
                );

                if (nested) options.relationsOptions = nested;
                else delete options.relationsOptions;
            } else if (options.relationsOptions) {
                options.relationsOptions = withoutVisibility(options.relationsOptions);
            }

            if (Object.keys(options).length > 0) resolved[relation] = options;
            else delete resolved[relation];
        }

        return Object.keys(resolved).length > 0 ? resolved : undefined;
    }

    private assertSoftDelete(
        target: VSRepoRegisteredEntity | undefined,
        path: string,
        option: "see" | "whereSee",
        see: SeeMode,
        knownReference: boolean,
    ): asserts target is VSRepoRegisteredEntity & { softDeleteField: string } {
        if (target?.softDeleteField) return;

        let reason: string;

        if (target) {
            reason = `${target.repositoryName} doesn't have soft delete enabled. Decorate it with @EnableSoftDelete`;
        } else if (knownReference) {
            reason =
                `no repository of the related entity is registered in this context. Instantiate it before the query, ` +
                `with the same contextName and without registerEntity: false`;
        } else {
            reason =
                `the related entity is unknown. Check that the adapter reports the entityReference of the relation in ` +
                `getEntityFields() (try updating it) and that the repository of the entity that owns the relation is registered`;
        }

        const message = `Cannot apply ${option}: "${see}" to the relation '${path}' of ${this.entity.repositoryName}: ${reason}`;

        this.logger?.logError(message);
        throw new VSRepoError(message, VSRepoErrorType.RELATIONS);
    }
}
