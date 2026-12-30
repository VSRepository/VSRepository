import { expectTypeOf } from "vitest";
import type { CollectionLike } from "./collection-like.type.js";
import type { CursorValues } from "./cursor-options.type.js";
import type { DecimalLike } from "./decimal-like.type.js";

// These are compile-time checks: `bun run typecheck` is what fails if the types regress.

type Entity = {
    id: number;
    name: string;
    active: boolean;
    createdAt: Date;
    deletedAt: Date | null;
    price: DecimalLike;
    tags: string[];
    avatar: Uint8Array | null;
    scores?: number[] | null;
    owner: { id: number };
    members: CollectionLike<number>;
    children: { id: number }[];
};

describe("CursorValues (types)", () => {
    it("should only have scalar, non-array fields of the entity", () => {
        expectTypeOf<CursorValues<Entity>>().toEqualTypeOf<{
            id?: number;
            name?: string;
            active?: boolean;
            createdAt?: Date;
            deletedAt?: Date | null;
            price?: DecimalLike;
        }>();
    });

    it("should accept the entity itself, even with nullable fields", () => {
        expectTypeOf<Entity>().toExtend<CursorValues<Entity>>();
    });

    it("should exclude binaries, arrays of primitives, collections and relations", () => {
        expectTypeOf<CursorValues<Entity>>().not.toHaveProperty("tags");
        expectTypeOf<CursorValues<Entity>>().not.toHaveProperty("avatar");
        expectTypeOf<CursorValues<Entity>>().not.toHaveProperty("scores");
        expectTypeOf<CursorValues<Entity>>().not.toHaveProperty("owner");
        expectTypeOf<CursorValues<Entity>>().not.toHaveProperty("members");
        expectTypeOf<CursorValues<Entity>>().not.toHaveProperty("children");
    });
});
