import { VSBrackets } from "../../internal/utils/vs-brackets.util.js";
import { VSql } from "../../internal/utils/vs-sql.util.js";

/**
 * A condition of the raw query builder: a raw string, a `VSql` fragment, a group of conditions (`VSBrackets`), or a
 * function that receives an empty group and returns the one to use.
 *
 * @publicApi
 */
export type VSRawQueryBuilderCondition = string | VSql | VSBrackets | ((brackets: VSBrackets) => VSBrackets);
