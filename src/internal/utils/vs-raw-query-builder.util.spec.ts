import { VSRepoAdapterError } from "../../errors/VSRepoAdapterError.js";
import { VSRepoError } from "../../errors/VSRepoError.js";
import { VSRepoAdapter } from "../../VSRepoAdapter.js";
import { AdapterErrorCode } from "../enums/adapter-error-code.enum.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import { getSqlitePlaceholder, getVsPlaceholder } from "./placeholder-fns.util.js";
import { VSLogger } from "./vs-logger.util.js";
import { VSRawQueryBuilder } from "./vs-raw-query-builder.util.js";
import { VSql } from "./vs-sql.util.js";

describe("VSRawQueryBuilder", () => {
    const db = { db: 100 };
    let adapter: VSRepoAdapter<any>;
    let logger: VSLogger;
    let qb: VSRawQueryBuilder;

    beforeEach(() => {
        adapter = { getPlaceholder: vi.fn(getVsPlaceholder), query: vi.fn() } as any;
        logger = { logDebug: vi.fn() } as any;
        qb = new VSRawQueryBuilder(db, adapter, logger);
    });

    it("should be defined", () => {
        expect(qb).toBeDefined();
    });

    describe("select", () => {
        it("should return the same instance", () => {
            const result = qb.select("*");

            expect(result).toBe(qb);
        });

        it("should return a sql with the provided select", () => {
            const result = qb.select("id", "name").from("person").toSql();

            expect(result).toBe("select id, name from person");
        });

        it("should use '*' by default", () => {
            const result = qb.select().from("person").toSql();

            expect(result).toBe("select * from person");
        });

        it("should use '*' if not called", () => {
            const result = qb.from("person").toSql();

            expect(result).toBe("select * from person");
        });

        it("should accept VSql as columns", () => {
            const result = qb
                .select(VSql.sql`id`, VSql.sql`name as nome`)
                .from("person")
                .toSql();

            expect(result).toBe("select id, name as nome from person");
        });

        it("should accept VSql and strings mixed", () => {
            const result = qb
                .select("id", VSql.sql`name as nome`)
                .from("person")
                .toSql();

            expect(result).toBe("select id, name as nome from person");
        });

        it("should not throw if the provided VSql is empty", () => {
            const result = qb.select(VSql.empty).from("person").toSql();

            expect(result).toBe("select  from person");
        });

        it("should replace any pre-existing select", () => {
            const result = qb.select("id").select("name").from("person").toSql();

            expect(result).toBe("select name from person");
        });

        it("should throw if the provided string is empty", () => {
            let thrown: any;

            try {
                const _result = qb.select("").from("person");
                throw new Error("never");
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });

        it("should throw if some provided string is empty", () => {
            let thrown: any;

            try {
                const _result = qb.select("id", "name", "", VSql.sql`age as idade`);
                throw new Error("never");
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });
    });

    describe("selectDistinct", () => {
        it("should return the same instance", () => {
            const result = qb.selectDistinct("*");

            expect(result).toBe(qb);
        });

        it("should return a sql with the provided select", () => {
            const result = qb.selectDistinct("id", "name").from("person").toSql();

            expect(result).toBe("select distinct id, name from person");
        });

        it("should not accept an empty columns array", () => {
            const result = qb.select().from("person").toSql();

            expect(result).toBe("select * from person");
        });

        it("should use '*' if not called", () => {
            let thrown: any;

            try {
                qb.selectDistinct();
                throw new Error("never");
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });

        it("should accept VSql as columns", () => {
            const result = qb
                .selectDistinct(VSql.sql`id`, VSql.sql`name as nome`)
                .from("person")
                .toSql();

            expect(result).toBe("select distinct id, name as nome from person");
        });

        it("should accept VSql and strings mixed", () => {
            const result = qb
                .selectDistinct("id", VSql.sql`name as nome`)
                .from("person")
                .toSql();

            expect(result).toBe("select distinct id, name as nome from person");
        });

        it("should not throw if the provided VSql is empty", () => {
            const result = qb.selectDistinct(VSql.empty).from("person").toSql();

            expect(result).toBe("select distinct  from person");
        });

        it("should replace any pre-existing selectDistinct", () => {
            const result = qb.selectDistinct("id").selectDistinct("name").from("person").toSql();

            expect(result).toBe("select distinct name from person");
        });

        it("should convert any pre-existing select to selectDistinct", () => {
            const result = qb.select("name").selectDistinct("name").from("person").toSql();

            expect(result).toBe("select distinct name from person");
        });

        it("should throw if the provided string is empty", () => {
            let thrown: any;

            try {
                const _result = qb.selectDistinct("").from("person");
                throw new Error("never");
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });

        it("should throw if some provided string is empty", () => {
            let thrown: any;

            try {
                const _result = qb.selectDistinct("id", "name", "", VSql.sql`age as idade`);
                throw new Error("never");
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });
    });

    describe("from", () => {
        it("should return the same instance", () => {
            const result = qb.from("person");

            expect(result).toBe(qb);
        });

        it("should return a sql with the provided table", () => {
            const result = qb.select("id").from("person").toSql();

            expect(result).toBe("select id from person");
        });

        it("should return a sql with the provided table and alias", () => {
            const result = qb.select("p.id").from("person", "p").toSql();

            expect(result).toBe("select p.id from person p");
        });

        it("should accept a VSql as table", () => {
            const result = qb
                .select("p.id")
                .from(VSql.sql`person`, "p")
                .toSql();

            expect(result).toBe("select p.id from person p");
        });

        it("should accept an other VSRawQueryBuilder as table and enclose in parentheses", () => {
            const qb2 = new VSRawQueryBuilder(db, adapter, logger).from("person");

            const result = qb.select("p.id").from(qb2, "p").toSql();

            expect(result).toBe("select p.id from (select * from person) p");
        });

        it("should accept a subquery fn that returns a VSql as table and enclose in parentheses", () => {
            const result = qb
                .select("p.id")
                .from(sub => sub.from("person").toVSql(), "p")
                .toSql();

            expect(result).toBe("select p.id from (select * from person) p");
        });

        it("should accept a subquery fn that returns a VSRawQueryBuilder as table and enclose in parentheses", () => {
            const result = qb
                .select("p.id")
                .from(sub => sub.select("id").from("person"), "p")
                .toSql();

            expect(result).toBe("select p.id from (select id from person) p");
        });

        it("should throw if the provided table string is empty", () => {
            let thrown: any;

            try {
                const _result = qb.from("");
                throw new Error("never");
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });

        it("should throw if the provided alias string is empty", () => {
            let thrown: any;

            try {
                const _result = qb.from("person", "");
                throw new Error("never");
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });

        it("should replace any pre-existing from", () => {
            const result = qb.select("id").from("person", "p").from("user").toSql();

            expect(result).toBe("select id from user");
        });
    });

    describe("where/andWhere/orWhere", () => {
        it.each([
            { method: (condition: string | VSql) => qb.from("user").where(condition), methodName: "where" },
            { method: (condition: string | VSql) => qb.from("user").andWhere(condition), methodName: "andWhere" },
            { method: (condition: string | VSql) => qb.from("user").orWhere(condition), methodName: "orWhere" },
        ])("$methodName should initialize the where condition, if it's the first called", ({ method }) => {
            const result = method("deleted_at is null").toSql();

            expect(result).toBe("select * from user where (deleted_at is null)");
        });

        it.each([
            { method: (condition: string | VSql) => qb.from("user").where(condition), methodName: "where" },
            { method: (condition: string | VSql) => qb.from("user").andWhere(condition), methodName: "andWhere" },
            { method: (condition: string | VSql) => qb.from("user").orWhere(condition), methodName: "orWhere" },
        ])("$methodName should accept VSql as condition", ({ method }) => {
            const result = method(VSql.sql`deleted_at is null`).toSql();

            expect(result).toBe("select * from user where (deleted_at is null)");
        });

        it("should combine the conditions with 'and'", () => {
            const result = qb
                .from("user")
                .where("deleted_at is null")
                .andWhere(VSql.sql`active = true`)
                .toSql();

            expect(result).toBe("select * from user where (deleted_at is null) and (active = true)");
        });

        it("should combine the conditions with 'or'", () => {
            const result = qb
                .from("user")
                .where("deleted_at is null")
                .orWhere(VSql.sql`active = true`)
                .toSql();

            expect(result).toBe("select * from user where (deleted_at is null) or (active = true)");
        });

        it("should correct return a VSql parametrized", () => {
            const result = qb
                .from("user")
                .where("deleted_at is null")
                .orWhere(VSql.sql`active = ${true}`)
                .andWhere(VSql.sql`email like ${"%@vs.com"}`)
                .toVSql()
                .compile();

            expect(result.query).toBe(
                "select * from user where (deleted_at is null) or (active = ?1) and (email like ?2)",
            );
            expect(result.args).toEqual([true, "%@vs.com"]);
        });

        it.each([
            { method: (condition: string | VSql) => qb.from("user").where(condition), methodName: "where" },
            { method: (condition: string | VSql) => qb.from("user").andWhere(condition), methodName: "andWhere" },
            { method: (condition: string | VSql) => qb.from("user").orWhere(condition), methodName: "orWhere" },
        ])("$methodName should throw if the provided condition string is empty", ({ method }) => {
            let thrown: any;

            try {
                const _result = method("");
                throw new Error("never");
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });
    });

    describe("groupBy/having/andHaving/orHaving", () => {
        it("should return a sql with the provided group by", () => {
            const result = qb.from("user").groupBy("name").toSql();

            expect(result).toBe("select * from user group by name");
        });

        it("should accept string and VSql as columns", () => {
            const result = qb
                .from("user")
                .groupBy("name", VSql.sql`age`)
                .toSql();

            expect(result).toBe("select * from user group by name, age");
        });

        it("should not replace a pre-existing group by", () => {
            const result = qb
                .from("user")
                .groupBy("name")
                .groupBy(VSql.sql`age`)
                .toSql();

            expect(result).toBe("select * from user group by name, age");
        });

        it("should not modify the sql if no columns are provided", () => {
            const result = qb.from("user").groupBy().toSql();

            expect(result).toBe("select * from user");
        });

        it("should throw if some provided column string is empty", () => {
            let thrown: any;

            try {
                const _result = qb.groupBy("name", "");
                throw new Error("never");
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });

        it.each([
            {
                method: (condition: string | VSql) =>
                    qb
                        .from("user")
                        .groupBy(VSql.sql`age`)
                        .having(condition),
                methodName: "having",
            },
            {
                method: (condition: string | VSql) =>
                    qb
                        .from("user")
                        .groupBy(VSql.sql`age`)
                        .andHaving(condition),
                methodName: "andHaving",
            },
            {
                method: (condition: string | VSql) =>
                    qb
                        .from("user")
                        .groupBy(VSql.sql`age`)
                        .orHaving(condition),
                methodName: "orHaving",
            },
        ])("$methodName shold initialize de 'having' condition", ({ method }) => {
            const result = method("age > 18").toSql();

            expect(result).toBe("select * from user group by age having (age > 18)");
        });

        it("should combine the conditions with 'and'", () => {
            const result = qb
                .from("user")
                .groupBy("name", VSql.sql`age`)
                .having("name <> 'João'")
                .andHaving(VSql.sql`age > 18`)
                .toSql();

            expect(result).toBe("select * from user group by name, age having (name <> 'João') and (age > 18)");
        });

        it("should combine the conditions with 'or'", () => {
            const result = qb
                .from("user")
                .groupBy("name", VSql.sql`age`)
                .having("name <> 'João'")
                .orHaving(VSql.sql`age > 18`)
                .toSql();

            expect(result).toBe("select * from user group by name, age having (name <> 'João') or (age > 18)");
        });

        it.each([
            { method: (condition: string | VSql) => qb.from("user").having(condition), methodName: "having" },
            { method: (condition: string | VSql) => qb.from("user").andHaving(condition), methodName: "andHaving" },
            { method: (condition: string | VSql) => qb.from("user").orHaving(condition), methodName: "orHaving" },
        ])("$methodName should throw if the provided condition string is empty", ({ method }) => {
            let thrown: any;

            try {
                const _result = method("");
                throw new Error("never");
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });

        it("should correct return a VSql parametrized", () => {
            const result = qb
                .from("user")
                .groupBy("name", VSql.sql`age`)
                .having(VSql.sql`name <> ${"João"}`)
                .orHaving(VSql.sql`age > ${18}`)
                .toVSql()
                .compile();

            expect(result.query).toBe("select * from user group by name, age having (name <> ?1) or (age > ?2)");
            expect(result.args).toEqual(["João", 18]);
        });
    });

    describe("orderBy", () => {
        it("should return a sql with de provided order", () => {
            const result = qb.from("user").orderBy("id", "ASC").toSql();

            expect(result).toBe("select * from user order by id asc");
        });

        it("should work with no direction provided", () => {
            const result = qb.from("user").orderBy("id").toSql();

            expect(result).toBe("select * from user order by id");
        });

        it("should accept VSql as column", () => {
            const result = qb
                .from("user")
                .orderBy(VSql.sql`id`, "DESC")
                .toSql();

            expect(result).toBe("select * from user order by id desc");
        });

        it.each([
            { direction: "ASC", lowercased: "asc" },
            { direction: "DESC", lowercased: "desc" },
        ] as const)("should convert $direction to $lowercased", ({ direction, lowercased }) => {
            const result = qb
                .from("user")
                .orderBy(VSql.sql`id`, direction)
                .toSql();

            expect(result).toBe(`select * from user order by id ${lowercased}`);
        });

        it("should throw VSRepoError with type VSRepoErrorType.QUERY_BUILDER", () => {
            let thrown: any;

            try {
                const _result = qb.orderBy("");
                throw new Error("never");
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });

        it.each([
            ["an unknown direction", "sideways"],
            ["an empty string", ""],
            ["an injected SQL", "asc limit (select 1 from secret)"],
            ["a valid direction followed by SQL", "desc; drop table user"],
        ])("should throw VSRepoError with type VSRepoErrorType.QUERY_BUILDER for %s", (_case, direction) => {
            const calls = [() => qb.orderBy("id", direction as any), () => qb.orderBy([["id", direction as any]])];

            for (const call of calls) {
                let thrown: any;

                try {
                    call();
                } catch (error) {
                    thrown = error;
                }

                expect(thrown).toBeInstanceOf(VSRepoError);
                expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
            }

            expect(qb.from("user").toSql()).toBe("select * from user");
        });

        it("should combine with an pre-existing orderBy", () => {
            const result = qb
                .from("user")
                .orderBy("name")
                .orderBy(VSql.sql`id`, "DESC")
                .orderBy(VSql.sql`age`)
                .toSql();

            expect(result).toBe("select * from user order by name, id desc, age");
        });

        it("should accept OrderTuple array as the first param", () => {
            const result = qb
                .from("user")
                .orderBy([["name", "asc"], [VSql.sql`id`, "DESC"], [VSql.sql`age`]])
                .toSql();

            expect(result).toBe("select * from user order by name asc, id desc, age");
        });
    });

    describe("after a call that throws", () => {
        it.each<[string, () => unknown]>([
            ["withRecursive with an invalid name", () => qb.withRecursive("", VSql.empty)],
            ["withRecursive with an invalid column", () => qb.withRecursive("b", VSql.empty, ["id", ""])],
            [
                "withRecursive with a query that throws",
                () =>
                    qb.withRecursive("b", () => {
                        throw new Error("failed");
                    }),
            ],
            [
                "orderBy with an invalid direction after a valid one",
                () =>
                    qb.orderBy([
                        ["name", "asc"],
                        ["age", "up" as any],
                    ]),
            ],
            [
                "orderBy with an empty column after a valid one",
                () =>
                    qb.orderBy([
                        ["name", "asc"],
                        ["", "asc"],
                    ]),
            ],
        ])("should keep the builder as it was: %s", (_, call) => {
            qb.with("a", VSql.raw("select 1")).from("user").orderBy("id");
            const before = qb.toSql();

            expect(call).toThrow();
            expect(qb.toSql()).toBe(before);
        });
    });

    describe("limit/offset", () => {
        it.each([
            { name: "limit", method: (param: number) => qb.from("user").limit(param) },
            { name: "offset", method: (param: number) => qb.from("user").offset(param) },
        ])("should set the provided param as $name", ({ method, name }) => {
            const result = method(10).toVSql().compile();

            expect(result.query).toBe(`select * from user ${name} ?1`);
            expect(result.args).toEqual([10]);
        });

        it.each([
            { name: "limit", method: (param: number) => qb.from("user").limit(20).limit(30).limit(param) },
            { name: "offset", method: (param: number) => qb.from("user").offset(20).offset(30).offset(param) },
        ])("should replace any pre-existing $name", ({ method, name }) => {
            const result = method(10).toVSql().compile();

            expect(result.query).toBe(`select * from user ${name} ?1`);
            expect(result.args).toEqual([10]);
        });

        it.each([
            { name: "limit", method: (param: number) => qb.from("user").limit(param) },
            { name: "offset", method: (param: number) => qb.from("user").offset(param) },
        ])("should throw if the provided $name is not integer", ({ method }) => {
            let thrown: any;

            try {
                const _result = method(10.5);
                throw new Error("never");
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });

        it.each([
            { name: "limit", method: (param: number) => qb.from("user").limit(param) },
            { name: "offset", method: (param: number) => qb.from("user").offset(param) },
        ])("should throw if the provided $name is negative", ({ method }) => {
            let thrown: any;

            try {
                const _result = method(-5);
                throw new Error("never");
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });

        it("should combine limit with offset if both are provided", () => {
            const result = qb.from("user").limit(20).offset(40).toVSql().compile();

            expect(result.query).toBe(`select * from user limit ?1 offset ?2`);
            expect(result.args).toEqual([20, 40]);
        });

        it("should ignore the order limit and offset are provided", () => {
            const result = qb.from("user").offset(40).limit(20).toVSql().compile();

            expect(result.query).toBe(`select * from user limit ?1 offset ?2`);
            expect(result.args).toEqual([20, 40]);
        });
    });

    describe("with/withRecursive", () => {
        it("should add the provided CTE", () => {
            const result = qb
                .with("test", qb => qb.select("user_id").from("order").groupBy("user_id"))
                .from("user", "u")
                .toSql();

            expect(result).toBe("with test as (select user_id from order group by user_id) select * from user u");
        });

        it("should add the provided recursive CTE", () => {
            const result = qb
                .withRecursive("test", qb => qb.select("user_id").from("order").groupBy("user_id").toVSql())
                .from("user", "u")
                .toSql();

            expect(result).toBe(
                "with recursive test as (select user_id from order group by user_id) select * from user u",
            );
        });

        it.each([
            { method: (name: string) => qb.with(name, VSql.empty), name: "with" },
            { method: (name: string) => qb.withRecursive(name, VSql.empty), name: "withRecursive" },
        ])("$name should throw if the provided name is empty", ({ method }) => {
            let thrown: any;

            try {
                method("");
                throw new Error("never");
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });

        it.each([
            { method: (columns: string[]) => qb.with("test", VSql.empty, columns), name: "with" },
            { method: (columns: string[]) => qb.withRecursive("test", VSql.empty, columns), name: "withRecursive" },
        ])("$name should throw if some provided column is empty", ({ method }) => {
            let thrown: any;

            try {
                method(["id", "", "name"]);
                throw new Error("never");
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });

        it.each([
            {
                method: (columns: string[]) =>
                    qb
                        .from("user")
                        .with("test", new VSRawQueryBuilder(db, adapter, logger).select("*").from("order"), columns),
                name: "with",
            },
            {
                method: (columns: string[]) =>
                    qb
                        .from("user")
                        .withRecursive(
                            "test",
                            new VSRawQueryBuilder(db, adapter, logger).select("*").from("order").toVSql(),
                            columns,
                        ),
                name: "withRecursive",
            },
        ])("$name should accept columns", ({ method, name }) => {
            const result = method(["id", "name"]).toSql();

            expect(result).toBe(
                `with${name === "withRecursive" ? " recursive" : ""} test (id, name) as (select * from order) select * from user`,
            );
        });
    });

    describe("innerJoin/leftJoin/rightJoin/fullJoin", () => {
        it.each([
            {
                method: () => qb.select("u.id", "p.name").from("user", "u").innerJoin("post", "p", "p.user_id = u.id"),
                name: "inner",
            },
            {
                method: () => qb.select("u.id", "p.name").from("user", "u").leftJoin("post", "p", "p.user_id = u.id"),
                name: "left",
            },
            {
                method: () => qb.select("u.id", "p.name").from("user", "u").rightJoin("post", "p", "p.user_id = u.id"),
                name: "right",
            },
            {
                method: () => qb.select("u.id", "p.name").from("user", "u").fullJoin("post", "p", "p.user_id = u.id"),
                name: "full",
            },
        ] as const)("$name join should add the provided join", ({ method, name }) => {
            const result = method().toSql();

            expect(result).toBe(`select u.id, p.name from user u ${name} join post p on p.user_id = u.id`);
        });

        it.each([
            {
                method: (target: VSql) =>
                    qb.select("u.id", "p.name").from("user", "u").innerJoin(target, "p", "p.user_id = u.id"),
                name: "inner",
            },
            {
                method: (target: VSql) =>
                    qb.select("u.id", "p.name").from("user", "u").leftJoin(target, "p", "p.user_id = u.id"),
                name: "left",
            },
            {
                method: (target: VSql) =>
                    qb.select("u.id", "p.name").from("user", "u").rightJoin(target, "p", "p.user_id = u.id"),
                name: "right",
            },
            {
                method: (target: VSql) =>
                    qb.select("u.id", "p.name").from("user", "u").fullJoin(target, "p", "p.user_id = u.id"),
                name: "full",
            },
        ] as const)("$name should accept a VSql as target", ({ method, name }) => {
            const result = method(VSql.sql`post`).toSql();

            expect(result).toBe(`select u.id, p.name from user u ${name} join post p on p.user_id = u.id`);
        });

        it.each([
            {
                method: () => qb.select("u.id", "p.name").from("user", "u").innerJoin("", "p", "p.user_id = u.id"),
                name: "inner",
            },
            {
                method: () => qb.select("u.id", "p.name").from("user", "u").leftJoin("", "p", "p.user_id = u.id"),
                name: "left",
            },
            {
                method: () => qb.select("u.id", "p.name").from("user", "u").rightJoin("", "p", "p.user_id = u.id"),
                name: "right",
            },
            {
                method: () => qb.select("u.id", "p.name").from("user", "u").fullJoin("", "p", "p.user_id = u.id"),
                name: "full",
            },
        ] as const)("$name should throw if the provided target is empty", ({ method }) => {
            let thrown: any;

            try {
                method();
                throw new Error("never");
            } catch (err) {
                thrown = err;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });

        it.each([
            {
                method: () => qb.select("u.id", "p.name").from("user", "u").innerJoin("post", "", "p.user_id = u.id"),
                name: "inner",
            },
            {
                method: () => qb.select("u.id", "p.name").from("user", "u").leftJoin("post", "", "p.user_id = u.id"),
                name: "left",
            },
            {
                method: () => qb.select("u.id", "p.name").from("user", "u").rightJoin("post", "", "p.user_id = u.id"),
                name: "right",
            },
            {
                method: () => qb.select("u.id", "p.name").from("user", "u").fullJoin("post", "", "p.user_id = u.id"),
                name: "full",
            },
        ] as const)("$name should throw if the provided alias is empty", ({ method }) => {
            let thrown: any;

            try {
                method();
                throw new Error("never");
            } catch (err) {
                thrown = err;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });

        it.each([
            {
                method: () => qb.select("u.id", "p.name").from("user", "u").innerJoin("post", "p", ""),
                name: "inner",
            },
            {
                method: () => qb.select("u.id", "p.name").from("user", "u").leftJoin("post", "p", ""),
                name: "left",
            },
            {
                method: () => qb.select("u.id", "p.name").from("user", "u").rightJoin("post", "p", ""),
                name: "right",
            },
            {
                method: () => qb.select("u.id", "p.name").from("user", "u").fullJoin("post", "p", ""),
                name: "full",
            },
        ] as const)("$name should throw if the provided 'on' is empty", ({ method }) => {
            let thrown: any;

            try {
                method();
                throw new Error("never");
            } catch (err) {
                thrown = err;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });
    });

    describe("setDb", () => {
        it("should replace the instance's db", () => {
            const db2 = { db: 234 };

            vi.spyOn(logger, "logDebug").mockReturnValue(undefined);

            qb.setDb(db2);

            expect((qb as any).db).toBe(db2);
        });

        it("should call the adapter with the provided db", async () => {
            const db2 = { db: 234 };

            vi.spyOn(logger, "logDebug").mockReturnValue(undefined);
            vi.spyOn(adapter, "query").mockResolvedValue([]);

            await qb.from("user").setDb(db2).execute();

            expect((qb as any).db).toBe(db2);

            expect(adapter.query).toHaveBeenCalledWith(expect.any(String), { args: [], db: db2, modifying: false });
        });

        it("should return the adapter's instance", () => {
            const db2 = { db: 234 };

            const result = qb.setDb(db2);

            expect(result).toBe(qb);
        });
    });

    describe("clone", () => {
        it("should return a clone of the qb", () => {
            vi.spyOn(logger, "logDebug").mockReturnValue(undefined);

            const qb2 = qb.select("id", "name", "age").from("user").limit(10).offset(2).where("active = true").clone();

            expect(qb2).not.toBe(qb);
            expect(qb.toSql()).toEqual(qb2.toSql());
        });

        it("a change in a clone should not change the original instance", () => {
            const qb2 = qb.select("id", "name", "age").from("user").limit(10).offset(2).where("active = true").clone();
            qb2.from("person").limit(40);

            const qb3 = qb2.clone().select("id");

            expect(qb2).not.toBe(qb);
            expect(qb2).not.toBe(qb3);
            expect(qb.toSql()).not.toEqual(qb2.toSql());
            expect(qb2.toSql()).not.toEqual(qb3.toSql());
        });
    });

    describe("toSql", () => {
        it("should return a SQL based on the provided args", () => {
            const result = qb
                .select("id", "name", "age")
                .from("user")
                .limit(10)
                .offset(2)
                .where("active = true")
                .toSql();

            expect(result).toBe("select id, name, age from user where (active = true) limit ?1 offset ?2");
        });

        it("should place the placeholders based on the adapter's GetPlaceholderFn", () => {
            adapter.getPlaceholder = getSqlitePlaceholder;

            const result = qb
                .select("id", "name", "age")
                .from("user")
                .limit(10)
                .offset(2)
                .where("active = true")
                .toSql();

            expect(result).toBe("select id, name, age from user where (active = true) limit ? offset ?");
        });

        it("should throw VSRepoError if the 'from' was not provided", () => {
            let thrown: any;

            try {
                qb.select("id", "name", "age").limit(10).offset(2).where("active = true").toSql();
            } catch (err) {
                thrown = err;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });
    });

    describe("toVSql", () => {
        it("should return a VSql", () => {
            const result = qb
                .select("id", "name", "age")
                .from("user")
                .limit(10)
                .offset(2)
                .where("active = true")
                .toVSql();

            expect(result).toBeInstanceOf(VSql);
            expect(result.compile()).toEqual({
                query: "select id, name, age from user where (active = true) limit ?1 offset ?2",
                args: [10, 2],
            });
        });

        it("should throw VSRepoError if the 'from' was not provided", () => {
            let thrown: any;

            try {
                qb.select("id", "name", "age").limit(10).offset(2).where("active = true").toVSql();
            } catch (err) {
                thrown = err;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.QUERY_BUILDER);
        });
    });

    describe("adapterOptions", () => {
        const adapterOptions = { timeout: 10 };

        it("should forward adapterOptions to adapter.query when executing", async () => {
            vi.spyOn(adapter, "query").mockResolvedValue([]);
            vi.spyOn(logger, "logDebug").mockReturnValue(undefined);

            await qb.from("user").adapterOptions(adapterOptions).execute();

            expect(adapter.query).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ adapterOptions }));
        });

        it("should keep the adapterOptions in the clone without sharing later changes with the original", async () => {
            vi.spyOn(adapter, "query").mockResolvedValue([]);
            vi.spyOn(logger, "logDebug").mockReturnValue(undefined);

            const qb2 = qb.from("user").adapterOptions({ a: 1 }).clone();
            qb2.adapterOptions({ a: 2 });

            await qb.execute();
            await qb2.execute();

            expect(adapter.query).toHaveBeenNthCalledWith(
                1,
                expect.any(String),
                expect.objectContaining({ adapterOptions: { a: 1 } }),
            );
            expect(adapter.query).toHaveBeenNthCalledWith(
                2,
                expect.any(String),
                expect.objectContaining({ adapterOptions: { a: 2 } }),
            );
        });
    });

    describe("execute", () => {
        it("should run a query with the provided args", async () => {
            const resolved = [{ a: 1 }, { b: 2 }];

            vi.spyOn(adapter, "query").mockResolvedValue(resolved);
            vi.spyOn(logger, "logDebug").mockReturnValue(undefined);

            const result = await qb
                .select("id", "name", "age")
                .from("user")
                .limit(10)
                .offset(2)
                .where("active = true")
                .execute();

            const text = "select id, name, age from user where (active = true) limit ?1 offset ?2";
            const args = [10, 2];

            expect(logger.logDebug).toHaveBeenCalledWith(expect.stringContaining("execute"), {
                query: text,
                args,
            });
            expect(adapter.query).toHaveBeenCalledWith(text, { args, db, modifying: false });
            expect(result).toBe(resolved);
        });

        it("should propagate the adapter's error", async () => {
            vi.spyOn(adapter, "query").mockRejectedValue(
                new VSRepoAdapterError("some error", AdapterErrorCode.UNKNOWN, null),
            );
            vi.spyOn(logger, "logDebug").mockReturnValue(undefined);

            await expect(
                qb.select("id", "name", "age").from("user").limit(10).offset(2).where("active = true").execute(),
            ).rejects.toThrow(VSRepoAdapterError);

            const text = "select id, name, age from user where (active = true) limit ?1 offset ?2";
            const args = [10, 2];

            expect(logger.logDebug).toHaveBeenCalledWith(expect.stringContaining("execute"), {
                query: text,
                args,
            });
            expect(adapter.query).toHaveBeenCalledWith(text, { args, db, modifying: false });
        });

        it("should throw if no from was provided", async () => {
            const resolved = [{ a: 1 }, { b: 2 }];

            vi.spyOn(adapter, "query").mockRejectedValue(resolved);
            vi.spyOn(logger, "logDebug").mockReturnValue(undefined);

            await expect(
                qb.select("id", "name", "age").limit(10).offset(2).where("active = true").execute(),
            ).rejects.toThrow(VSRepoError);

            expect(logger.logDebug).not.toHaveBeenCalled();
            expect(adapter.query).not.toHaveBeenCalled();
        });
    });
});
