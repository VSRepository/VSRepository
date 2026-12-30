import { getSqlitePlaceholder } from "./placeholder-fns.util.js";
import { VSql } from "./vs-sql.util.js";
import { GetPlaceholderFn } from "../../types/utils/get-placeholder-fn.type.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import { VSRepoError } from "../../errors/VSRepoError.js";

describe("VSql", () => {
    describe("sql", () => {
        it("should return an instance of VSql", () => {
            const result = VSql.sql`select * from person`;

            expect(result).toBeInstanceOf(VSql);
        });

        it("should compile a fragment to a sql string with no args", () => {
            const fragment = VSql.sql`select * from person`;

            const result = fragment.compile();

            expect(result.query).toBe("select * from person");
            expect(result.args).toEqual([]);
        });

        it("should compile a fragment to a sql string with the provided arg", () => {
            const id = crypto.randomUUID();

            const fragment = VSql.sql`select * from person where id = ${id}`;

            const result = fragment.compile();

            expect(result.query).toBe("select * from person where id = ?1");
            expect(result.args).toEqual([id]);
        });

        it("should compile a fragment to a sql string with the provided multiple args", () => {
            const id = crypto.randomUUID();
            const name = "Joao";

            const fragment = VSql.sql`select * from person where id = ${id} and name = ${name}`;

            const result = fragment.compile();

            expect(result.query).toBe("select * from person where id = ?1 and name = ?2");
            expect(result.args).toEqual([id, name]);
        });

        it("should work with no-based placeholders", () => {
            const id = crypto.randomUUID();
            const name = "Joao";

            const fragment = VSql.sql`select * from person where id = ${id} and name = ${name}`;

            const result = fragment.compile(getSqlitePlaceholder);

            expect(result.query).toBe("select * from person where id = ? and name = ?");
            expect(result.args).toEqual([id, name]);
        });

        it("should work with any custom GetPlaceholderFn", () => {
            const someIdentifier = "LOL";
            const someBase = 0;
            const anyCustomFn: GetPlaceholderFn = index => `${someIdentifier}-${index + someBase}`;

            const id = crypto.randomUUID();
            const name = "Joao";

            const fragment = VSql.sql`select * from person where id = ${id} and name = ${name}`;

            const result = fragment.compile(anyCustomFn);

            expect(result.query).toBe(
                `select * from person where id = ${someIdentifier + "-" + someBase} and name = ${someIdentifier + "-" + (someBase + 1)}`,
            );
            expect(result.args).toEqual([id, name]);
        });

        it("should work with deep nested VSqls", () => {
            const id = crypto.randomUUID();
            const name = "Joao";
            const lastname = "Junior";
            const otherName = "Pedro";
            const date = new Date();
            const condition1 = VSql.sql`(id = ${id} and ${VSql.sql`name = ${name}`})`;
            const condition2 = VSql.sql`(${VSql.sql`lastname = ${lastname} and ${VSql.sql`age >= ${18}`}`} and ${VSql.sql`name <> ${otherName}`})`;

            const fragment = VSql.sql`select * from person where deleted_at = ${date} and (${condition1} or ${condition2}) and status = ${true}`;

            const result = fragment.compile();

            expect(result.query).toBe(
                "select * from person where deleted_at = ?1 and ((id = ?2 and name = ?3) or (lastname = ?4 and age >= ?5 and name <> ?6)) and status = ?7",
            );
            expect(result.args).toEqual([date, id, name, lastname, 18, otherName, true]);
        });

        it("should return an empty sql", () => {
            const result = VSql.sql``.compile();

            expect(result.query).toBe("");
            expect(result.args).toEqual([]);
        });

        it("should preserve falsy values as args", () => {
            const fragment = VSql.sql`where a = ${0} and b = ${false} and c = ${""} and d = ${null}`;

            const result = fragment.compile();

            expect(result.query).toBe("where a = ?1 and b = ?2 and c = ?3 and d = ?4");
            expect(result.args).toEqual([0, false, "", null]);
        });
    });

    describe("sql with an invalid escape sequence", () => {
        it.each<[string, () => VSql]>([
            ["the only chunk", () => VSql.sql`delete from t where name ~ '(.)\1'`],
            ["the first chunk", () => VSql.sql`update t set path = 'C:\users' where id = ${1}`],
            ["a middle chunk", () => VSql.sql`update t set a = ${1}, path = 'C:\users' where id = ${2}`],
            ["the last chunk", () => VSql.sql`update t set a = ${1} where path = 'C:\xyz'`],
        ])("should throw VSRepoError with type VSRepoErrorType.VSQL when it is in %s", (_chunk, build) => {
            let thrown: any;

            try {
                build();
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.VSQL);
        });

        it("should keep accepting valid escape sequences", () => {
            const result = VSql.sql`select '\\users'\nfrom t where id = ${1}`.compile();

            expect(result.query).toBe("select '\\users'\nfrom t where id = ?1");
            expect(result.args).toEqual([1]);
        });
    });

    describe("raw", () => {
        it("should compile an sql with no placeholders", () => {
            const id = crypto.randomUUID();

            const result = VSql.raw(id).compile();

            expect(result.query).toBe(id);
            expect(result.args).toEqual([]);
        });

        it("should be injected into a sql", () => {
            const table = "person";

            const fragment = VSql.sql`select * from ${VSql.raw(table)}`;

            const result = fragment.compile();

            expect(result.query).toBe(`select * from ${table}`);
            expect(result.args).toEqual([]);
        });

        it("should throw VSRepoError with type VSRepoErrorType.VSQL", () => {
            try {
                const _test = VSql.raw(1 as any);
                throw new Error("never");
            } catch (error: any) {
                expect(error).toBeInstanceOf(VSRepoError);
                expect(error.type).toBe(VSRepoErrorType.VSQL);
            }
        });
    });

    describe("empty", () => {
        it("should compile to an empty sql", () => {
            const result = VSql.empty.compile();

            expect(result.query).toBe("");
            expect(result.args).toEqual([]);
        });

        it("should not modify a sql", () => {
            const fragment = VSql.sql`select * from person where id = ${1}${VSql.empty}`;

            const result = fragment.compile();

            expect(result.query).toBe(`select * from person where id = ?1`);
            expect(result.args).toEqual([1]);
        });
    });

    describe("join", () => {
        it("should join the provided values", () => {
            const ids = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];

            const fragment = VSql.join(ids);

            const result = fragment.compile();

            expect(result.query).toBe("?1, ?2, ?3");
            expect(result.args).toEqual(ids);
        });

        it("should join the provided values and correctly used in an existing VSql", () => {
            const ids = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];

            const fragment = VSql.sql`select * from person where status = ${true} and id in (${VSql.join(ids)})`;

            const result = fragment.compile();

            expect(result.query).toBe("select * from person where status = ?1 and id in (?2, ?3, ?4)");
            expect(result.args).toEqual([true, ...ids]);
        });

        it("should join the provided values with the provided separator, prefix and sufix", () => {
            const id = crypto.randomUUID();

            const fragment = VSql.sql`select * from person where status = ${true} or ${VSql.join([VSql.sql`deleted_at is null`, VSql.sql`id = ${id}`], " and ", "(", ")")}`;

            const result = fragment.compile();

            expect(result.query).toBe("select * from person where status = ?1 or (deleted_at is null and id = ?2)");
            expect(result.args).toEqual([true, id]);
        });

        it("should refuse an empty array throwing VSRepoError with type VSRepoErrorType.VSQL", () => {
            try {
                const _test = VSql.join([]);
                throw new Error("never");
            } catch (error: any) {
                expect(error).toBeInstanceOf(VSRepoError);
                expect(error.type).toBe(VSRepoErrorType.VSQL);
            }
        });

        it("should refuse an invalid array throwing VSRepoError with type VSRepoErrorType.VSQL", () => {
            try {
                const _test = VSql.join(1 as any);
                throw new Error("never");
            } catch (error: any) {
                expect(error).toBeInstanceOf(VSRepoError);
                expect(error.type).toBe(VSRepoErrorType.VSQL);
            }
        });
    });

    describe("create", () => {
        it("should return an instance of VSql", () => {
            const instance = VSql.create(["select * from user where id = "], [1]);

            expect(instance).toBeInstanceOf(VSql);
        });

        it("should correctly compile a sql", () => {
            const instance = VSql.create(["select * from user where id = "], [1]);

            const result = instance.compile();

            expect(result.query).toBe("select * from user where id = ?1");
            expect(result.args).toEqual([1]);
        });

        it("should not throw an error but compile a problably wrong sql", () => {
            const instance = VSql.create(["select * from user where id = "], [1, 2, 3]);

            const result = instance.compile();

            expect(result.query).toBe("select * from user where id = ?1?2?3");
            expect(result.args).toEqual([1, 2, 3]);
        });
    });
});
