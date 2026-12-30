import { SeeMode } from "../../types/utils/see-mode.type.js";
import { VSRepoWhere } from "../../types/vsrepo/vsrepo-where.type.js";

export class MergeWheresResolver<T> {
    constructor(private readonly softDeleteField?: string) {}

    resolve(see: SeeMode = "active", provided?: VSRepoWhere<T>): VSRepoWhere<T> {
        const where = { ...provided } as VSRepoWhere<T>;

        if (this.softDeleteField && see !== "all") {
            const visibility = { [this.softDeleteField]: see === "active" ? null : { not: null } } as VSRepoWhere<T>;
            const and = where.AND ?? [];

            where.AND = [...(Array.isArray(and) ? and : [and]), visibility];
        }

        return where;
    }
}
