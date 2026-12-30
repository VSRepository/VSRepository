import { VSRepoError } from "../../errors/VSRepoError.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import { getVsPlaceholder } from "./placeholder-fns.util.js";
import { VSBrackets } from "./vs-brackets.util.js";
import { VSRawQueryBuilder } from "./vs-raw-query-builder.util.js";
import { VSql } from "./vs-sql.util.js";

describe("VSBrackets", () => {
    const newBuilder = () =>
        new VSRawQueryBuilder({}, { getPlaceholder: getVsPlaceholder } as any, { logDebug: vi.fn() } as any);

    let qb: VSRawQueryBuilder;

    beforeEach(() => {
        qb = newBuilder().from("user", "u");
    });

    const expectThrow = (fn: () => unknown, message: string) => {
        let thrown: any;

        try {
            fn();
        } catch (error) {
            thrown = error;
        }

        expect(thrown).toBeInstanceOf(VSRepoError);
        expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        expect(thrown.message).toContain(message);
    };

    const sqlOf = (brackets: VSBrackets) => brackets.toVSql().compile().query;

    describe("in the raw query builder", () => {
        it("should group the conditions of a function", () => {
            const { query, args } = qb
                .where(VSql.sql`age > ${18}`)
                .andWhere(b => b.where(VSql.sql`name = ${"Ana"}`).orWhere(VSql.sql`email = ${"a@vs.com"}`))
                .orWhere("admin = true")
                .toVSql()
                .compile();

            expect(query).toBe(
                "select * from user u where (age > ?1) and ((name = ?2) or (email = ?3)) or (admin = true)",
            );
            expect(args).toEqual([18, "Ana", "a@vs.com"]);
        });

        it("should group the conditions of an instance, which can be reused", () => {
            const brackets = new VSBrackets().where("a = 1").orWhere("b = 2");

            expect(qb.where(brackets).toSql()).toBe("select * from user u where ((a = 1) or (b = 2))");
            expect(newBuilder().from("post").orWhere(brackets).toSql()).toBe(
                "select * from post where ((a = 1) or (b = 2))",
            );
        });

        it.each(["where", "andWhere", "orWhere"] as const)("should be accepted by %s", method => {
            expect(qb[method](b => b.where("a = 1")).toSql()).toBe("select * from user u where ((a = 1))");
        });

        it.each(["having", "andHaving", "orHaving"] as const)("should be accepted by %s", method => {
            expect(qb[method](b => b.where("a = 1")).toSql()).toBe("select * from user u having ((a = 1))");
        });

        it.each(["innerJoin", "leftJoin", "rightJoin", "fullJoin"] as const)(
            "should be accepted by the 'on' of %s",
            method => {
                const result = qb[method]("post", "p", b => b.where("p.a = u.a").orWhere("p.b = u.b")).toSql();

                expect(result).toContain("join post p on (p.a = u.a) or (p.b = u.b)");
            },
        );

        it("should use the group returned by the function", () => {
            const brackets = new VSBrackets().where("a = 1");

            expect(qb.where(() => brackets).toSql()).toBe("select * from user u where ((a = 1))");
        });

        it("should not be affected by changes in the group after it's added", () => {
            const brackets = new VSBrackets().where("a = 1");
            qb.where(brackets);

            brackets.orWhere("b = 2");

            expect(qb.toSql()).toBe("select * from user u where ((a = 1))");
        });

        it("should throw and leave the builder unchanged when the group is empty", () => {
            expectThrow(() => qb.where(b => b), "at least one condition");
            expectThrow(() => qb.having(new VSBrackets()), "at least one condition");

            expect(qb.toSql()).toBe("select * from user u");
        });

        it("should throw when the function doesn't return a VSBrackets", () => {
            expectThrow(() => qb.where((() => undefined) as any), "where: Invalid value");
            expectThrow(() => qb.where((() => "a = 1") as any), "where: Invalid value");
        });
    });

    describe("where/andWhere/orWhere", () => {
        it("should nest groups in any level", () => {
            const brackets = new VSBrackets()
                .where("a = 1")
                .orWhere(b => b.where("b = 2").andWhere(new VSBrackets().where("c = 3").orWhere("d = 4")));

            expect(sqlOf(brackets)).toBe("(a = 1) or ((b = 2) and ((c = 3) or (d = 4)))");
        });

        it("should throw when the condition is an empty string", () => {
            expectThrow(() => new VSBrackets().where(" "), "where: Invalid value");
        });

        it("should throw when the group is added to itself", () => {
            const b = new VSBrackets().where("a = 1");

            expectThrow(
                () => b.orWhere(b.not("b = 2")),
                "orWhere: Invalid value: A VSBrackets can't be added to itself",
            );
            expectThrow(() => b.not(b), "not: Invalid value: A VSBrackets can't be added to itself");
        });
    });

    describe("not", () => {
        it("should add a negated condition combined with 'and'", () => {
            const { query, args } = new VSBrackets()
                .where("a = 1")
                .not(VSql.sql`b = ${2}`)
                .toVSql()
                .compile();

            expect(query).toBe("(a = 1) and (not (b = ?1))");
            expect(args).toEqual([2]);
        });

        it("should negate a whole group", () => {
            const brackets = new VSBrackets().not(b => b.where("a = 1").orWhere("b = 2"));

            expect(sqlOf(brackets)).toBe("(not ((a = 1) or (b = 2)))");
        });

        it("should be combined with 'or' when nested", () => {
            const brackets = new VSBrackets().where("a = 1").orWhere(b => b.not("b = 2"));

            expect(sqlOf(brackets)).toBe("(a = 1) or ((not (b = 2)))");
        });
    });

    describe("exists", () => {
        it("should accept a function that receives a sub-builder", () => {
            const { query, args } = qb
                .where(VSql.sql`u.age > ${18}`)
                .andWhere(b =>
                    b.exists(sub =>
                        sub
                            .select("1")
                            .from("post", "p")
                            .where("p.user_id = u.id")
                            .where(VSql.sql`p.draft = ${false}`),
                    ),
                )
                .toVSql()
                .compile();

            expect(query).toBe(
                "select * from user u where (u.age > ?1) and " +
                    "((exists (select 1 from post p where (p.user_id = u.id) and (p.draft = ?2))))",
            );
            expect(args).toEqual([18, false]);
        });

        it("should accept a function in nested groups, and be negated by not", () => {
            const result = qb.where(b => b.not(n => n.exists(sub => sub.select("1").from("post")))).toSql();

            expect(result).toBe("select * from user u where ((not ((exists (select 1 from post)))))");
        });

        it("should accept a builder and a VSql, also in an instance created with 'new'", () => {
            const brackets = new VSBrackets()
                .exists(newBuilder().select("1").from("post"))
                .exists(VSql.sql`select 1 from tag`);

            expect(sqlOf(brackets)).toBe("(exists (select 1 from post)) and (exists (select 1 from tag))");
        });

        it("should accept a function that returns a VSql", () => {
            const result = qb.where(b => b.exists(() => VSql.sql`select 1 from tag`)).toSql();

            expect(result).toBe("select * from user u where ((exists (select 1 from tag)))");
        });

        it("should throw when a function is given to an instance created with 'new'", () => {
            expectThrow(() => new VSBrackets().exists(sub => sub.from("post")), "has no sub-builder");
        });

        it("should throw when the subquery is invalid", () => {
            expectThrow(() => new VSBrackets().exists("select 1" as any), "exists: Invalid value");
            expectThrow(() => qb.where(b => b.exists((() => undefined) as any)), "exists: Invalid value");
        });
    });

    describe("toVSql", () => {
        it("should throw when there are no conditions", () => {
            expectThrow(() => new VSBrackets().toVSql(), "at least one condition");
        });
    });
});
