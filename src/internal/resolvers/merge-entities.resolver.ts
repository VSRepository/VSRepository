import { DeepPartial } from "../../types/utils/deep-partial.type.js";
import { MergeConfig } from "../../types/utils/merge-config.type.js";
import { PlainObject } from "../../types/utils/plain-object.type.js";

/** Value of a field of the stored record, ignoring what every object inherits (e.g. `constructor`). */
const getStored = (target: PlainObject, key: string) =>
    key in Object.prototype && !Object.hasOwn(target, key) ? undefined : target[key];

export class MergeEntitiesResolver {
    static resolve<Entity, U extends DeepPartial<Entity>>(
        target: Entity,
        source: U,
        mergeConfig?: MergeConfig<Entity>,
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
                    targetAny[key] = this.resolve(stored ?? {}, value, {
                        nullBehavior: mergeConfig?.nullBehavior,
                        undefinedBehavior: mergeConfig?.undefinedBehavior,
                        fields: fieldConfig.fields as any,
                    });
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

    private static mergeToManyRelation<Entity>(
        target: PlainObject[],
        source: PlainObject[],
        relationPk: string,
        mergeConfig?: MergeConfig<PlainObject>,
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
            const mergedItem = targetItem
                ? this.resolve(targetItem as Entity, item as DeepPartial<Entity>, mergeConfig as MergeConfig<Entity>)
                : item;
            targetMap.set(item[relationPk], mergedItem as PlainObject);
        }

        return [...targetMap.values(), ...targetWithoutPk, ...sourceWithoutPk];
    }
}
