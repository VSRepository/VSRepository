/**
 * Describes a relation of an entity, as reported by `VSRepoAdapter.getEntityFields()`.
 *
 * Every property is optional: an adapter that can't know something just leaves it out, and the
 * validation of dynamic methods skips the checks that depend on it (it never reports a problem
 * it can't prove).
 *
 * Embedded objects (e.g. MikroORM embeddables) are described as `"to-one"` relations.
 *
 * @publicApi
 */
export type VSRepoRelationField = {
    /**
     * Identifies the related entity: the same value the adapter of that entity returns from
     * `getEntityReference()`. When omitted, `see` can't be applied to the relation.
     */
    entityReference?: unknown;
    /**
     * Cardinality of the relation. When omitted, the checks that depend on it are skipped
     * (e.g. using `Some`/`Every`/`None` on a to-one relation).
     */
    kind?: "to-one" | "to-many";
    /**
     * Scalar fields of the related entity. A function, so adapters can resolve it lazily (it avoids
     * infinite recursion on circular relations and works with metadata that is only complete after
     * the ORM initializes). When omitted, the fields of the relation (e.g. `findByAddressWithCity`) aren't validated.
     */
    scalarFields?: () => readonly string[];
};

/**
 * Structure of an entity at runtime, as reported by `VSRepoAdapter.getEntityFields()`. It is what lets
 * `VSRepository` validate the field names of dynamic methods when it resolves them.
 *
 * @publicApi
 */
export type VSRepoEntityFields = {
    /**
     * Names of the entity's scalar fields, i.e. every field that can be filtered or ordered by directly
     * and is not a relation (enums, JSON and the like included).
     */
    scalarFields: readonly string[];
    /**
     * Relations of the entity, by field name. An omitted `relations` means "unknown" (the adapter has no
     * relation metadata), which is different from `{}` ("the entity has no relations").
     */
    relations?: Readonly<Record<string, VSRepoRelationField>>;
};
