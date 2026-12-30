<a id="top"></a>

[🇺🇸 English](./raw-query-builder.md) | 🇧🇷 Você está lendo a versão em português

[← Voltar ao índice](./README.pt-BR.md)

# Raw query builder

`createRawQueryBuilder(db?)` retorna um SQL builder fluente, agnóstico de ORM para queries **`SELECT`** escritas à mão. Está disponível em toda instância de `VSRepository` e passa pelo mesmo adapter que os demais métodos:

```typescript
import { VSql } from "vsrepo";

const rows = await invoiceRepository
    .createRawQueryBuilder()
    .select("i.id", "i.total", "u.name")
    .from("invoice", "i")
    .innerJoin("user", "u", "u.id = i.user_id")
    .where(VSql.sql`u.active = ${true}`)
    .andWhere("i.deleted_at is null")
    .groupBy("i.id", "u.name")
    .having(VSql.sql`count(*) > ${1}`)
    .orderBy("i.total", "desc")
    .limit(20)
    .offset(0)
    .execute<{ id: string; total: number; name: string }[]>();
```

Nada chega ao banco até que [`execute()`](#executando-a-query) seja chamado. O builder é **mutável**: cada chamada encadeada altera a própria instância e a retorna, então use [`clone()`](#reutilizando-e-clonando-um-builder) para derivar variações de uma base comum.

`toSql()`/`execute()` compilam a query através do `getPlaceholder()` do adapter — o mesmo mecanismo do [`VSql`](./query-methods.pt-BR.md#fragmentos-parametrizados-com-vsql) — então os placeholders seguem a sintaxe nativa do seu banco. O SQL gerado usa palavras-chave em minúsculas (`select`, `from`, `where`, ...).

## Construindo a query

Toda cláusula aceita uma string crua e confiável (um identificador para `select`/`from`/`groupBy`/`orderBy`, ou uma condição simples para `on`/`where`/`having`, passada como está — nunca passe input do usuário) ou um fragmento [`VSql`](./query-methods.pt-BR.md#fragmentos-parametrizados-com-vsql) para qualquer coisa parametrizada ou com alias. Condições também podem ser [agrupadas](#agrupando-condições-com-vsbrackets):

| Método                                                                 | Descrição                                                                                                                                                                                                                          |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `select(...columns)`                                                   | Colunas/expressões a selecionar, substituindo qualquer `select` anterior. Sem argumentos equivale a `SELECT *`.                                                                                                                    |
| `selectDistinct(...columns)`                                           | O mesmo que `select`, mas adiciona `DISTINCT`. Exige ao menos uma coluna — caso contrário lança um `VSRepoError`. Chamar `select()` depois desliga o `DISTINCT` de novo.                                                           |
| `from(target, alias?)`                                                 | O alvo do `FROM`, substituindo qualquer um anterior. Veja [Subqueries](#subqueries).                                                                                                                                               |
| `innerJoin/leftJoin/rightJoin/fullJoin(target, alias, on)`             | Adiciona um join. `target` aceita os mesmos valores que `from()`; `on` aceita os mesmos valores que `where()`.                                                                                                                     |
| `where(condition)` / `andWhere(condition)`                             | Adiciona uma condição `WHERE`. A primeira chamada define o filtro; toda `where`/`andWhere` seguinte é combinada com `AND`, cada uma entre parênteses. `condition` também pode ser um [grupo](#agrupando-condições-com-vsbrackets). |
| `orWhere(condition)`                                                   | Combina `condition` com `OR` ao filtro `WHERE` existente.                                                                                                                                                                          |
| `groupBy(...columns)`                                                  | Adiciona colunas ao `GROUP BY`. Cada chamada acumula.                                                                                                                                                                              |
| `having(condition)` / `andHaving(condition)` / `orHaving(condition)`   | Mesma semântica `AND`/`OR` de `where`/`andWhere`/`orWhere`, para `HAVING`.                                                                                                                                                         |
| `orderBy(column, direction?)` / `orderBy(orders)`                      | Adiciona colunas ao `ORDER BY`. Passe uma coluna com uma direção `"asc"`/`"desc"` opcional, ou uma lista de tuplas `[column, direction]` para ordenar por várias de uma vez. Cada chamada acumula.                                 |
| `limit(limit)`                                                         | Número máximo de linhas. Deve ser um inteiro não-negativo.                                                                                                                                                                         |
| `offset(offset)`                                                       | Número de linhas a pular. Deve ser um inteiro não-negativo.                                                                                                                                                                        |
| `with(name, query, columns?)` / `withRecursive(name, query, columns?)` | Adiciona um `WITH` (CTE). Veja [CTEs com `with()`/`withRecursive()`](#ctes-com-withwithrecursive).                                                                                                                                 |

## Agrupando condições com `VSBrackets`

`where`, `having` (e suas variantes `and`/`or`) e o `on` dos joins também aceitam um grupo de condições, compilado entre parênteses: uma função que recebe um `VSBrackets` vazio e retorna o que será usado, ou uma instância dele, que pode ser reutilizada em várias queries:

```typescript
// where (u.active = true) and ((u.name = $1) or (u.email = $2))
qb.where("u.active = true").andWhere(b => b.where(VSql.sql`u.name = ${term}`).orWhere(VSql.sql`u.email = ${term}`));

// O mesmo, com uma instância
const search = new VSBrackets().where(VSql.sql`u.name = ${term}`).orWhere(VSql.sql`u.email = ${term}`);

qb.where("u.active = true").andWhere(search);
```

| Método                                     | Descrição                                                                                                                                    |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `where(condition)` / `andWhere(condition)` | Adiciona uma condição, combinada com `AND` às anteriores. Aceita os mesmos valores que o do builder, então grupos podem ser aninhados.       |
| `orWhere(condition)`                       | Adiciona uma condição, combinada com `OR` às anteriores.                                                                                     |
| `not(condition)`                           | Adiciona uma condição negada, combinada com `AND` às anteriores.                                                                             |
| `exists(subquery)`                         | Adiciona um `EXISTS`, combinado com `AND` às anteriores. Aceita um builder, uma função de subquery ou um `VSql` ([Subqueries](#subqueries)). |
| `toVSql()`                                 | Compila o grupo em um `VSql`, sem os parênteses externos.                                                                                    |

```typescript
// where (u.active = true) and ((not ((u.role = 'admin') or (u.role = 'owner'))))
qb.where("u.active = true").andWhere(b => b.not(n => n.where("u.role = 'admin'").orWhere("u.role = 'owner'")));

// where ((exists (select 1 from invoice i where (i.user_id = u.id))))
qb.where(b => b.exists(sub => sub.select("1").from("invoice", "i").where("i.user_id = u.id")));

// not exists
qb.where(b => b.not(n => n.exists(sub => sub.select("1").from("invoice", "i").where("i.user_id = u.id"))));
```

- Para combinar um `not` ou um `exists` com `OR`, aninhe: `b.where(...).orWhere(n => n.not(...))`. Eles alteram o grupo e o retornam, então `b.orWhere(b.not(...))` adicionaria o grupo a ele mesmo, e lança.
- Cada condição é compilada quando é adicionada: alterar um `VSBrackets` depois não afeta as queries em que ele já foi adicionado.
- Um grupo vazio lança um `VSRepoError`. Se todas as condições dele forem opcionais, só adicione o grupo quando houver ao menos uma.
- O `exists` não aceita uma função em um grupo criado com `new VSBrackets()`, que não tem um sub-builder para passar a ela. Passe um builder ou um `VSql` no lugar.

## Subqueries

`from()` e todo `join()` aceitam, além de um nome de tabela cru ou um fragmento `VSql`, outro `VSRawQueryBuilder` (compilado inline e envolvido em parênteses) ou uma **função de subquery** — `sub => sub.select(...)...` — que recebe um builder novo compartilhando o `db`/adapter/logger deste, então você não precisa chamar `createRawQueryBuilder()` de novo pra ela:

```typescript
// Builder de subquery passado diretamente
const recentInvoices = invoiceRepository
    .createRawQueryBuilder()
    .select("*")
    .from("invoice")
    .where(VSql.sql`created_at > now() - interval '7 days'`);

const perUser = await invoiceRepository
    .createRawQueryBuilder()
    .select("user_id", VSql.sql`count(*) AS total`)
    .from(recentInvoices)
    .groupBy("user_id")
    .execute();

// Função de subquery, inline
const qb = userRepository
    .createRawQueryBuilder()
    .select("u.id")
    .from("user", "u")
    .innerJoin(sub => sub.select("user_id").from("invoice").groupBy("user_id"), "i", VSql.sql`i.user_id = u.id`);
```

Uma subquery também pode ser inserida diretamente num fragmento `VSql` em qualquer lugar — mais comumente dentro de um `WHERE ... IN (...)` — via [`toVSql()`](#executando-a-query):

```typescript
const usersWithInvoices = await userRepository
    .createRawQueryBuilder()
    .select("*")
    .from("user")
    .where(VSql.sql`id IN (${invoiceRepository.createRawQueryBuilder().select("user_id").from("invoice").toVSql()})`)
    .execute();
```

## CTEs com `with()`/`withRecursive()`

`with(name, query, columns?)` adiciona um `WITH` (common table expression) que qualquer `from()`/`join()`/subquery posterior no mesmo builder pode referenciar por `name`, como se fosse uma tabela normal. Cada chamada adiciona uma CTE; chame de novo para adicionar mais — todas ficam listadas sob um único `WITH`, na ordem em que foram adicionadas. `query` aceita os mesmos valores que uma [subquery](#subqueries) (um `VSRawQueryBuilder`, uma função de subquery, ou um fragmento `VSql`), e `columns` é uma lista explícita e opcional de colunas, renderizada como `name(col1, col2) AS (...)`:

```typescript
const rows = await invoiceRepository
    .createRawQueryBuilder()
    .with("big_spenders", qb => qb.select("user_id").from("invoice").groupBy("user_id").having("sum(total) > 1000"))
    .select("u.*")
    .from("user", "u")
    .innerJoin("big_spenders", "bs", "bs.user_id = u.id")
    .execute();
```

`withRecursive(name, query, columns?)` é o mesmo, mas marca a cláusula `WITH` inteira como `RECURSIVE` — exigido pelo padrão SQL para uma CTE que referencia a si mesma no próprio corpo. Como um builder de `SELECT` único não consegue expressar um `UNION`, o corpo recursivo geralmente é um fragmento `VSql`:

```typescript
const orgChart = await employeeRepository
    .createRawQueryBuilder()
    .withRecursive(
        "subordinates",
        VSql.sql`
            SELECT id, manager_id, 1 AS depth FROM employee WHERE id = ${managerId}
            UNION ALL
            SELECT e.id, e.manager_id, s.depth + 1 FROM employee e
            INNER JOIN subordinates s ON e.manager_id = s.id
        `,
        ["id", "manager_id", "depth"],
    )
    .select("*")
    .from("subordinates")
    .orderBy("depth")
    .execute();
```

Uma única CTE recursiva já é suficiente para tornar a cláusula inteira `WITH RECURSIVE`, mesmo combinada com outras, não-recursivas, adicionadas via `with()`.

## Executando a query

| Método         | Retorna      | Descrição                                                                                                                                                                                                                                                                                 |
| -------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `toVSql()`     | `VSql`       | Compila todas as cláusulas em um único fragmento `VSql`, na ordem `WITH` → `SELECT` → `FROM` → `JOIN`s → `WHERE` → `GROUP BY` → `HAVING` → `ORDER BY` → `LIMIT` → `OFFSET`. Nada é executado — insira o resultado em outro fragmento como subquery, ou passe para `VSRepository.query()`. |
| `toSql()`      | `string`     | Compila para uma string SQL simples, renderizada com a sintaxe de placeholder do próprio adapter (`$1`, `$2`, ... ou `?`). Os valores **não** são interpolados — use `toVSql()` (`.compile()`) se também precisar deles.                                                                  |
| `execute<T>()` | `Promise<T>` | Compila e executa a query através do adapter, retornando o que `adapter.query()` resolver para esse SQL (normalmente as linhas encontradas). `T` tem default `any`.                                                                                                                       |

`toVSql()` lança um `VSRepoError` se nenhum alvo de `from()` foi definido (`select()` sozinho tem default `SELECT *`, então nunca é o que está faltando). `toSql()` e `execute()` chamam o `toVSql()`, então lançam pelo mesmo motivo.

## Transações e `setDb()`

`createRawQueryBuilder(db?)` aceita o client ou transaction em que rodar. Como nada é executado até `execute()` ser chamado, também dá pra montar a query primeiro e escolher onde ela roda depois com `setDb()`:

```typescript
const qb = invoiceRepository.createRawQueryBuilder().select("*").from("invoice");

await invoiceRepository.transaction(async tx => {
    return qb.setDb(tx).execute(); // roda dentro da transação
});
```

`setDb()` retorna o próprio builder, então pode ser encadeado (`qb.setDb(tx).execute()`). Ele também é útil junto com `clone()` para rodar a mesma query contra outro client sem alterar o builder original.

## Options específicas do ORM com `adapterOptions()`

`adapterOptions(options)` define options específicas do ORM que são repassadas intactas ao `adapter.query()` quando o `execute()` roda, e que o `clone()` mantém. O que ele aceita depende do adapter que você usa (veja [`adapterOptions`](./base-methods.pt-BR.md#adapteroptions)).

```typescript
await invoiceRepository
    .createRawQueryBuilder()
    .select("*")
    .from("invoice")
    .adapterOptions({ timeoutMs: 5_000 })
    .execute();
```

## Reutilizando e clonando um builder

`clone()` retorna um builder independente com as mesmas cláusulas (incluindo CTEs) e o mesmo `db`. Mudanças feitas em um deles depois não afetam o outro:

```typescript
const base = userRepository
    .createRawQueryBuilder()
    .select("id")
    .from("user")
    .where(VSql.sql`active = ${true}`);

const withAdmins = await base.clone().andWhere("is_admin = true").execute();
const withMinAge = await base
    .clone()
    .andWhere(VSql.sql`age > ${18}`)
    .execute();
```

## Validação e erros

Os argumentos são validados assim que passados a um método encadeado, não quando a query roda. Um argumento inválido lança um `VSRepoError` com `type: VSRepoErrorType.QUERY_BUILDER`, cuja mensagem começa com o argumento problemático, e deixa o builder inalterado. `limit` e `offset` devem ser inteiros não-negativos. Toda string crua aceita como identificador, condição, alias ou nome/coluna de CTE (diferente de um fragmento `VSql`) deve ser não-vazia/não-em-branco — uma vazia, do contrário, compilaria silenciosamente em SQL quebrado (uma vírgula sobrando, um `WHERE ()` vazio, ...) em vez de falhar onde você a chamou:

- Colunas de `select`/`groupBy`/`orderBy`, e condições de `where`/`andWhere`/`orWhere`/`having`/`andHaving`/`orHaving`/`on`, quando passadas como string
- `alias` de `from`/join, quando informado
- `name` de `with`/`withRecursive`, e cada item de seu `columns` opcional

Isso é só uma checagem de presença — a biblioteca nunca faz parsing nem valida de qualquer outra forma o _conteúdo_ de uma string SQL crua.

```typescript
import { VSRepoError, VSRepoErrorType } from "vsrepo";

try {
    userRepository.createRawQueryBuilder().limit(-1);
} catch (error) {
    if (error instanceof VSRepoError && error.type === VSRepoErrorType.QUERY_BUILDER) {
        console.error(error.message);
    }
}
```

Erros lançados pelo adapter enquanto a query roda (ex.: `VSRepoAdapterError`) não são encapsulados — chegam até você sem alteração.

## Logs do raw query builder

O builder usa o logger do repository, então segue o mesmo `logLevel` (veja [Logging](./logging.pt-BR.md#logging)):

- Em `DEBUG`, registra, antes de `execute()` rodar, a query compilada e seus args. O `db` nunca é logado.

[⬆️ Voltar ao topo](#top)
