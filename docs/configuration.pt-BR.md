<a id="top"></a>

# Configuração

🇧🇷 Português | [🇺🇸 English](./configuration.md)

[← Voltar para o Sumário](./README.pt-BR.md)

## Config do construtor

`VSRepoConfig<Entity, PKType>`, passadas para `super(...)` dentro do construtor do seu repository:

| Option                   | Tipo                            | Descrição                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------ | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `adapter`                | `VSRepoAdapter<Entity>`         | **Obrigatória.** A instância do adapter que traduz as chamadas do repository em chamadas ao ORM/banco subjacente.                                                                                                                                                                                                                                                                                                                    |
| `pkName`                 | `KeysOfType<Entity, PKType>`    | Opcional. Nome do campo que representa a chave primária da entidade. Quando omitida, o repository usa o `getPkName()` do adapter. Se o adapter também não o implementar, o construtor lança um `VSRepoError`.                                                                                                                                                                                                                        |
| `defaultOrdering`        | `Ordering<Entity>`              | Opcional. Ordenação padrão aplicada automaticamente às queries que aceitam `order`, a menos que seja sobrescrita na chamada.                                                                                                                                                                                                                                                                                                         |
| `logLevel`               | `VSLogLevel`                    | Opcional. Severidade mínima impressa pelo logger interno. O padrão é `VSLogLevel.WARN`; use `VSLogLevel.NONE` para desativar os logs por completo.                                                                                                                                                                                                                                                                                   |
| `lazyDynamicMethods`     | `boolean`                       | Opcional. O padrão é `false`. Quando `true`, adia a resolução dos métodos `@DynamicMethod`/`@QueryMethod` — o próprio repository precisa chamar `resolveDynamicMethods()` manualmente depois. Veja [Resolução lazy dos métodos dinâmicos](./dynamic-methods.pt-BR.md#resolução-lazy-dos-métodos-dinâmicos).                                                                                                                          |
| `vsPlaceholders`         | `boolean`                       | Opcional. O padrão é `true`. Strings SQL cruas passadas para `query()` e `@QueryMethod` usam os placeholders próprios do VSRepository (`?1`, `?2`, ...) em vez da sintaxe nativa do seu adapter. Passe `false` para escrever a sintaxe nativa. Veja [Placeholders agnósticos com `vsPlaceholders`](./query-methods.pt-BR.md#placeholders-agnósticos-com-vsplaceholders).                                                             |
| `validateDynamicMethods` | `boolean \| "warn"`             | Opcional. O padrão é `true`. Valida os nomes de campos dos métodos dinâmicos com a entidade (via `getEntityFields()` do adapter) quando eles são resolvidos: `true` lança listando todos os problemas, `"warn"` apenas loga (mas, como o `true`, ainda lança se o adapter não implementar `getEntityFields()`) e `false` desabilita. Veja [Validação dos nomes de campos](./dynamic-methods.pt-BR.md#validação-dos-nomes-de-campos). |
| `mergeConfig`            | `MergeConfig<Entity>`           | Opcional. Configuração padrão usada pelo `merge()`/`combine()`, mesclada sobre a global; uma chamada pode sobrescrever partes dela com `options.mergeConfig`. Veja [Mesclando registros com `merge`](./base-methods.pt-BR.md#mesclando-registros-com-merge).                                                                                                                                                                         |
| `relationsConfig`        | `VSRepoRelationsConfig<Entity>` | Opcional. Comportamento padrão das relações da entidade quando são carregadas ou usadas como filtro, como esconder registros relacionados com soft-delete. Veja [Soft-delete nas relações carregadas](./soft-delete.pt-BR.md#soft-delete-nas-relações-carregadas).                                                                                                                                                                   |
| `registerEntity`         | `boolean`                       | Opcional. O padrão é `true`. Se este repository representa a sua entidade no contexto, para que outros repositories consigam aplicar o soft-delete a ela quando a carregam como relação. Veja [Entidades registradas](./soft-delete.pt-BR.md#entidades-registradas).                                                                                                                                                                 |
| `contextName`            | `string`                        | Opcional. Nome do contexto ao qual o repository pertence. O padrão é o contexto do adapter, ou o contexto padrão se ele não tiver um. Veja [Contextos](#contextos).                                                                                                                                                                                                                                                                  |

## Configuração global

`VSRepository.setGlobalConfig()` define padrões compartilhados por todos os repositories. A config de cada repository tem precedência, e só os repositories criados **depois** da chamada são afetados — então chame uma vez na inicialização, antes de instanciar qualquer repository:

```typescript
VSRepository.setGlobalConfig({
    logLevel: VSLogLevel.INFO,
    softDeleteField: "deletedAt",
    vsPlaceholders: true,
    validateDynamicMethods: true,
    lazyDynamicMethods: false,
    mergeConfig: { nullBehavior: "ignore" },
});
```

Cada chamada **substitui** por completo a configuração anterior do mesmo [contexto](#contextos), sem mesclar as duas: um campo que ficar de fora da segunda chamada volta ao padrão.

| Campo                    | Descrição                                                                                                                                                                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `softDeleteField`        | Campo de soft-delete usado pelo `@EnableSoftDelete()` quando ele não especifica um próprio.                                                                                                                                            |
| `logLevel`               | Padrão da option `logLevel`.                                                                                                                                                                                                           |
| `lazyDynamicMethods`     | Padrão da option `lazyDynamicMethods`.                                                                                                                                                                                                 |
| `vsPlaceholders`         | Padrão da option `vsPlaceholders`.                                                                                                                                                                                                     |
| `validateDynamicMethods` | Padrão da option `validateDynamicMethods`.                                                                                                                                                                                             |
| `mergeConfig`            | Padrão de `undefinedBehavior` e `nullBehavior` do `merge()`/`combine()`. As configs do repository e da chamada são mescladas sobre ele, veja [Mesclando registros com `merge`](./base-methods.pt-BR.md#mesclando-registros-com-merge). |

### Contextos

Cada contexto tem a sua própria configuração global e as suas próprias [entidades registradas](./soft-delete.pt-BR.md#entidades-registradas), então uma aplicação com vários bancos consegue mantê-los separados. Passe o nome do contexto como segundo argumento do `setGlobalConfig()` e defina o `contextName` dos repositories dele:

```typescript
VSRepository.setGlobalConfig({ softDeleteField: "deletedAt" }); // contexto padrão
VSRepository.setGlobalConfig({ softDeleteField: "removed_at" }, "analytics"); // contexto "analytics"

class EventRepository extends VSRepository<Event, string> {
    constructor() {
        super({ adapter, contextName: "analytics" });
    }
}
```

Os contextos não herdam uns dos outros: um repository de `"analytics"` ignora a configuração global do contexto padrão. O `contextName` pode ser omitido se o adapter já informar o contexto dele.

#### Redefinindo um contexto

A configuração global e as entidades registradas duram enquanto o processo existir. Se ele cria mais de uma aplicação, como em uma suíte de testes, chame o `resetContext()` antes de criar os repositories de cada uma, para que eles não herdem o que a anterior deixou:

```typescript
VSRepository.resetContext(); // contexto padrão
VSRepository.resetContext("analytics"); // contexto "analytics"
```

Os repositories que já existem não são afetados: eles mantêm o contexto em que foram criados.

[⬆️ Voltar ao topo](#top)
