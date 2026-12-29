import { VSRepoError } from "../../errors/VSRepoError.js";
import { VSRepoErrorType } from "../enums/vsrepo-error-type.enum.js";
import { VSql } from "./vs-sql.util.js";

/** Comments (`-- ...` and `/* ... *\/`), string literals and double-quoted identifiers, whichever starts first. */
const SKIPPED_PATTERN = /--[^\r\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:""|[^"])*"/g;

export class VSPlaceholdersParser {
    /**
     * Parses a raw SQL string written with VSRepository's positional placeholders (`?1`, `?2`, ...; 1-based)
     * into a `VSql` fragment. An index may repeat (each occurrence becomes its own parameter), and a `?N`
     * inside single quotes (string literal), double quotes (identifier) or a comment is left untouched. The quotes
     * of a specific database (`\'`, backticks, `[...]`, `$$...$$`) aren't recognized.
     *
     * @throws VSRepoError If a placeholder references an index outside `args`, or if one is inside quotes in a query that
     * also has an unpaired quote, since it was probably hidden by it.
     *
     * @internal
     */
    static parse(query: string, args: readonly unknown[] = []): VSql {
        const placeholderPattern = /\?(\d+)/g;

        // Blank out the comments and everything inside quotes (a doubled quote
        // escapes it, per standard SQL) so a `?N` written as literal text inside
        // them is never mistaken for a placeholder, and a quote inside a comment or
        // inside quotes of the other kind doesn't open a literal. Whitespace is
        // preserved and every non-whitespace char is replaced 1:1 by a space, so
        // `match.index` still lines up with the original `query` when slicing the chunks.
        let quoted: string | undefined;

        const masked = query.replace(SKIPPED_PATTERN, skipped => {
            if (skipped.startsWith("'") || skipped.startsWith('"')) quoted ??= /\?\d+/.exec(skipped)?.[0];

            return skipped.replace(/\S/g, " ");
        });

        // The quotes left are unpaired: the pairs may be wrong, and the `?N` between them be a placeholder
        const unpaired = /['"]/.exec(masked)?.[0];

        if (quoted && unpaired) {
            throw new VSRepoError(
                `Ambiguous 'vsPlaceholders' reference '${quoted}' in query — it is inside quotes, but the query has an unpaired ${unpaired}, ` +
                    `so it may be a placeholder. Use a 'VSql' fragment if the query is correct`,
                VSRepoErrorType.VS_PLACEHOLDERS,
            );
        }

        const chunks: string[] = [];
        const values: unknown[] = [];

        let lastIndex = 0;
        let match: RegExpExecArray | null;

        while ((match = placeholderPattern.exec(masked)) !== null) {
            const position = Number(match[1]);

            if (!Number.isInteger(position) || position < 1 || position > args.length) {
                const reason =
                    args.length === 0
                        ? "no arguments were provided in 'args'"
                        : `expected a number between 1 and ${args.length} (the length of 'args')`;

                throw new VSRepoError(
                    `Invalid 'vsPlaceholders' reference '?${match[1]}' in query — ${reason}`,
                    VSRepoErrorType.VS_PLACEHOLDERS,
                );
            }

            chunks.push(query.slice(lastIndex, match.index));
            values.push(args[position - 1]);
            lastIndex = match.index + match[0].length;
        }

        chunks.push(query.slice(lastIndex));

        return VSql.create(chunks, values);
    }
}
