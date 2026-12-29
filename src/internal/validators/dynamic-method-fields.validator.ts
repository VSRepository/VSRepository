import { VSRepoEntityFields } from "../../types/adapter/vsrepo-entity-fields.type.js";
import { DynamicMethodFieldRef } from "../../types/dynamic-methods/dynamic-method-field-ref.type.js";
import { didYouMean } from "../utils/did-you-mean.util.js";

const MAX_LISTED_FIELDS = 20;

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

const quoteList = (names: readonly string[]) => names.map(name => `'${name}'`).join(", ");

/**
 * Checks the fields referenced by the name of a dynamic method against the entity's structure and
 * returns one message per problem found (an empty array when everything is valid).
 *
 * It only reports what the metadata proves wrong: a check that depends on something the adapter
 * didn't provide (`relations`, `kind`, `scalarFields` of a relation) is skipped.
 */
export function validateDynamicMethodFields(
    methodName: string,
    refs: readonly DynamicMethodFieldRef[],
    entityFields: VSRepoEntityFields,
): string[] {
    const scalars = new Set(entityFields.scalarFields);
    const relations = entityFields.relations;
    const relationNames = relations ? Object.keys(relations) : [];
    const problems: string[] = [];

    // `relations` also inherits names such as `constructor`
    const relationOf = (name: string) => (relations && Object.hasOwn(relations, name) ? relations[name] : undefined);

    const available = (names: readonly string[]) => {
        if (!names.length) return " It has no fields to choose from.";

        const listed = names.slice(0, MAX_LISTED_FIELDS);

        return ` Available: ${quoteList(listed)}${names.length > listed.length ? ", ..." : ""}.`;
    };

    const suggestion = (name: string, candidates: readonly string[]) => {
        const closest = didYouMean(name, candidates);

        return closest !== undefined ? ` Did you mean '${closest}'?` : available(candidates);
    };

    const operatorHint = (ref: DynamicMethodFieldRef, alternative: string | undefined, known: readonly string[]) => {
        if (!ref.operator || alternative === undefined || !known.includes(alternative)) return undefined;

        return (
            ` '${ref.operator.text}' was read as a modifier, but the field '${alternative}' exists: ` +
            `if you meant it, make the modifier explicit by adding 'Equal(s)' (e.g. '${capitalize(alternative)}Equals').`
        );
    };

    for (const ref of refs) {
        if (ref.source === "orderBy") {
            if (!scalars.has(ref.name)) {
                const isRelation = relationOf(ref.name) !== undefined;

                problems.push(
                    isRelation
                        ? `'${methodName}': cannot order by '${ref.name}' because it is a relation, only scalar fields can be ordered by.`
                        : `'${methodName}': the ordering field '${ref.name}' was not found.${suggestion(ref.name, [...scalars])}`,
                );
            }

            continue;
        }

        const isScalar = scalars.has(ref.name);
        const relation = relationOf(ref.name);

        if (ref.relationOp === undefined) {
            if (isScalar || relation !== undefined) continue;

            // Without relation metadata, a name that isn't a scalar might still be a relation.
            if (relations === undefined) continue;

            const known = [...scalars, ...relationNames];

            problems.push(
                `'${methodName}': the field '${ref.name}' was not found.` +
                    (operatorHint(ref, ref.operator?.name, known) ?? suggestion(ref.name, known)),
            );

            continue;
        }

        const op = capitalize(ref.relationOp);

        if (isScalar) {
            problems.push(`'${methodName}': '${op}' only applies to relations, but '${ref.name}' is a scalar field.`);

            continue;
        }

        if (relations === undefined) continue;

        if (relation === undefined) {
            problems.push(
                `'${methodName}': the relation '${ref.name}' was not found.` +
                    (operatorHint(ref, ref.operator?.name, relationNames) ?? suggestion(ref.name, relationNames)),
            );

            continue;
        }

        if (relation.kind !== undefined) {
            const toMany = ref.relationOp === "some" || ref.relationOp === "every" || ref.relationOp === "none";

            if (toMany && relation.kind !== "to-many") {
                problems.push(
                    `'${methodName}': '${op}' only applies to to-many relations, but '${ref.name}' is a to-one relation (use 'With' or 'Without').`,
                );

                continue;
            }

            if (!toMany && relation.kind !== "to-one") {
                problems.push(
                    `'${methodName}': '${op}' only applies to to-one relations, but '${ref.name}' is a to-many relation (use 'Some', 'Every' or 'None').`,
                );

                continue;
            }
        }

        if (ref.nestedField !== undefined && relation.scalarFields) {
            const nestedScalars = relation.scalarFields();

            if (!nestedScalars.includes(ref.nestedField)) {
                problems.push(
                    `'${methodName}': the field '${ref.nestedField}' was not found in the relation '${ref.name}'.` +
                        (operatorHint(ref, ref.operator?.nestedField, nestedScalars) ??
                            suggestion(ref.nestedField, nestedScalars)),
                );
            }
        }
    }

    return problems;
}
