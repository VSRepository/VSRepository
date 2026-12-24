import { VSRepoError } from "../../errors/VSRepoError.js";
import { AdapterMethodOptions } from "../../types/adapter/adapter-method-options.type.js";
import { SeeMode } from "../../types/utils/see-mode.type.js";
import { VSRepoEntitiesRegistry, VSRepoRegisteredEntity } from "../../types/vsrepo/vsrepo-context.type.js";
import { VSRepoRelationsOptions } from "../../types/vsrepo/vsrepo-relations-options.type.js";
import { VSRepoWhere } from "../../types/vsrepo/vsrepo-where.type.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import { VSLogger } from "../utils/vs-logger.util.js";

type LoadTree = Record<string, unknown>;

type RelationOptions = {
    see?: SeeMode;
    where?: VSRepoWhere<any>;
    relationsOptions?: RelationsOptions;
};

type RelationsOptions = Record<string, RelationOptions | undefined>;

/**
 * Turns the soft-delete visibility (`see`) of the loaded relations into the `where` of their
 * `relationsOptions`, so adapters don't have to know about soft delete.
 */
export class RelationsOptionsResolver<T> {
    constructor(
        private readonly entity: VSRepoRegisteredEntity,
        private readonly entities: VSRepoEntitiesRegistry,
        private readonly logger: VSLogger,
    ) {}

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

        if (!tree) return options.relationsOptions;

        return this.resolveLevel(this.entity, tree, relationsOptions, merging);
    }

    /** `entity` is `undefined` when no repository of it is registered. */
    private resolveLevel(
        entity: VSRepoRegisteredEntity | undefined,
        tree: LoadTree,
        relationsOptions: RelationsOptions | undefined,
        merging: boolean,
        parentPath = "",
    ): RelationsOptions | undefined {
        const resolved: RelationsOptions = { ...relationsOptions };

        for (const [relation, children] of Object.entries(tree)) {
            if (!children) continue;

            const path = parentPath + relation;
            const entityReference = entity?.relations?.[relation]?.entityReference;
            const target = entityReference === undefined ? undefined : this.entities.get(entityReference);
            const { see: callSee, ...options }: RelationOptions = relationsOptions?.[relation] ?? {};
            const config = entity?.relationsConfig?.[relation];
            const see = callSee ?? (merging && !config?.applyOnMerge ? undefined : config?.see) ?? "all";

            if (see !== "all") {
                this.assertSoftDelete(target, path, see, entityReference !== undefined);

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
            }

            if (Object.keys(options).length > 0) resolved[relation] = options;
            else delete resolved[relation];
        }

        return Object.keys(resolved).length > 0 ? resolved : undefined;
    }

    private assertSoftDelete(
        target: VSRepoRegisteredEntity | undefined,
        path: string,
        see: SeeMode,
        knownReference: boolean,
    ): asserts target is VSRepoRegisteredEntity {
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

        const message = `Cannot apply see: "${see}" to the relation '${path}' of ${this.entity.repositoryName}: ${reason}`;

        this.logger.logError(message);
        throw new VSRepoError(message, VSRepoErrorType.RELATIONS);
    }
}
