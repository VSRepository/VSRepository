# Documentação

🇧🇷 Português | [🇺🇸 English](./README.md)

[← Voltar para o README principal](../README.pt-BR.md)

Guias detalhados para cada funcionalidade do VSRepository. Chegou agora? Comece pelos [Primeiros passos](./getting-started.pt-BR.md). Para uma visão geral e o status dos adapters, veja o [README principal](../README.pt-BR.md); para uma aplicação completa, veja o [VSRepoExample](https://github.com/VSRepository/VSRepoExample).

| Guia                                                            | Cobre                                                                                                                                                                          |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Primeiros passos](./getting-started.pt-BR.md)                  | De uma pasta vazia até um repository funcionando, passo a passo, com Prisma 7 ou MikroORM 7.                                                                                   |
| [Status dos adapters](./adapters.pt-BR.md)                      | Quais adapters de ORM existem hoje e o que "agnóstico de ORM por design" significa na prática.                                                                                 |
| [Métodos base](./base-methods.pt-BR.md)                         | Os métodos CRUD automáticos, `merge`, as options dos métodos e os métodos atômicos/de agregação (`increment`, `sum`, ...).                                                     |
| [Soft-delete](./soft-delete.pt-BR.md)                           | Soft-delete nativo (`@EnableSoftDelete`), a option `see`, e o soft-delete em relações carregadas e em filtros de relação.                                                      |
| [Configuração](./configuration.pt-BR.md)                        | Config do construtor, configuração global e contextos.                                                                                                                         |
| [`select` e `relations`](./select-and-relations.pt-BR.md)       | Seleção de campos e carregamento de relações ad-hoc em qualquer chamada, e o `InferMethodReturn` para estreitar o tipo de retorno de acordo.                                   |
| [Filtros (`where`)](./where.pt-BR.md)                           | Todos os operadores de filtro, `AND`/`OR`/`NOT`, filtros de relação, e como `null` e filtros vazios se comportam.                                                              |
| [Métodos dinâmicos](./dynamic-methods.pt-BR.md)                 | Métodos no estilo `findByEmail`, resolvidos a partir de um nome de método `declare`d: prefixos, filtros de campo, operadores lógicos, filtros de relação, ordenação/paginação. |
| [Query methods (SQL raw)](./query-methods.pt-BR.md)             | SQL raw via `@QueryMethod`, fragmentos parametrizados `VSql` e os placeholders agnósticos `?1`/`?2` (`vsPlaceholders`).                                                        |
| [Query builder](./query-builder.pt-BR.md)                       | A API fluente `createQueryBuilder()` para queries montadas em tempo de execução.                                                                                               |
| [Raw query builder](./raw-query-builder.pt-BR.md)               | A API fluente `createRawQueryBuilder()` para queries `SELECT` escritas à mão.                                                                                                  |
| [Transações](./transactions.pt-BR.md)                           | Rodando vários repositories na mesma transação nativa do ORM.                                                                                                                  |
| [Integração com NestJS](./nestjs.pt-BR.md)                      | O módulo `@vsrepo/nestjs`: registrar o adapter uma vez, injetar repositories, vários bancos e `@Transactional()`.                                                              |
| [Tipos utilitários](./utility-types.pt-BR.md)                   | Os tipos utilitários exportados (`InferMethodType`, `InferMethodReturn`, `KeysOfType`, ...) e onde cada um é usado.                                                            |
| [Escrevendo seu próprio adapter](./writing-an-adapter.pt-BR.md) | Do que um adapter é responsável, como implementar o contrato `VSRepoAdapter` para um novo ORM ou banco, e como publicá-lo.                                                     |
| [Tratamento de erros](./error-handling.pt-BR.md)                | `VSRepoError`, `VSRepoErrorType`, e `VSRepoAdapterError`/`AdapterErrorCode`.                                                                                                   |
| [Logging](./logging.pt-BR.md)                                   | `logLevel`, e o formato de log usado pelo repository e pelo query builder.                                                                                                     |
| [Migrando da v2 para a v3](./migrating-from-v2-to-v3.pt-BR.md)  | Tudo o que mudou entre a v2 e a v3 — métodos base, soft-delete, métodos dinâmicos, query methods, adapters e requisitos — como um checklist passo a passo.                     |
| [Migrando da v1 para a v2](./migrating-from-v1-to-v2.pt-BR.md)  | Tudo o que mudou entre a v1 e a v2 — API, config, sufixos renomeados, funcionalidades removidas — e um passo a passo de migração.                                              |
