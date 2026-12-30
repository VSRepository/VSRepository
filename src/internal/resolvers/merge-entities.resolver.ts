import { DeepPartial } from "../../types/utils/deep-partial.type.js";
import { MergeConfig } from "../../types/utils/merge-config.type.js";
import { PlainObject } from "../../types/utils/plain-object.type.js";
import { isPlainObject } from "../utils/is-plain-object.util.js";

/** Value of a field of the stored record, ignoring what every object inherits (e.g. `constructor`). */
const getStored = (target: PlainObject, key: string) =>
    key in Object.prototype && !Object.hasOwn(target, key) ? undefined : target[key];

/**
 * Copies an object of the source, along with the relations in it that the merge could change. Class instances are
 * returned as they are, since the copy of an entity managed by the ORM wouldn't be recognized by it.
 */
function copySource(value: unknown, fields: MergeConfig<any>["fields"]): any {
    if (!isPlainObject(value)) return value;

    const copy = { ...value };

    for (const [key, fieldConfig] of Object.entries<any>(fields ?? {})) {
        if (!Object.hasOwn(copy, key)) continue;

        const relation = copy[key];

        if (fieldConfig?.strategy === "to-one") {
            copy[key] = copySource(relation, fieldConfig.fields);
        } else if (fieldConfig?.strategy === "to-many" && Array.isArray(relation)) {
            copy[key] = relation.map(item => copySource(item, fieldConfig.fields));
        }
    }

    return copy;
}

/** Whether both objects have a `pk` and they differ, i.e. they aren't the same record. */
const isAnotherRecord = (stored: PlainObject, value: PlainObject, pk: string) =>
    stored[pk] != null && value[pk] != null && stored[pk] !== value[pk];

export class MergeEntitiesResolver {
    static resolve<Entity, U extends DeepPartial<Entity>>(
        target: Entity,
        source: U,
        mergeConfig?: MergeConfig<Entity>,
    ): Entity & U {
        return this.mergeInto(target, source, mergeConfig, new WeakSet());
    }

    /** @param sourceItems Items of the source that are in the result by reference, so they can't be changed. */
    private static mergeInto<Entity, U extends DeepPartial<Entity>>(
        target: Entity,
        source: U,
        mergeConfig: MergeConfig<Entity> | undefined,
        sourceItems: WeakSet<object>,
    ): Entity & U {
        const targetAny = target as PlainObject;
        const sourceAny = source as PlainObject;

        for (const [key, value] of Object.entries(sourceAny)) {
            if (value === undefined && mergeConfig?.undefinedBehavior !== "keep") {
                continue;
            }
            if (value === null && mergeConfig?.nullBehavior === "ignore") {
                continue;
            }
            if (value == null) {
                targetAny[key] = value;
                continue;
            }

            const fields = mergeConfig?.fields;
            const fieldConfig = fields && Object.hasOwn(fields, key) ? fields[key as keyof Entity] : undefined;

            if (fieldConfig) {
                const stored = getStored(targetAny, key);

                if (fieldConfig.strategy === "to-one") {
                    const { pk } = fieldConfig;
                    const replace = stored == null || (pk !== undefined && isAnotherRecord(stored, value, pk));

                    if (replace && !isPlainObject(value)) {
                        // Nothing to merge it with, and it would lose its class
                        targetAny[key] = value;
                        continue;
                    }

                    targetAny[key] = this.mergeInto(
                        replace ? {} : stored,
                        value,
                        {
                            nullBehavior: mergeConfig?.nullBehavior,
                            undefinedBehavior: mergeConfig?.undefinedBehavior,
                            fields: fieldConfig.fields as any,
                        },
                        sourceItems,
                    );
                } else if (fieldConfig.strategy === "to-many") {
                    targetAny[key] = this.mergeToManyRelation(
                        Array.isArray(stored) ? stored : [],
                        value,
                        fieldConfig.pk,
                        {
                            nullBehavior: mergeConfig?.nullBehavior,
                            undefinedBehavior: mergeConfig?.undefinedBehavior,
                            fields: fieldConfig.fields as any,
                        },
                        sourceItems,
                    );
                } else if (fieldConfig.strategy === "concat") {
                    const sourceList: unknown[] = value;
                    const targetList: unknown[] = Array.isArray(stored) ? stored : [];

                    const concated =
                        fieldConfig.whosFirst === "source"
                            ? sourceList.concat(targetList)
                            : targetList.concat(sourceList);

                    targetAny[key] = fieldConfig.deduplicate ? [...new Set(concated)] : concated;
                } else if (fieldConfig.strategy === "custom") {
                    targetAny[key] = fieldConfig.customFn(stored, value);
                }

                continue;
            }

            targetAny[key] = value;
        }

        return targetAny as Entity & U;
    }

    private static mergeToManyRelation(
        target: PlainObject[],
        source: PlainObject[],
        relationPk: string,
        mergeConfig: MergeConfig<PlainObject>,
        sourceItems: WeakSet<object>,
    ): PlainObject[] {
        const targetMap = new Map<any, PlainObject>();
        const targetWithoutPk: PlainObject[] = [];

        for (const item of target) {
            if (item[relationPk] != null) {
                targetMap.set(item[relationPk], item);
            } else {
                targetWithoutPk.push(item);
            }
        }

        const sourceWithoutPk: PlainObject[] = [];

        for (const item of source) {
            if (item[relationPk] == null) {
                sourceWithoutPk.push(item);
                continue;
            }

            const targetItem = targetMap.get(item[relationPk]);

            if (!targetItem) {
                sourceItems.add(item);
                targetMap.set(item[relationPk], item);
                continue;
            }

            const mergeable = sourceItems.has(targetItem) ? copySource(targetItem, mergeConfig.fields) : targetItem;

            targetMap.set(item[relationPk], this.mergeInto(mergeable, item, mergeConfig, sourceItems));
        }

        return [...targetMap.values(), ...targetWithoutPk, ...sourceWithoutPk];
    }
}
