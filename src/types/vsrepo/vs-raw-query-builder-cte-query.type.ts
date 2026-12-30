import { VSRawQueryBuilder } from "../../internal/utils/vs-raw-query-builder.util.js";
import { VSql } from "../../internal/utils/vs-sql.util.js";

/**
 * A CTE body, or the subquery of an `exists`: a `VSql` fragment, a builder, or a function that receives a sub-builder.
 *
 * @publicApi
 */
export type VSRawQueryBuilderCteQuery =
    VSql | VSRawQueryBuilder | ((cte: VSRawQueryBuilder) => VSRawQueryBuilder | VSql);
