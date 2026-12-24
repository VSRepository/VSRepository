import { expectTypeOf } from "vitest";
import type { VSRepoWhere } from "./vsrepo-where.type.js";

// These are compile-time checks: `bun run typecheck` is what fails if the types regress.

type Comment = { id: string; text: string; post: Post };
type Post = { id: string; title: string; published: boolean; deletedAt: Date | null; comments: Comment[] };
type Profile = { id: string; bio: string };
type User = { id: string; name: string; posts: Post[]; profile: Profile | null };

describe("VSRepoWhere (types)", () => {
    it("should accept AND, OR and NOT inside the to-many operators", () => {
        const where = {
            posts: {
                _some: { AND: [{ published: true }, { title: { contains: "a" } }] },
                _every: { OR: [{ published: true }, { deletedAt: { not: null } }] },
                _none: { title: "a", NOT: { published: true } },
            },
        } satisfies VSRepoWhere<User>;

        expectTypeOf(where).toExtend<VSRepoWhere<User>>();
    });

    it("should accept AND, OR and NOT inside the to-one operators", () => {
        const where = {
            profile: { _with: { OR: [{ bio: "a" }, { bio: "b" }] }, _without: { NOT: { bio: "c" } } },
        } satisfies VSRepoWhere<User>;

        expectTypeOf(where).toExtend<VSRepoWhere<User>>();
    });

    it("should accept logical operators and relation filters nested in each other", () => {
        const where = {
            OR: [{ posts: { _some: { NOT: { comments: { _every: { OR: [{ text: "a" }, { text: "b" }] } } } } } }],
        } satisfies VSRepoWhere<User>;

        expectTypeOf(where).toExtend<VSRepoWhere<User>>();
    });

    it("should check the fields of the related entity inside the logical operators", () => {
        const where: VSRepoWhere<User> = {
            // @ts-expect-error `name` is a field of User, not of Post
            posts: { _some: { OR: [{ name: "a" }] } },
        };

        expectTypeOf(where).toEqualTypeOf<VSRepoWhere<User>>();
    });
});
