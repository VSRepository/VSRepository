import { VSRepoOrmTypes } from "../../types/vsrepo/vsrepo-orm-types.type.js";
import { DbArg } from "./db-arg.util.js";
import { withDb } from "./with-db.util.js";

describe("withDb", () => {
    it("should return an instance of DbArg with the provided 'db'", () => {
        const db = { database: 1000 };

        const result = withDb(db);

        expect(result).toBeInstanceOf(DbArg);
        expect(result.getDb()).toBe(db);
    });

    it("should accept an undefined 'db', also with typed ORM types", () => {
        type OrmTypes = { dbClient: { query: string }; dbTransaction: { tx: string } };
        const tx: OrmTypes["dbTransaction"] | undefined = undefined;

        const result = withDb<OrmTypes & VSRepoOrmTypes>(tx);

        expect(result).toBeInstanceOf(DbArg);
        expect(result.getDb()).toBeUndefined();
    });
});
