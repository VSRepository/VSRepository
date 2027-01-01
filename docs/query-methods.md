<a id="top"></a>

🇺🇸 English | [🇧🇷 Português](./query-methods.pt-BR.md)

[← Back to the table of contents](./README.md)

# Query methods (raw SQL)

`@QueryMethod` executes a raw SQL statement through the adapter's `query()` method. Use placeholders for the values passed as arguments — never interpolate values directly into the SQL string.

There are three ways to write values in a raw query:

- **VSRepository's own agnostic placeholders** (the default) — plain strings use `?1`, `?2`, ... (1-based, Spring Data JPA style) regardless of the database behind the adapter. See [Agnostic placeholders with `vsPlaceholders`](#agnostic-placeholders-with-vsplaceholders).
- **Your adapter's native placeholder syntax** — set `vsPlaceholders: false` and write the database's own style yourself: `$1`, `$2`, ... for PostgreSQL, `?` for MySQL/SQLite. Check your adapter's documentation for the exact syntax.
- **`VSql` fragments** — build the query as a composable fragment with the `VSql.sql` tagged template and pass it straight to `query()`; values are parameterized automatically. See [Parameterized fragments with `VSql`](#parameterized-fragments-with-vsql).

```typescript
class UserRepository extends VSRepository<User, string> {
    @QueryMethod('SELECT * FROM "user" WHERE email = ?1')
    declare findByEmailRaw: (email: string, db?: DbArg) => Promise<User[]>;

    @QueryMethod('UPDATE "user" SET active = true WHERE id = ?1', { modifying: true })
    declare activateUser: (id: string, db?: DbArg) => Promise<number>;

    // Only one row is ever expected here, so `singleResult` collapses the
    // array into a single object (or `null` when no row matches).
    @QueryMethod('SELECT * FROM "user" WHERE id = ?1 LIMIT 1', { singleResult: true })
    declare findByIdRaw: (id: string, db?: DbArg) => Promise<User | null>;
}
```

| Option         | Type      | Default | Description                                                                                                                                                                                                                                     |
| -------------- | --------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `modifying`    | `boolean` | `false` | When `true`, the SQL is run as a modifying statement (`INSERT`/`UPDATE`/`DELETE`) and the method resolves to the number of affected rows. When `false`, runs as a read query and resolves to the declared return type.                          |
| `singleResult` | `boolean` | `false` | When `true`, collapses an array result into its first element (`null` if empty), so you can declare the return type as a single object instead of an array. Has no effect on non-array results (e.g. a `modifying` query's affected-row count). |

Query methods are inherited by subclasses just like dynamic methods — see [Inheriting from another repository](./dynamic-methods.md#inheriting-from-another-repository).

## Arguments and transactions

A `@QueryMethod` receives its placeholder values as plain **positional arguments**, in the order of `?1`, `?2`, ...:

```typescript
class UserRepository extends VSRepository<User, string> {
    @QueryMethod('SELECT * FROM "user" WHERE email = ?1 AND "userType" = ?2')
    declare findByEmailAndType: (email: string, userType: string, db?: DbArg) => Promise<User[]>;
}

const admins = await userRepository.findByEmailAndType("joao@email.com", "admin");
```

To run the query against a specific client or transaction instead of the repository's default one, pass `withDb(tx)` as the trailing argument — it wraps `tx` in a `DbArg`, which the resolver recognizes with `instanceof`, so it's never confused with a regular positional argument even if that argument happens to be an object. Declare `db?: DbArg` as the last parameter to type it:

```typescript
await userRepository.transaction(async tx => {
    await userRepository.findByEmailAndType("joao@email.com", "admin", withDb(tx));
});
```

`withDb(undefined)` runs on the default client, so a method that receives an optional transaction can always pass `withDb(tx)`. Don't pass a bare `undefined` in its place.

This applies only to `@QueryMethod`-declared fields. `query()` keeps its own `{ args, db? }` options object.

## Ad-hoc raw queries with `query()`

For one-off raw SQL that doesn't warrant declaring a `@QueryMethod` on the repository class, call `query()` directly — it's available on every `VSRepository` instance and uses the adapter's `query()` under the hood:

```typescript
const users = await userRepository.query<User[]>('SELECT * FROM "user" WHERE email = ?1', {
    args: ["maria@email.com"],
});

const affectedRows = await userRepository.query<number>('UPDATE "user" SET active = true WHERE id = ?1', {
    args: ["123"],
    modifying: true,
});

// Only one row is ever expected here, so `singleResult` collapses the
// array into a single object (or `null` when no row matches).
const user = await userRepository.query<User | null>('SELECT * FROM "user" WHERE id = ?1 LIMIT 1', {
    args: ["123"],
    singleResult: true,
});
```

The second overload accepts a `VSql` fragment (see [Parameterized fragments with `VSql`](#parameterized-fragments-with-vsql)) — let the fragment bring its own parameterized values instead of passing `args`:

```typescript
const users = await userRepository.query<User[]>(
    VSql.sql`SELECT * FROM "user" WHERE email = ${"maria@email.com"} AND active = ${true}`,
);

const affectedRows = await userRepository.query<number>(VSql.sql`UPDATE "user" SET active = true WHERE id = ${"123"}`, {
    modifying: true,
});
```

| Option         | Type                            | Default                     | Description                                                                                                                                                                                                                                                                                                       |
| -------------- | ------------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `args`         | `any[]`                         | `undefined`                 | Positional parameters injected into the SQL placeholders — `?1`, `?2`, ... by default, or your database's native syntax when `vsPlaceholders` is `false` (see below). Never interpolate values directly into the SQL string. Not accepted when `sql` is a `VSql` fragment — its values are already parameterized. |
| `db`           | `ClientOrTransaction<OrmTypes>` | Repository's default client | Database client or transaction to run this query in.                                                                                                                                                                                                                                                              |
| `modifying`    | `boolean`                       | `false`                     | When `true`, returns the number of affected rows.                                                                                                                                                                                                                                                                 |
| `singleResult` | `boolean`                       | `false`                     | When `true`, collapses an array result into its first element (`null` if empty). Has no effect on non-array results (e.g. a `modifying` query's affected-row count).                                                                                                                                              |

Just like base and dynamic methods, `query()` accepts `db` in `options` to participate in a `transaction()` block.

## Agnostic placeholders with `vsPlaceholders`

Raw SQL strings passed to `query()` and `@QueryMethod` don't depend on the placeholder dialect of your adapter/database: they use VSRepository's own agnostic, positional placeholders — `?1`, `?2`, ... (1-based, Spring Data JPA style). This is the default (`vsPlaceholders: true`); set it to `false` in the [constructor config](./configuration.md#constructor-config) — or globally with `VSRepository.setGlobalConfig()` — to write your database's native syntax instead.

```typescript
class UserRepository extends VSRepository<User, string> {
    @QueryMethod('SELECT * FROM "user" WHERE email = ?1 AND active = ?2')
    declare findByEmailAndActive: (email: string, active: boolean) => Promise<User[]>;
}

const users = await userRepository.query<User[]>('SELECT * FROM "user" WHERE email = ?1', {
    args: ["maria@email.com"],
});
```

> [!NOTE]
>
> - The same index may appear more than once (`?1 ... ?1`) to reuse the same argument — each occurrence becomes its own placeholder/value pair in the compiled output.
> - A `?N` inside a single-quoted string literal (e.g. `SELECT ... WHERE note = 'use ?1 literally'`) or a double-quoted identifier (e.g. `"is ?1"`), or a comment (`-- ...` or `/* ... */`), is **not** treated as a placeholder — it is passed through to the SQL untouched and consumes no `args` entry. Standard SQL escapes are respected, so `''` inside a literal does not end it (`'it''s ?1'` is fully skipped), and neither does `""` inside double quotes. Edge cases:
>     - There is no escape mechanism **outside** them: if a query needs literal `?` + digits text in an unquoted context, build that part with a `VSql` fragment instead.
>     - Matching only triggers on `?` immediately followed by a digit, so operators like PostgreSQL's `?` (JSONB key existence), `?|` and `?&` are unaffected.
> - `?1` is compiled through the adapter's `getPlaceholder()`.
> - This is independent of `VSql` fragments: a `VSql` passed to `query()` always compiles through `getPlaceholder()`, whatever this option says.

> [!WARNING]
> Only `'...'`, `"..."`, `-- ...` and `/* ... */` are recognized. The syntax that only some databases have is read as plain SQL, so an unpaired quote in it is taken as the start of a literal, which hides the `?N` up to the next quote:
>
> - quotes escaped with a backslash (`'it\'s'`): use `'it''s'` instead;
> - names in backticks or brackets (`[owner's id]`), and PostgreSQL's `$$...$$`;
> - MySQL's `#` comments, and nested block comments.
>
> When there is a `?N` inside quotes and an unpaired quote is left, a `VSRepoError` is thrown. That doesn't cover every case: with an even number of these quotes, the hidden `?N` reaches the database as is, and its value isn't sent. Most databases reject the query, but SQLite also has `?1` as native syntax: the query can run **with the value of another parameter**, without any error. Use a `VSql` fragment when you need any of the cases above: it isn't parsed.
>
> In MySQL, `5--?1` is the subtraction of a negative number, but here `--` always starts a comment, and the `?1` would be ignored. Separate the signs with a space: `5 - -?1`.

## Parameterized fragments with `VSql`

`VSql` is an ORM-agnostic, composable SQL fragment that compiles down to whatever placeholder syntax your adapter declares via `getPlaceholder()` — instead of assuming one. A `VSql` never touches the database by itself: build one and pass it straight to `VSRepository.query()`, which compiles and executes it.

Values interpolated with `${...}` are **always** sent as bound parameters — never inlined into the SQL text — so fragments are safe from SQL injection by construction:

```typescript
import { VSql } from "vsrepo";

const fragment = VSql.sql`SELECT * FROM "user" WHERE email = ${email}`;
const users = await userRepository.query<User[]>(fragment);
```

### `VSql.sql` — tagged template

Every interpolated `${value}` becomes a parameter, except another `VSql` fragment, which is spliced in (its own text merged into the current one, its own parameters appended in order):

```typescript
const condition = VSql.sql`AND active = ${true}`;
const fragment = VSql.sql`
    SELECT * FROM "user" WHERE 1=1 ${condition}
`;
```

### `VSql.raw` — trusted identifiers

Inserts `text` into the query **as-is, unparameterized** — for identifiers (table/column names) or SQL keywords that can't be bound as a parameter. `text` is never escaped or validated: **only pass trusted, non-user-controlled input**.

```typescript
const table = VSql.raw('"user"');
const fragment = VSql.sql`SELECT * FROM ${table} WHERE active = ${true}`;
```

### `VSql.join` — parameterized lists

Joins `values` into a single fragment, separated by `separator` (default `", "`), wrapped by optional `prefix`/`suffix`. Each element is either a parameter value or a nested `VSql` fragment. Most commonly used to build an `IN (...)` list:

```typescript
const ids = ["user-1", "user-2", "user-3"];

// compiles to WHERE id IN ($1, $2, $3)
const fragment = VSql.sql`SELECT * FROM "user" WHERE id IN (${VSql.join(ids)})`;
```

### `VSql.empty` — conditional fragments

Contributes no text and no parameters — the "nothing" branch when conditionally composing a fragment:

```typescript
const onlyActive = true;

// compiles to AND active = $1 when onlyActive, and to nothing otherwise
const filter = onlyActive ? VSql.sql`AND active = ${true}` : VSql.empty;
```

### Composing fragments

Fragments compose freely — nest them as deep as you want, and the placeholder numbering stays correct. A realistic query combining everything above:

```typescript
const onlyActive = true;
const ids = ["user-1", "user-2", "user-3"];

const filter = onlyActive ? VSql.sql`AND active = ${true}` : VSql.empty;

const fragment = VSql.sql`
    SELECT * FROM ${VSql.raw('"user"')}
    WHERE id IN (${VSql.join(ids)})
    ${filter}
`;

const users = await userRepository.query<User[]>(fragment);
```

> [!NOTE]
>
> - A `VSql` fragment is compiled through the adapter's `getPlaceholder()` (so it uses your database's native syntax, whatever `vsPlaceholders` says). The other options of `query()` (`modifying`, `singleResult`, `db`) keep working normally.
> - Values interpolated via `${...}` (including `join` elements) always become parameters; only `VSql.raw` inserts text as-is. If you can't rule out user input for a table/column name, validate it against a static allowlist before hand — `raw` gives you no protection.

[⬆️ Back to top](#top)
