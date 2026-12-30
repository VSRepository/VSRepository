import { VSRepoError } from "../../errors/VSRepoError.js";
import { DynamicMethodOptions } from "../../types/decorators/dynamic-method-options.type.js";
import { DynamicMethodCustomization } from "../../types/dynamic-methods/dynamic-method-customization.type.js";
import { DynamicMethodInfo } from "../../types/dynamic-methods/dynamic-method-info.type.js";
import { DynamicMethodWhereOps } from "../../types/dynamic-methods/dynamic-method-where-ops.type.js";
import { Ordering } from "../../types/utils/ordering.type.js";
import { VSRepoArgs } from "../../types/vsrepo/vsrepo-args.type.js";
import { VSRepoMethod } from "../../types/vsrepo/vsrepo-method.type.js";
import { MethodOptions } from "../../types/utils/method-options.type.js";
import { VSRepoPrettyWhere } from "../../types/vsrepo/vsrepo-pretty-where.type.js";
import { VSRepoQuery } from "../../types/vsrepo/vsrepo-query.type.js";
import { VSRepoResolveArgsData } from "../../types/vsrepo/vsrepo-resolve-args-data.type.js";
import { VSRepoUglyWhere } from "../../types/vsrepo/vsrepo-ugly-where.type.js";
import {
    DynamicMethodFieldRef,
    DynamicMethodRelationOp,
} from "../../types/dynamic-methods/dynamic-method-field-ref.type.js";
import { VSRepoValidateDynamicMethods } from "../../types/vsrepo/vsrepo-validate-dynamic-methods.type.js";
import { validateDynamicMethodFields } from "../validators/dynamic-method-fields.validator.js";
import { VSRepoAdapter } from "../../VSRepoAdapter.js";
import { VSRepository } from "../../VSRepository.js";
import { DYNAMIC_METHODS_KEY } from "../constants/dynamic-methods-key.constant.js";
import { QUERY_METHODS_KEY } from "../constants/query-methods-key.constant.js";
import { VSLogLevel } from "../enums/vs-log-level.enum.js";
import { uncapitalize } from "../utils/uncapitalize.util.js";
import { VSLogger } from "../utils/vs-logger.util.js";
import { MergeWheresResolver } from "./merge-wheres.resolver.js";
import { RelationsOptionsResolver } from "./relations-options.resolver.js";
import { VSRepoEntityFields } from "../../types/adapter/vsrepo-entity-fields.type.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import { DEBUG_ARG_SYMBOL } from "../constants/debug-arg-symbol.constant.js";
import { DbArg } from "../utils/db-arg.util.js";
import { addCondition } from "../utils/add-condition.util.js";
import { VSPlaceholdersParser } from "../utils/vs-placeholder-parser.util.js";

type FieldOperator = {
    regex: RegExp;
    pushProperty: string;
    autoInjectVal?: boolean | null;
    nullMode?: "is" | "not";
};

export class DynamicMethodsResolver<T, K> {
    constructor(
        private readonly logger: VSLogger,
        private readonly adapter: VSRepoAdapter<T>,
        private readonly mergeWheresResolver: MergeWheresResolver<T>,
        private readonly relationsOptionsResolver: RelationsOptionsResolver<T>,
        private readonly defaultOrdering?: Ordering<T>,
        private readonly vsPlaceholders: boolean = true,
        private readonly validateDynamicMethods: VSRepoValidateDynamicMethods = false,
    ) {}

    private static keywordTemplate = (keyword: string, allowAtTheEnd = false, requirePrefix = false) =>
        new RegExp(
            `${requirePrefix ? "(?<!^)" : ""}${keyword}(?=[\\p{Lu}]|[^\\p{ASCII}]${allowAtTheEnd ? "|$" : ""})`,
            "u",
        );

    private static relationModifiers = {
        Without: this.keywordTemplate("Without", true, true),
        With: this.keywordTemplate("With", true, true),
        Some: this.keywordTemplate("Some", true, true),
        Every: this.keywordTemplate("Every", true, true),
        None: this.keywordTemplate("None", true, true),
    };

    private static ignoreCaseRegex = /(?:IgnoreCase|IgnoringCase)$/;

    // Only matches at the end of the name, so a keyword that is part of the field name isn't mistaken for an operator:
    // `LikeCountGreaterThan` is `likeCount` + `GreaterThan`, and `InStock` is just `inStock`
    private static fieldOperator = (
        keywords: string,
        pushProperty: string,
        fixedValue?: Pick<FieldOperator, "autoInjectVal" | "nullMode">,
    ): FieldOperator => ({ regex: new RegExp(`(?:Is)?(?:${keywords})$`), pushProperty, ...fixedValue });

    /** An operator that ends with another one (`NotIn` and `In`, `LessThanEqual` and `Equal`) comes before it. */
    private static fieldOperators = [
        // Already carry their value, so they don't take an argument
        this.fieldOperator("NotNull", "not", { autoInjectVal: null, nullMode: "not" }),
        this.fieldOperator("Null", "$$$", { autoInjectVal: null, nullMode: "is" }),
        this.fieldOperator("True", "$$$", { autoInjectVal: true }),
        this.fieldOperator("False", "$$$", { autoInjectVal: false }),

        this.fieldOperator("NotBetween", "not.between"),
        this.fieldOperator("Between", "between"),
        this.fieldOperator("NotStartsWith|NotStartingWith", "not.startsWith"),
        this.fieldOperator("StartsWith|StartingWith", "startsWith"),
        this.fieldOperator("NotEndsWith|NotEndingWith", "not.endsWith"),
        this.fieldOperator("EndsWith|EndingWith", "endsWith"),
        this.fieldOperator("NotContains|NotContaining", "not.contains"),
        this.fieldOperator("Contains|Containing", "contains"),
        this.fieldOperator("NotLike", "not.like"),
        this.fieldOperator("Like", "like"),
        this.fieldOperator("LessThanEqual|Lte", "lte"),
        this.fieldOperator("LessThan|Lt", "lt"),
        this.fieldOperator("GreaterThanEqual|Gte", "gte"),
        this.fieldOperator("GreaterThan|Gt", "gt"),
        this.fieldOperator("NotEquals|NotEqual", "not"),
        this.fieldOperator("Equals|Equal", "$$$"),
        this.fieldOperator("After", "gt"),
        this.fieldOperator("Before", "lt"),
        this.fieldOperator("NotIn", "notIn"),
        this.fieldOperator("In", "in"),
        this.fieldOperator("Not", "not"),
        this.fieldOperator("Is", "$$$"),
    ];

    private static operators = {
        And: this.keywordTemplate("And"),
        Or: this.keywordTemplate("Or"),
        AND: this.keywordTemplate("AND"),
    };

    private static customizationModifiers = {
        OrderBy: this.keywordTemplate("OrderBy"),
        PaginatedAndOrdered: /PaginatedAndOrdered$/,
        OrderedAndPaginated: /OrderedAndPaginated$/,
        Paginated: /Paginated$/,
        Ordered: /Ordered$/,
    };

    private logAndThrowError(errorMessage: string): never {
        this.logger.logError(errorMessage);

        throw new VSRepoError(errorMessage, VSRepoErrorType.RESOLVER);
    }

    private getValue<R>(args: any[], positionIndex: number, requiredArg?: string): R {
        const value = args.at(positionIndex);

        if (requiredArg && value == null) {
            throw new VSRepoError(`The '${requiredArg}' argument must be provided`, VSRepoErrorType.DYNAMIC);
        }

        if (value === DEBUG_ARG_SYMBOL) {
            return `<args>[${positionIndex < 0 ? args.length + positionIndex : positionIndex}]` as R;
        }

        return value;
    }

    private static readonly supportedMethods: {
        regex: RegExp;
        getOverrides: (dm: string) => Partial<DynamicMethodInfo>;
    }[] = (() => {
        const $whereMethodBoilerPlate = ({
            otherParams,
            argsCount,
        }: {
            otherParams?: string[];
            argsCount?: number;
        } = {}): Partial<DynamicMethodInfo> => ({
            ignoreWhere: true,
            onlyBaseWheres: true,
            whereIndex: 0,
            otherParams: otherParams ?? ["where"],
            argsCount: argsCount ?? 1,
        });

        // The infix can't contain a separator, so the one used is always the first one in the name
        const notSeparator = "(?!(?:By|Where)(?!\\p{Ll}))";

        const methodWithInfixRegex = (prefix: string, suffix: "By" | "Where") =>
            new RegExp(`^${prefix}(?:${notSeparator}\\p{Lu}(?:${notSeparator}.)*)?${suffix}(?!\\p{Ll})`, "u");

        const getVariants = (
            methodName: string,
            baseInfo: Partial<DynamicMethodInfo>,
            boilerplateOpt?: {
                otherParams?: string[];
                argsCount?: number;
            },
        ) => [
            {
                regex: methodWithInfixRegex(methodName, "By"),
                getOverrides(dm: string) {
                    return {
                        keyToMapReplaced: dm.replace(this.regex, ""),
                        ...baseInfo,
                    };
                },
            },
            {
                regex: methodWithInfixRegex(methodName, "Where"),
                getOverrides(dm: string) {
                    return {
                        keyToMapReplaced: dm.replace(this.regex, ""),
                        ...baseInfo,
                        ...$whereMethodBoilerPlate(boilerplateOpt),
                    };
                },
            },
        ];

        return [
            getVariants("findOneOrThrow", { ignoreOrderByAndPagination: false, method: "findOneOrThrow" }),
            getVariants("findOne", { ignoreOrderByAndPagination: false, method: "findOne" }),
            getVariants("findAndCount", { ignoreOrderByAndPagination: false, findAndCountMode: true }),
            getVariants("find", { ignoreOrderByAndPagination: false, method: "findMany" }),
            getVariants("count", { ignoreSelect: true, method: "count" }),
            getVariants("exists", { ignoreSelect: true, existsMode: true, method: "exists" }),
            getVariants(
                "updateManyReturning",
                {
                    method: "updateManyReturning",
                    dataIndex: -2,
                    otherParams: ["data"],
                    argsCount: 1,
                },
                { otherParams: ["where", "data"], argsCount: 2 },
            ),
            getVariants(
                "updateMany",
                {
                    ignoreSelect: true,
                    method: "updateMany",
                    dataIndex: -2,
                    otherParams: ["data"],
                    argsCount: 1,
                },
                { otherParams: ["where", "data"], argsCount: 2 },
            ),
            getVariants(
                "update",
                {
                    method: "update",
                    dataIndex: -2,
                    otherParams: ["data"],
                    argsCount: 1,
                },
                { otherParams: ["where", "data"], argsCount: 2 },
            ),
            getVariants(
                "upsert",
                {
                    method: "upsert",
                    createIndex: -3,
                    updateIndex: -2,
                    otherParams: ["create", "update"],
                    argsCount: 2,
                },
                { otherParams: ["where", "create", "update"], argsCount: 3 },
            ),
            getVariants("deleteManyReturning", { method: "deleteManyReturning" }),
            getVariants("deleteMany", { ignoreSelect: true, method: "deleteMany" }),
            getVariants("delete", { method: "delete" }),
        ].flat();
    })();

    private resolveDynamicMethodInfo(dynamicMethod: string): DynamicMethodInfo {
        const override = DynamicMethodsResolver.supportedMethods.find(m => m.regex.test(dynamicMethod));

        if (!override) {
            this.logAndThrowError(`Unknown dynamic method: ${dynamicMethod}`);
        }

        return {
            onlyBaseWheres: false,
            ignoreWhere: false,
            ignoreOrderByAndPagination: true,
            ignoreSelect: false,
            keyToMapReplaced: "",
            argsCount: 0,
            method: "unknown",
            existsMode: false,
            whereParams: [],
            otherParams: [],
            originalDynamicMethodName: dynamicMethod,
            ...override.getOverrides(dynamicMethod),
        };
    }

    private resolveDynamicMethodCustomization(
        dynamicMethodInfo: DynamicMethodInfo,
        methodData: DynamicMethodOptions<T>,
    ) {
        const dynamicMethodCustomization: DynamicMethodCustomization = {};

        if (!dynamicMethodInfo.ignoreOrderByAndPagination) {
            if (
                DynamicMethodsResolver.customizationModifiers.PaginatedAndOrdered.test(
                    dynamicMethodInfo.keyToMapReplaced,
                )
            ) {
                dynamicMethodCustomization.orderPosition = -2;
                dynamicMethodCustomization.paginationPosition = -3;

                dynamicMethodInfo.otherParams.push("pagination");
                dynamicMethodInfo.otherParams.push("order");

                dynamicMethodInfo.keyToMapReplaced = dynamicMethodInfo.keyToMapReplaced.replace(
                    DynamicMethodsResolver.customizationModifiers.PaginatedAndOrdered,
                    "",
                );

                dynamicMethodInfo.argsCount += 2;
            } else if (
                DynamicMethodsResolver.customizationModifiers.OrderedAndPaginated.test(
                    dynamicMethodInfo.keyToMapReplaced,
                )
            ) {
                dynamicMethodCustomization.orderPosition = -3;
                dynamicMethodCustomization.paginationPosition = -2;

                dynamicMethodInfo.otherParams.push("order");
                dynamicMethodInfo.otherParams.push("pagination");

                dynamicMethodInfo.keyToMapReplaced = dynamicMethodInfo.keyToMapReplaced.replace(
                    DynamicMethodsResolver.customizationModifiers.OrderedAndPaginated,
                    "",
                );

                dynamicMethodInfo.argsCount += 2;
            } else if (
                DynamicMethodsResolver.customizationModifiers.Paginated.test(dynamicMethodInfo.keyToMapReplaced)
            ) {
                dynamicMethodCustomization.paginationPosition = -2;

                dynamicMethodInfo.otherParams.push("pagination");

                dynamicMethodInfo.keyToMapReplaced = dynamicMethodInfo.keyToMapReplaced.replace(
                    DynamicMethodsResolver.customizationModifiers.Paginated,
                    "",
                );

                dynamicMethodInfo.argsCount++;
            } else if (DynamicMethodsResolver.customizationModifiers.Ordered.test(dynamicMethodInfo.keyToMapReplaced)) {
                dynamicMethodCustomization.orderPosition = -2;

                dynamicMethodInfo.otherParams.push("order");

                dynamicMethodInfo.keyToMapReplaced = dynamicMethodInfo.keyToMapReplaced.replace(
                    DynamicMethodsResolver.customizationModifiers.Ordered,
                    "",
                );

                dynamicMethodInfo.argsCount++;
            }

            const keySplitedOrderBy = dynamicMethodInfo.keyToMapReplaced.split(
                DynamicMethodsResolver.customizationModifiers.OrderBy,
            );

            if (keySplitedOrderBy[1]) {
                const orderByFields = keySplitedOrderBy[1]
                    .split(DynamicMethodsResolver.operators.And)
                    .map(uncapitalize);

                dynamicMethodCustomization.orderByRefs = [];

                dynamicMethodCustomization.injectOrdering = orderByFields.map(field => {
                    let direction = "ASC";

                    if (field.endsWith("Asc")) {
                        field = field.replace(/Asc$/, "");
                    } else if (field.endsWith("Desc")) {
                        field = field.replace(/Desc$/, "");
                        direction = "DESC";
                    }

                    dynamicMethodCustomization.orderByRefs!.push({ source: "orderBy", name: field });

                    return { [field]: direction };
                });
            }

            dynamicMethodInfo.keyToMapReplaced = keySplitedOrderBy[0]!;

            dynamicMethodCustomization.injectOrdering ??= methodData.injectOrdering;
        } else if (
            DynamicMethodsResolver.customizationModifiers.Paginated.test(dynamicMethodInfo.keyToMapReplaced) ||
            DynamicMethodsResolver.customizationModifiers.Ordered.test(dynamicMethodInfo.keyToMapReplaced) ||
            DynamicMethodsResolver.customizationModifiers.OrderBy.test(dynamicMethodInfo.keyToMapReplaced)
        ) {
            this.logAndThrowError(
                `This dynamic method prefix doesn't support the ordering or pagination modifiers: ${dynamicMethodInfo.originalDynamicMethodName}`,
            );
        }

        return dynamicMethodCustomization;
    }

    private buildWhereFieldRef(
        uglyWhere: VSRepoUglyWhere,
        afterOperator: string,
        relMatch: RegExpExecArray | null,
        relationOp: DynamicMethodRelationOp | undefined,
        operatorMatch: { text: string; index: number } | undefined,
    ): DynamicMethodFieldRef {
        const fieldRef: DynamicMethodFieldRef = { source: "where", name: uglyWhere.name };

        if (relationOp) fieldRef.relationOp = relationOp;
        if (uglyWhere.nestedField) fieldRef.nestedField = uncapitalize(uglyWhere.nestedField);

        if (operatorMatch) {
            const insert = (value: string, index: number) =>
                value.slice(0, index) + operatorMatch.text + value.slice(index);

            const relIndex = relMatch?.index ?? afterOperator.length;
            const nameRaw = afterOperator.slice(0, relIndex);
            const operator: NonNullable<DynamicMethodFieldRef["operator"]> = { text: operatorMatch.text };

            if (operatorMatch.index <= relIndex) {
                operator.name = uncapitalize(insert(nameRaw, operatorMatch.index));
            } else if (relMatch) {
                const nestedStart = relIndex + relMatch[0].length;

                operator.nestedField = uncapitalize(
                    insert(afterOperator.slice(nestedStart), operatorMatch.index - nestedStart),
                );
            }

            fieldRef.operator = operator;
        }

        return fieldRef;
    }

    private resolveUglyWhere(keySplitedAnd: string) {
        const uglyWhere: VSRepoUglyWhere = { name: "", pushProperty: "$$$" };
        let operatorMatch: { text: string; index: number } | undefined;

        const { fieldOperators, ignoreCaseRegex } = DynamicMethodsResolver;

        // `IgnoreCase` can come after or before the operator (`NameContainsIgnoreCase` or `NameIgnoreCaseContains`)
        const stripIgnoreCase = () => {
            if (!ignoreCaseRegex.test(keySplitedAnd)) return;

            uglyWhere.properties = { ignoreCase: true };
            keySplitedAnd = keySplitedAnd.replace(ignoreCaseRegex, "");
        };

        stripIgnoreCase();

        const operator = fieldOperators.find(({ regex }) => regex.test(keySplitedAnd));
        const nullMode = operator?.nullMode;

        if (operator) {
            const { 0: text, index } = operator.regex.exec(keySplitedAnd)!;

            uglyWhere.pushProperty = operator.pushProperty;
            uglyWhere.autoInjectVal = operator.autoInjectVal;
            keySplitedAnd = keySplitedAnd.slice(0, index);

            // Remembers what the operator was and where it was, so a validation error can hint that
            // the keyword may have been part of a field name (`checkIn`)
            operatorMatch = { text, index };

            if (operator.autoInjectVal === undefined) stripIgnoreCase();
        }

        const afterOperator = keySplitedAnd;
        let relationOp: DynamicMethodRelationOp | undefined;
        let relMatch: RegExpExecArray | null;

        if ((relMatch = DynamicMethodsResolver.relationModifiers.Without.exec(keySplitedAnd))) {
            const specificField = keySplitedAnd.slice(relMatch.index + relMatch[0].length);
            if (!specificField) {
                if (nullMode) {
                    uglyWhere.pushProperty = nullMode === "not" ? "_with" : "_without";
                } else {
                    uglyWhere.pushProperty = "_without";
                    uglyWhere.autoInjectVal = {};
                }
            } else {
                uglyWhere.nestedField = specificField;
                uglyWhere.pushProperty = `_without.${uncapitalize(specificField)}${uglyWhere.pushProperty === "$$$" ? (uglyWhere.properties ? ".equals" : "") : `.${uglyWhere.pushProperty}`}`;
            }

            relationOp = "without";
            keySplitedAnd = keySplitedAnd.slice(0, relMatch.index);
        } else if ((relMatch = DynamicMethodsResolver.relationModifiers.With.exec(keySplitedAnd))) {
            const specificField = keySplitedAnd.slice(relMatch.index + relMatch[0].length);
            if (!specificField) {
                if (nullMode) {
                    uglyWhere.pushProperty = nullMode === "not" ? "_without" : "_with";
                } else {
                    uglyWhere.pushProperty = "_with";
                    uglyWhere.autoInjectVal = {};
                }
            } else {
                uglyWhere.nestedField = specificField;
                uglyWhere.pushProperty = `_with.${uncapitalize(specificField)}${uglyWhere.pushProperty === "$$$" ? (uglyWhere.properties ? ".equals" : "") : `.${uglyWhere.pushProperty}`}`;
            }

            relationOp = "with";
            keySplitedAnd = keySplitedAnd.slice(0, relMatch.index);
        } else if ((relMatch = DynamicMethodsResolver.relationModifiers.Some.exec(keySplitedAnd))) {
            const specificField = keySplitedAnd.slice(relMatch.index + relMatch[0].length);
            if (!specificField) {
                uglyWhere.pushProperty = "_some";
                uglyWhere.autoInjectVal = {};
            } else {
                uglyWhere.nestedField = specificField;
                uglyWhere.pushProperty = `_some.${uncapitalize(specificField)}${uglyWhere.pushProperty === "$$$" ? (uglyWhere.properties ? ".equals" : "") : `.${uglyWhere.pushProperty}`}`;
            }

            relationOp = "some";
            keySplitedAnd = keySplitedAnd.slice(0, relMatch.index);
        } else if ((relMatch = DynamicMethodsResolver.relationModifiers.Every.exec(keySplitedAnd))) {
            const specificField = keySplitedAnd.slice(relMatch.index + relMatch[0].length);
            if (!specificField) {
                uglyWhere.pushProperty = "_every";
                uglyWhere.autoInjectVal = {};
            } else {
                uglyWhere.nestedField = specificField;
                uglyWhere.pushProperty = `_every.${uncapitalize(specificField)}${uglyWhere.pushProperty === "$$$" ? (uglyWhere.properties ? ".equals" : "") : `.${uglyWhere.pushProperty}`}`;
            }

            relationOp = "every";
            keySplitedAnd = keySplitedAnd.slice(0, relMatch.index);
        } else if ((relMatch = DynamicMethodsResolver.relationModifiers.None.exec(keySplitedAnd))) {
            const specificField = keySplitedAnd.slice(relMatch.index + relMatch[0].length);
            if (!specificField) {
                uglyWhere.pushProperty = "_none";
                uglyWhere.autoInjectVal = {};
            } else {
                uglyWhere.nestedField = specificField;
                uglyWhere.pushProperty = `_none.${uncapitalize(specificField)}${uglyWhere.pushProperty === "$$$" ? (uglyWhere.properties ? ".equals" : "") : `.${uglyWhere.pushProperty}`}`;
            }

            relationOp = "none";
            keySplitedAnd = keySplitedAnd.slice(0, relMatch.index);
        }

        keySplitedAnd = uncapitalize(keySplitedAnd);

        uglyWhere.name = keySplitedAnd;
        uglyWhere.fieldRef = this.buildWhereFieldRef(
            uglyWhere,
            afterOperator,
            relationOp ? relMatch : null,
            relationOp,
            operatorMatch,
        );

        return uglyWhere;
    }

    private resolvePrettyWheres(dynamicMethodInfo: DynamicMethodInfo): DynamicMethodWhereOps {
        const dynamicMethodWhereOps: DynamicMethodWhereOps = {
            uglyWheres: [],
            prettyWheres: [],
        };

        let ANDMode = false;
        let keysSplitedAND = dynamicMethodInfo.keyToMapReplaced.split(DynamicMethodsResolver.operators.AND);
        if (keysSplitedAND.length > 1) {
            ANDMode = true;
        }

        keysSplitedAND.forEach((keySplitedAND, idx) => {
            let orMode = false;
            let keysSplitedOr: string[];

            if (idx === 0) {
                keysSplitedOr = keySplitedAND.split(DynamicMethodsResolver.operators.Or);
            } else {
                if (DynamicMethodsResolver.operators.Or.test(keySplitedAND)) {
                    this.logAndThrowError(
                        `The logical operator "Or" cannot appear after an "AND" (all caps): ${dynamicMethodInfo.originalDynamicMethodName}`,
                    );
                }
                keysSplitedOr = [keySplitedAND];
            }

            if (keysSplitedOr.length > 1) {
                orMode = true;
            }

            for (let i = 0; i < keysSplitedOr.length; i++) {
                if (keysSplitedOr[i] === "") continue;

                const keysSplitedAnd = keysSplitedOr[i]!.split(DynamicMethodsResolver.operators.And);

                for (const keySplitedAnd of keysSplitedAnd) {
                    if (keySplitedAnd === "") continue;

                    const uglyWhere = this.resolveUglyWhere(keySplitedAnd);

                    if (!orMode) {
                        if (idx === 1 && ANDMode) {
                            uglyWhere.name = `AND.${i}idx.${uglyWhere.name}`;
                        }
                        dynamicMethodWhereOps.uglyWheres.push(uglyWhere);
                    } else {
                        uglyWhere.name = `OR.${i}idx.${uglyWhere.name}`;
                        dynamicMethodWhereOps.uglyWheres.push(uglyWhere);
                    }

                    if (uglyWhere.autoInjectVal === undefined) dynamicMethodInfo.argsCount++;
                }
            }
        });

        const prettyWheres: VSRepoPrettyWhere[] = dynamicMethodWhereOps.uglyWheres.map(arg => {
            let context: (string | number)[] = [];
            let otherProps: { ignoreCase?: boolean } | undefined = undefined;

            let argName = arg.name;
            const agrNameSplitedOr = argName.split("OR.");
            if (agrNameSplitedOr.length > 1) {
                const agrNameSplitedOrIdx = agrNameSplitedOr[1]!.split("idx.");
                context.push("OR");
                context.push(Number(agrNameSplitedOrIdx[0]));
                argName = agrNameSplitedOrIdx[1]!;
            } else {
                const agrNameSplitedAND = argName.split("AND.");
                if (agrNameSplitedAND.length > 1) {
                    const agrNameSplitedANDIdx = agrNameSplitedAND[1]!.split("idx.");
                    context.push("AND");
                    context.push(Number(agrNameSplitedANDIdx[0]));
                    argName = agrNameSplitedANDIdx[1]!;
                }
            }

            context.push(argName);
            if (arg.pushProperty !== "$$$") {
                const pushProperty = arg.pushProperty;
                const pushPropertySplitedDot = pushProperty.split(".");

                pushPropertySplitedDot.forEach(prop => context.push(prop));
            }

            if (arg.properties !== undefined) {
                const propertiesKeys = Object.keys(arg.properties);
                otherProps = {};
                for (let i = 0; i < propertiesKeys.length; i++) {
                    const key = propertiesKeys[i] as "ignoreCase";
                    otherProps[key] = arg.properties[key];
                }
                if (arg.pushProperty === "$$$") {
                    context.push("equals");
                }
            }

            dynamicMethodInfo.whereParams.push(argName + (arg.nestedField ?? ""));
            return {
                context,
                otherProps,
                argName,
                autoVal: arg.autoInjectVal,
            };
        });

        dynamicMethodWhereOps.prettyWheres = prettyWheres;

        return dynamicMethodWhereOps;
    }

    private resolveVSRepoArgs(
        data: VSRepoResolveArgsData<T, K>,
        relationsOptionsResolver: RelationsOptionsResolver<T>,
    ): VSRepoArgs<T> {
        const {
            instance: _,
            options,
            withoutSelect,
            withoutWhere,
            specificSelect,
            dataPayload,
            createPayload,
            updatePayload,
            specificWhere,
            ordering,
            pagination,
            withOrderingAndPagination,
        } = data;

        // console.log(this.adapter)

        const vsrepoArgs: VSRepoArgs<T> = { options: { db: options.db ?? this.adapter.getDbClient() } };

        if (!withoutWhere) {
            vsrepoArgs.where =
                // * Validação necessária para o DEBUG MODE
                typeof specificWhere === "string"
                    ? specificWhere
                    : this.mergeWheresResolver.resolve(
                          options.see,
                          relationsOptionsResolver.resolveWhere(specificWhere, options.relationsOptions),
                      );
        }

        if (options.adapterOptions !== undefined) {
            vsrepoArgs.options.adapterOptions = options.adapterOptions;
        }

        if (!withoutSelect) {
            vsrepoArgs.options.select = specificSelect ?? options.select;
            vsrepoArgs.options.relations = options.relations;
            vsrepoArgs.options.relationsOptions = relationsOptionsResolver.resolve({
                select: vsrepoArgs.options.select,
                relations: options.relations,
                relationsOptions: options.relationsOptions,
            });
        }

        if (dataPayload) {
            vsrepoArgs.obj = dataPayload;
        }

        if (createPayload) {
            vsrepoArgs.create = createPayload;
        }

        if (updatePayload) {
            vsrepoArgs.update = updatePayload;
        }

        if (withOrderingAndPagination) {
            if (ordering) {
                vsrepoArgs.options.order = ordering;
            }

            if (pagination) {
                vsrepoArgs.options.pagination = pagination;
            }
        }

        return vsrepoArgs;
    }

    private resolveSpecificWhere(args: any[], prettyWheres: VSRepoPrettyWhere[]) {
        let specificWhere: Record<string, any> = {};
        let OR: any[] | undefined;
        let AND: any[] | undefined;

        let adjust = 0;
        for (let j = 0; j < prettyWheres.length; j++) {
            let path: Record<string, any> = {};
            let current = path;
            let ormode = false;
            let andmode = false;
            let modeIdx: number;
            const currentWhereRslvd = prettyWheres[j]!;
            const context = currentWhereRslvd.context;
            const contextLength = context.length;
            const contextLengthM1 = contextLength - 1;
            for (let i = 0; i < contextLength; i++) {
                if (i < contextLengthM1) {
                    if (context[i] === "OR") {
                        ormode = true;
                    } else if (context[i] === "AND") {
                        andmode = true;
                    } else if (typeof context[i] === "number") {
                        modeIdx = context[i] as number;
                    } else {
                        if (!Object.hasOwn(current, context[i]!)) current[context[i]!] = {};
                        current = current[context[i]!];
                    }
                } else {
                    if (currentWhereRslvd.autoVal !== undefined) {
                        current[context[i]!] = currentWhereRslvd.autoVal;
                        adjust++;

                        continue;
                    }

                    const arg = args[j - adjust] === DEBUG_ARG_SYMBOL ? `<args>[${j - adjust}]` : args[j - adjust];

                    current[context[i]!] = arg;
                }
            }

            if (currentWhereRslvd.otherProps !== undefined) {
                Object.assign(current, currentWhereRslvd.otherProps);
            }

            if (ormode) {
                if (!OR) OR = [];
                OR[modeIdx!] = addCondition(OR[modeIdx!] ?? {}, path);
            } else if (andmode) {
                if (!AND) AND = [];
                AND[modeIdx!] = addCondition(AND[modeIdx!] ?? {}, path);
            } else {
                specificWhere = addCondition(specificWhere, path);
            }
        }

        if (OR) specificWhere.OR = OR.filter(x => x !== undefined);
        // `addCondition` may have already put conditions on repeated fields there
        if (AND) specificWhere.AND = [...AND.filter(x => x !== undefined), ...(specificWhere.AND ?? [])];

        return specificWhere;
    }

    /**
     * Prepares the validation of the dynamic methods' fields. Returns `undefined` when no method needs it.
     * Problems are only collected by `validate()`, and `flush()` reports all of them at once.
     */
    private createFieldsValidation(
        dynamicMethods: VSRepoMethod[],
        repositoryName: string,
        entityFields: VSRepoEntityFields | undefined,
    ) {
        const modeOf = (method: VSRepoMethod) => method.validate ?? this.validateDynamicMethods;

        if (!dynamicMethods.some(method => modeOf(method) !== false)) return undefined;

        if (!entityFields) {
            this.logAndThrowError(
                `Cannot validate the dynamic methods of ${repositoryName}: the adapter ${this.adapter.constructor.name} doesn't implement getEntityFields(). ` +
                    `Implement it in the adapter, or disable the validation with validateDynamicMethods: false (or validate: false in @DynamicMethod).`,
            );
        }

        const errors: string[] = [];
        const warnings: string[] = [];

        const format = (problems: string[]) =>
            `Invalid dynamic method(s) in ${repositoryName} (${problems.length} problem(s)):\n` +
            problems.map(problem => `  - ${problem}`).join("\n");

        return {
            validate: (method: VSRepoMethod, originalKey: string, refs: DynamicMethodFieldRef[]) => {
                const mode = modeOf(method);

                if (mode === false || !refs.length) return;

                const label = method.proxyTo ? `${originalKey} (proxyTo: ${method.proxyTo})` : originalKey;
                const problems = validateDynamicMethodFields(label, refs, entityFields);

                (mode === "warn" ? warnings : errors).push(...problems);
            },
            flush: () => {
                if (warnings.length) this.logger.logWarn(format(warnings));

                if (errors.length) {
                    const errorMessage = format(errors);
                    this.logger.logError(errorMessage);

                    throw new VSRepoError(errorMessage, VSRepoErrorType.VALIDATION);
                }
            },
        };
    }

    resolve(instance: VSRepository<T, K, any>, entityFields?: VSRepoEntityFields): number {
        const dynamicMethodsMap: Map<string | symbol, VSRepoMethod> | undefined = Reflect.getMetadata(
            DYNAMIC_METHODS_KEY,
            instance.constructor.prototype,
        );

        if (!dynamicMethodsMap?.size) {
            this.logger.logDebug("No dynamic methods to resolve");

            return 0;
        }

        const dynamicMethods = [...dynamicMethodsMap.values()];

        this.logger.logDebug(`Resolving ${dynamicMethods.length} dynamic method(s)...`);

        const repositoryName = instance.constructor.name;
        const validation = this.createFieldsValidation(dynamicMethods, repositoryName, entityFields);

        for (const method of dynamicMethods) {
            if (typeof method.propertyKey === "symbol") {
                const errorMessage = `The propertyKey must be a string`;
                this.logger.logError(errorMessage);

                throw new VSRepoError(errorMessage, VSRepoErrorType.RESOLVER);
            }

            const originalKey = method.propertyKey;
            const methodToMap = method.proxyTo ?? originalKey;

            const dynamicMethodInfo = this.resolveDynamicMethodInfo(methodToMap);

            const dynamicMethodCustomization = this.resolveDynamicMethodCustomization(dynamicMethodInfo, method);

            let dynamicMethodWhereOps: DynamicMethodWhereOps = {
                uglyWheres: [],
                prettyWheres: [],
            };

            if (!dynamicMethodInfo.ignoreWhere) {
                dynamicMethodWhereOps = this.resolvePrettyWheres(dynamicMethodInfo);
            }

            validation?.validate(method, originalKey, [
                ...dynamicMethodWhereOps.uglyWheres.flatMap(uglyWhere => uglyWhere.fieldRef ?? []),
                ...(dynamicMethodCustomization.orderByRefs ?? []),
            ]);

            const cacheFn = (
                args: any[],
                methodOptions?: MethodOptions<T, any>,
                relationsOptionsResolver = this.relationsOptionsResolver,
            ): VSRepoArgs<T> => {
                const options = methodOptions ?? {};

                const vsrepoResolveArgsData: VSRepoResolveArgsData<T, K> = {
                    instance,
                    options,
                    withoutWhere: dynamicMethodInfo.ignoreWhere && !dynamicMethodInfo.onlyBaseWheres,
                    specificSelect: undefined, // ? Avaliar quando vai precisar
                    withoutSelect: dynamicMethodInfo.ignoreSelect,
                    ordering:
                        (dynamicMethodCustomization.orderPosition !== undefined
                            ? this.getValue(args, dynamicMethodCustomization.orderPosition)
                            : undefined) ??
                        options.order ??
                        dynamicMethodCustomization.injectOrdering ??
                        this.defaultOrdering,
                    pagination:
                        (dynamicMethodCustomization.paginationPosition !== undefined
                            ? this.getValue(args, dynamicMethodCustomization.paginationPosition)
                            : undefined) ?? options.pagination,
                    dataPayload:
                        dynamicMethodInfo.dataIndex !== undefined
                            ? this.getValue(args, dynamicMethodInfo.dataIndex, "data")
                            : undefined,
                    createPayload:
                        dynamicMethodInfo.createIndex !== undefined
                            ? this.getValue(args, dynamicMethodInfo.createIndex, "create")
                            : undefined,
                    updatePayload:
                        dynamicMethodInfo.updateIndex !== undefined
                            ? this.getValue(args, dynamicMethodInfo.updateIndex, "update")
                            : undefined,
                    withOrderingAndPagination: !dynamicMethodInfo.ignoreOrderByAndPagination,
                };

                if (!dynamicMethodInfo.ignoreWhere) {
                    vsrepoResolveArgsData.specificWhere = this.resolveSpecificWhere(
                        args,
                        dynamicMethodWhereOps.prettyWheres,
                    );
                } else if (dynamicMethodInfo.onlyBaseWheres) {
                    vsrepoResolveArgsData.specificWhere =
                        dynamicMethodInfo.whereIndex !== undefined
                            ? this.getValue(args, dynamicMethodInfo.whereIndex, "where")
                            : {};
                }

                return this.resolveVSRepoArgs(vsrepoResolveArgsData, relationsOptionsResolver);
            };

            // * If para evitar cálculo desnecessário
            if (this.logger.getLogLevel() === VSLogLevel.DEBUG) {
                const argsSimulation: (typeof DEBUG_ARG_SYMBOL)[] = [];

                for (let i = 0; i <= dynamicMethodInfo.argsCount; i++) {
                    argsSimulation.push(DEBUG_ARG_SYMBOL);
                }

                const previewTarget = `${originalKey}${method.proxyTo !== undefined ? ` (proxyTo: ${method.proxyTo})` : ""}`;

                try {
                    // Passa db como DEBUG_ARG_SYMBOL para não dar problemar ao tentar carregar o dbClient na construção
                    const vsrepoArgs = cacheFn(
                        argsSimulation,
                        { db: DEBUG_ARG_SYMBOL },
                        this.relationsOptionsResolver.withoutLogs(),
                    );

                    const { db: _, ...options } = vsrepoArgs.options ?? {};

                    this.logger.logDebug(`Args preview for ${previewTarget}:`, {
                        ...vsrepoArgs,
                        options,
                    });
                } catch (error) {
                    // * O repository da relação pode ainda não ter sido criado, o que só importa quando o método roda
                    if (!(error instanceof VSRepoError) || error.type !== VSRepoErrorType.RELATIONS) throw error;

                    this.logger.logDebug(`Args preview for ${previewTarget} not available yet: ${error.message}`);
                }
            }

            (instance as any)[originalKey] = async (...args: any[]) => {
                let methodOptions: MethodOptions<T> | undefined;

                if (args.length < dynamicMethodInfo.argsCount) {
                    const missingParams = dynamicMethodInfo.whereParams
                        .concat(dynamicMethodInfo.otherParams)
                        .slice(args.length);

                    const errorMessage = `Missing parameters: ${missingParams.join(", ")}`;
                    this.logger.logError(`Cannot run '${originalKey}': ${errorMessage}`);

                    throw new VSRepoError(errorMessage, VSRepoErrorType.DYNAMIC);
                } else if (args.length > dynamicMethodInfo.argsCount) {
                    const optionsArg = args[dynamicMethodInfo.argsCount];
                    methodOptions = optionsArg;
                } else {
                    args.push("1");
                }

                args = args.slice(0, dynamicMethodInfo.argsCount + 1);

                const vsrepoArgs = cacheFn(args, methodOptions);

                this.logger.logDebug(`Running DynamicMethod '${originalKey}' (-> ${dynamicMethodInfo.method})`);

                let result: any;

                if (dynamicMethodInfo.findAndCountMode) {
                    const records = await (this.adapter as any).findMany(vsrepoArgs.where, vsrepoArgs.options);
                    const count = await (this.adapter as any).count(vsrepoArgs.where, {
                        db: vsrepoArgs.options.db,
                        adapterOptions: vsrepoArgs.options.adapterOptions,
                    });

                    result = { result: records, count };
                } else {
                    // * Todos os métodos do adapter seguem essa precedencia de parametros
                    const argsOrdered: any[] = [
                        vsrepoArgs.where,
                        vsrepoArgs.obj,
                        vsrepoArgs.create,
                        vsrepoArgs.update,
                        vsrepoArgs.options,
                    ].filter(arg => arg !== undefined);

                    result = await (this.adapter as any)[dynamicMethodInfo.method](...argsOrdered);
                }

                return result;
            };
        }

        validation?.flush();

        return dynamicMethods.length;
    }

    resolveQueries(instance: VSRepository<T, K, any>): number {
        const queryMethodsMap: Map<string | symbol, VSRepoQuery & { propertyKey: string | symbol }> | undefined =
            Reflect.getMetadata(QUERY_METHODS_KEY, instance.constructor.prototype);

        if (!queryMethodsMap?.size) {
            this.logger.logDebug("No query methods to resolve");

            return 0;
        }

        const queryMethods = [...queryMethodsMap.values()];

        this.logger.logDebug(`Resolving ${queryMethods.length} query method(s)...`);

        for (const method of queryMethods) {
            const originalKey = method.propertyKey;

            const modifyingQueryMethod = method.modifying ?? false;
            const valueQueryMethod = method.value;
            const singleResult = method.singleResult ?? false;

            this.logger.logDebug(`Options for ${originalKey.toString()}:`, {
                query: valueQueryMethod,
                modifying: modifyingQueryMethod,
                singleResult,
            });

            (instance as any)[originalKey] = async (...args: unknown[]) => {
                let db: any;
                let queryArgs: any[] | undefined;

                const dbPos = args.at(-1);
                if (dbPos instanceof DbArg) {
                    db = dbPos.getDb();
                    queryArgs = args.slice(0, -1);
                } else {
                    queryArgs = args;
                }

                db ??= this.adapter.getDbClient();

                let finalQuery = valueQueryMethod;
                let finalArgs = queryArgs;

                if (this.vsPlaceholders) {
                    const compiled = VSPlaceholdersParser.parse(valueQueryMethod, queryArgs).compile(index =>
                        this.adapter.getPlaceholder(index),
                    );
                    finalQuery = compiled.query;
                    finalArgs = compiled.args;
                }

                this.logger.logDebug(`Running QueryMethod '${String(originalKey)}':`, {
                    query: finalQuery,
                    args: finalArgs ?? [],
                    modifying: modifyingQueryMethod,
                    singleResult,
                });

                const result = await this.adapter.query(finalQuery, {
                    db,
                    args: finalArgs,
                    modifying: modifyingQueryMethod,
                });

                const resolved = singleResult && Array.isArray(result) ? (result[0] ?? null) : result;

                return resolved;
            };
        }

        return queryMethods.length;
    }
}
