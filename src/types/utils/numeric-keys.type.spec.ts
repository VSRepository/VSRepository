import { expectTypeOf } from "vitest";
import { VSRepoAdapter } from "../../VSRepoAdapter.js";
import type { NumericKeys } from "./numeric-keys.type.js";
import type { UnwrapReference } from "./field-kind.type.js";
import type { SimpleAdapterMethodOptions } from "../adapter/simple-adapter-method-options.type.js";
import type { VSRepoWhere } from "../vsrepo/vsrepo-where.type.js";

// These are compile-time checks: `bun run typecheck` is what fails if the types regress.

type Book = { id: number; title: string; pages: number; price: bigint; subtitle: string | null };
type OptionalBook = { id: number; title: string; pages?: number | null; subtitle?: string | null };

// Mimics an ORM adapter that narrows `field` to the numeric keys of a concrete entity.
declare abstract class BookAdapter extends VSRepoAdapter<Book> {
    incrementOne<K extends NumericKeys<Book>>(
        field: K,
        value: NonNullable<UnwrapReference<Book[K]>>,
        where: VSRepoWhere<Book>,
        options?: SimpleAdapterMethodOptions<Book>,
    ): Promise<Book>;
}

describe("NumericKeys (types)", () => {
    it("should only have the numeric fields of the entity", () => {
        expectTypeOf<NumericKeys<Book>>().toEqualTypeOf<"id" | "pages" | "price">();
    });

    it("should include optional numeric fields without undefined", () => {
        expectTypeOf<NumericKeys<OptionalBook>>().toEqualTypeOf<"id" | "pages">();
        expectTypeOf<undefined>().not.toExtend<NumericKeys<OptionalBook>>();
    });

    it("should resolve to any when the entity is any", () => {
        expectTypeOf<NumericKeys<any>>().toBeAny();
    });

    it("should keep an adapter of a concrete entity assignable to VSRepoAdapter<any>", () => {
        expectTypeOf<BookAdapter>().toExtend<VSRepoAdapter>();
        expectTypeOf<BookAdapter>().toExtend<VSRepoAdapter<any>>();
    });
});
