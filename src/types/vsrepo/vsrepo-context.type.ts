import { MergeWheresResolver } from "../../internal/resolvers/merge-wheres.resolver.js";
import { VSRepoRelationField } from "../adapter/vsrepo-entity-fields.type.js";
import { VSRepoGlobalConfig } from "./vsrepo-global-config.type.js";
import { VSRepoRelationConfig } from "./vsrepo-relations-config.type.js";

/** What a repository tells the others of its context about its entity. */
export type VSRepoRegisteredEntity = {
    repositoryName: string;
    softDeleteField?: string;
    mergeWheresResolver: MergeWheresResolver<any>;
    relations?: Readonly<Record<string, VSRepoRelationField>>;
    relationsConfig?: Readonly<Record<string, VSRepoRelationConfig | undefined>>;
};

/** Registered entities, by the `getEntityReference()` of their adapter. */
export type VSRepoEntitiesRegistry = Map<unknown, VSRepoRegisteredEntity>;

export type VSRepoContext = {
    globalConfig: Readonly<VSRepoGlobalConfig>;
    entities: VSRepoEntitiesRegistry;
};
