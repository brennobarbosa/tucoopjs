# JS vs Python

This project is intentionally split:

- `tucoopy` (Python): heavy computation (LP/optimization, expensive diagnostics, large `n`)
- `@tucoopjs/core` (JS/TS): rendering + interaction (especially `n<=4`), and presenting precomputed results from `analysis`

The JSON contract is the shared boundary: Python produces `AnimationSpec`, JS consumes it.

