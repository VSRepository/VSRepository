import { expectTypeOf } from "vitest";
import type { VSRepoRelations } from "../vsrepo/vsrepo-relations.type.js";
import type { VSRepoSelect } from "../vsrepo/vsrepo-select.type.js";
import type { VSRepoWhere } from "../vsrepo/vsrepo-where.type.js";
import type { DeepPartial } from "./deep-partial.type.js";
import type { FieldKind, FieldType } from "./field-kind.type.js";
import type { InferMethodReturn } from "./infer-method-return.type.js";
import type { MergeConfig } from "./merge-config.type.js";
import type { Ordering } from "./ordering.type.js";
import type { ReferenceLike } from "./reference-like.type.js";

// These are compile-time checks: `bun run typecheck` is what fails if the types regress.

type Owner = { id: string; photo: Uint8Array };
type File = { id: string; avatar: Uint8Array; thumb: Buffer | null; chunks: Uint8Array[]; owner: Owner };

describe("binary fields (types)", () => {
    it("should be scalars, also in arrays and references", () => {
        expectTypeOf<FieldKind<Uint8Array>>().toEqualTypeOf<"scalar">();
        expectTypeOf<FieldKind<Buffer | null>>().toEqualTypeOf<"scalar">();
        expectTypeOf<FieldKind<ArrayBuffer>>().toEqualTypeOf<"scalar">();
        expectTypeOf<FieldKind<DataView | undefined>>().toEqualTypeOf<"scalar">();
        expectTypeOf<FieldKind<Uint8Array[]>>().toEqualTypeOf<"scalar">();
        expectTypeOf<FieldKind<ReferenceLike<Uint8Array>>>().toEqualTypeOf<"scalar">();
        expectTypeOf<FieldType<ReferenceLike<Uint8Array>>>().toEqualTypeOf<Uint8Array>();
    });

    it("should keep the entities as relations", () => {
        expectTypeOf<FieldKind<Owner>>().toEqualTypeOf<"to-one">();
        expectTypeOf<FieldKind<Owner[]>>().toEqualTypeOf<"to-many">();
    });

    it("should be in the inferred return, without being requested", () => {
        expectTypeOf<InferMethodReturn<File>>().toEqualTypeOf<Omit<File, "owner">>();
        expectTypeOf<InferMethodReturn<File, { relations: { owner: true } }>>().toEqualTypeOf<File>();
    });

    it("should be filtered, selected and ordered as the other scalars", () => {
        const bytes = new Uint8Array([1]);

        expectTypeOf({ avatar: bytes, thumb: null }).toExtend<VSRepoWhere<File>>();
        expectTypeOf({ avatar: { in: [bytes] }, owner: { _with: { photo: bytes } } }).toExtend<VSRepoWhere<File>>();
        expectTypeOf({ avatar: true, owner: { photo: true } }).toExtend<VSRepoSelect<File>>();
        expectTypeOf({ avatar: "asc" } as const).toExtend<Ordering<File>>();
    });

    it("should not be accepted as relations", () => {
        const relations: VSRepoRelations<File> = {
            owner: true,
            // @ts-expect-error `avatar` isn't a relation
            avatar: true,
        };

        expectTypeOf(relations).toEqualTypeOf<VSRepoRelations<File>>();
    });

    it("should be whole in a DeepPartial", () => {
        expectTypeOf<DeepPartial<Uint8Array>>().toEqualTypeOf<Uint8Array>();
    });

    it("should only accept the merge strategies of the scalars", () => {
        const config: MergeConfig<File> = {
            fields: {
                chunks: { strategy: "concat" },
                // @ts-expect-error `avatar` isn't an entity
                avatar: { strategy: "to-one" },
            },
        };

        expectTypeOf(config).toEqualTypeOf<MergeConfig<File>>();
    });
});
