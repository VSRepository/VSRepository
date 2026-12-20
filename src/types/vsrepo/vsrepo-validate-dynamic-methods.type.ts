/**
 * How the field names of dynamic methods are validated against the entity when they are resolved.
 *
 * - `true`: every problem found is collected and thrown at once, as a `VSRepoError`;
 * - `"warn"`: the problems are only logged (`WARN`) and the methods are resolved anyway;
 * - `false`: no validation.
 *
 * @publicApi
 */
export type VSRepoValidateDynamicMethods = boolean | "warn";
