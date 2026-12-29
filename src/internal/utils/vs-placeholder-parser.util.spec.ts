import { VSRepoError } from "../../errors/VSRepoError.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import { getSqlitePlaceholder } from "./placeholder-fns.util.js";
import { VSPlaceholdersParser } from "./vs-placeholder-parser.util.js";
import { VSql } from "./vs-sql.util.js";

describe("VSPlaceholdersParser", () => {
    describe("parse", () => {
        it("should return a VSql", () => {
            const result = VSPlaceholdersParser.parse("select * from person where id = ?1", [2]);

            expect(result).toBeInstanceOf(VSql);
        });

        it("should correctly find the placeholders", () => {
            const result = VSPlaceholdersParser.parse("select * from person where id = ?1", [2]);

            expect(result.compile(getSqlitePlaceholder)).toEqual({
                query: "select * from person where id = ?",
                args: [2],
            });
        });

        it("should not throw if the query has no placeholders", () => {
            const result = VSPlaceholdersParser.parse("select * from person");

            expect(result.compile(getSqlitePlaceholder)).toEqual({
                query: "select * from person",
                args: [],
            });
        });

        it("should not indentify a placeholder if it's on a string literal", () => {
            const result = VSPlaceholdersParser.parse(
                "select * from person where id = ?1 and descricao = 'hello ?2 person'",
                [1],
            );

            expect(result.compile(getSqlitePlaceholder)).toEqual({
                query: "select * from person where id = ? and descricao = 'hello ?2 person'",
                args: [1],
            });
        });

        it.each<[string, string, string]>([
            ["an apostrophe", `"owner's id" = ?1 and note <> 'n3'`, `"owner's id" = ? and note <> 'n3'`],
            ["a ?N", `"is ?2" = ?1`, `"is ?2" = ?`],
            ["an escaped quote", `"a ""?2"" b" = ?1`, `"a ""?2"" b" = ?`],
            [
                "single quotes around it",
                `note = '5" ?2' and id = ?1 and size <> '6"'`,
                `note = '5" ?2' and id = ? and size <> '6"'`,
            ],
        ])("should skip the double quotes with %s", (_, where, expected) => {
            const result = VSPlaceholdersParser.parse(`select * from person where ${where}`, [1]);

            expect(result.compile(getSqlitePlaceholder)).toEqual({
                query: `select * from person where ${expected}`,
                args: [1],
            });
        });

        it("should keep the value of each placeholder after an identifier with an apostrophe", () => {
            const result = VSPlaceholdersParser.parse(
                `delete from t where status = ?2 and "owner's id" = 1 and tenant = ?1 and note <> 'n3'`,
                [7, 3],
            );

            expect(result.compile(getSqlitePlaceholder)).toEqual({
                query: `delete from t where status = ? and "owner's id" = 1 and tenant = ? and note <> 'n3'`,
                args: [3, 7],
            });
        });

        it.each<[string, string, string]>([
            [
                "an apostrophe in a line comment",
                "id = ?1 -- don't\n and age = ?2 and note <> 'n3'",
                "id = ? -- don't\n and age = ? and note <> 'n3'",
            ],
            [
                "an apostrophe in a block comment",
                "id = ?1 /* don't\n do it */ and age = ?2 and note <> 'n3'",
                "id = ? /* don't\n do it */ and age = ? and note <> 'n3'",
            ],
            [
                "a double quote in a comment",
                `id = ?1 -- 5" pipe\n and age = ?2 and "note" <> 'n3'`,
                `id = ? -- 5" pipe\n and age = ? and "note" <> 'n3'`,
            ],
            [
                "quotes in more than one comment",
                "id = ?1 -- don't\n and age = ?2 -- can't",
                "id = ? -- don't\n and age = ? -- can't",
            ],
            ["a ?N in the comments", "id = ?1 -- ?3\n /* ?4 */ and age = ?2", "id = ? -- ?3\n /* ?4 */ and age = ?"],
            ["a comment that ends with \\r\\n", "id = ?1 -- don't\r\n and age = ?2", "id = ? -- don't\r\n and age = ?"],
            [
                "the comment marks in a literal",
                "id = ?1 and note = '-- /*' and age = ?2",
                "id = ? and note = '-- /*' and age = ?",
            ],
            ["a minus and a division", "id = ?1 - 1 / 2 * 3 and age = ?2", "id = ? - 1 / 2 * 3 and age = ?"],
        ])("should skip the comments, with %s", (_, where, expected) => {
            const result = VSPlaceholdersParser.parse(`select * from person where ${where}`, [1, 20]);

            expect(result.compile(getSqlitePlaceholder)).toEqual({
                query: `select * from person where ${expected}`,
                args: [1, 20],
            });
        });

        it.each([
            "[owner's id] = 1 and tenant = ?1 and note <> 'n3'",
            "`owner's id` = 1 and tenant = ?1 and note <> 'n3'",
            "note = 'it\\'s' and tenant = ?1 and note <> 'it\\'s' and id = 'a",
            `a = 5" and tenant = ?1 and "b" = 1`,
        ])("should throw when an unpaired quote may have hidden a placeholder: %s", where => {
            let thrown: any;

            try {
                VSPlaceholdersParser.parse(`select * from t where ${where}`, [7]);
            } catch (error) {
                thrown = error;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.VS_PLACEHOLDERS);
            expect(thrown.message).toContain("Ambiguous 'vsPlaceholders' reference '?1'");
        });

        it.each(["note = 'it\\'s' and id = ?1", "note = $$it's$$ and id = ?1", "[owner's id] = ?1"])(
            "should accept an unpaired quote that doesn't hide a placeholder: %s",
            where => {
                const result = VSPlaceholdersParser.parse(`select * from t where ${where}`, [7]);

                expect(result.compile(getSqlitePlaceholder)).toEqual({
                    query: `select * from t where ${where.replace("?1", "?")}`,
                    args: [7],
                });
            },
        );

        it("should respect the '' escape", () => {
            const result = VSPlaceholdersParser.parse(
                "select * from person where id = ?1 and descricao = 'hello ?2 person''s'",
                [1],
            );

            expect(result.compile(getSqlitePlaceholder)).toEqual({
                query: "select * from person where id = ? and descricao = 'hello ?2 person''s'",
                args: [1],
            });
        });

        it("should throw if no args were provided", () => {
            let thrown: any;

            try {
                VSPlaceholdersParser.parse("select * from person where id = ?1", []);
            } catch (err) {
                thrown = err;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.VS_PLACEHOLDERS);
        });

        it("should throw if the position is lower than 1", () => {
            let thrown: any;

            try {
                VSPlaceholdersParser.parse("select * from person where id = ?0", [2]);
            } catch (err) {
                thrown = err;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.VS_PLACEHOLDERS);
        });

        it("should throw if an invalid position was provided", () => {
            let thrown: any;

            try {
                VSPlaceholdersParser.parse("select * from person where id = ?2", [2]);
            } catch (err) {
                thrown = err;
            }

            expect(thrown).toBeInstanceOf(VSRepoError);
            expect(thrown.type).toBe(VSRepoErrorType.VS_PLACEHOLDERS);
        });

        it("should allow repeat positions", () => {
            const result = VSPlaceholdersParser.parse("select * from person where id = ?1 and id in (?1)", [2]);

            expect(result.compile(getSqlitePlaceholder)).toEqual({
                query: "select * from person where id = ? and id in (?)",
                args: [2, 2],
            });
        });

        it("should correctly find the placeholders too", () => {
            const result = VSPlaceholdersParser.parse("select * from person where id = ?2 and active = ?1", [true, 2]);

            expect(result.compile(getSqlitePlaceholder)).toEqual({
                query: "select * from person where id = ? and active = ?",
                args: [2, true],
            });
        });
    });
});
