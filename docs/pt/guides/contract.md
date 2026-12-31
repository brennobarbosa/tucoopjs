# Contrato (JSON)

O renderer consome um documento JSON `AnimationSpec`.

## Onde olhar

- JSON Schema:
  - `schema/tucoop-animation.schema.json`
  - `schema/tucoop-game.schema.json`
- Tipos TypeScript:
  - `src/types.ts`
- Validação rápida (sem deps):
  - `@tucoopjs/core` (`parseAnimationSpec`)
- Validação completa por JSON Schema (precisa do `ajv`):
  - `@tucoopjs/core/validate`

## Convenções de `analysis`

Em geral, `analysis` é produzido pelo Python (`tucoopy`) ou computado no client para jogos pequenos.

- `analysis.solutions`: mapa de soluções pontuais:
  - `{ [solutionId]: { allocation: number[], meta?: object } }`
- `analysis.sets`: mapa de conjuntos para visualização:
  - conjuntos de vértices: `{ vertices: number[][] }`
  - nuvens de pontos: `{ points: number[][] }`

Kernel / pre-kernel não são poliedros em geral, então são representados como pontos amostrados:
- `analysis.sets.prekernel_set.points`
- `analysis.sets.kernel_set.points`

O formato é definido no repositório do [tucoopy](https://github.com/brennobarbosa/tucoopy). Os esquemas e os exemplos em `test/specs` são cópias: use `npm run sync:format` para atualizá-las. A integração contínua falha se elas estiverem desatualizadas.

## Versão

Toda especificação tem um campo `schema_version`. A versão atual é `0.2.0`, disponível em `SCHEMA_VERSION`. Um leitor aceita arquivos com a mesma versão principal e com versão menor igual ou anterior à sua, e recusa os demais com uma mensagem de erro.

- Campos opcionais novos aumentam a versão de correção. Os leitores ignoram os campos que não conhecem.
- Mudanças que leitores antigos não entenderiam aumentam a versão menor, enquanto o formato estiver na série `0.x`, ou a versão principal, depois disso.

O que mudou na `0.2.0`:

- `analysis.core` deixou de existir. Use `analysis.sets.core`.
- `analysis.meta.contract_version` deixou de existir. A única versão é `schema_version`.
- `schema_version`, coalizões repetidas e o valor da coalizão vazia agora são verificados na leitura.

## Regras que o esquema não expressa

- O jogador `i` corresponde ao bit `i` de `coalition_mask`: a coalizão do primeiro com o terceiro jogador tem máscara 5.
- Cada coalizão aparece no máximo uma vez. As que não aparecem valem 0, e a coalizão vazia deve valer 0.
- `player_labels` e todas as alocações têm uma entrada por jogador.
- Os quadros ficam em ordem crescente de `t`, em segundos.
- Em `analysis.sets`, uma lista vazia significa que o conjunto é vazio. Se o campo não aparece, o conjunto não foi calculado.
