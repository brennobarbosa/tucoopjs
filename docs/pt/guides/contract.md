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
- Validação completa por JSON Schema (só Node):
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
