# JS vs Python

Este projeto é dividido por design:

- `tucoopy` (Python): computações pesadas (LP/otimização, diagnósticos, `n` grande)
- `@tucoopjs/core` (JS/TS): rendering + interação (principalmente `n<=4`) e apresentação do que veio em `analysis`

O contrato JSON Ã© a fronteira: Python produz `AnimationSpec`, JS consome.
