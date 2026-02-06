# Demo

O repo tem uma demo simples (`demo/`) que carrega um spec JSON e toca os frames num `<canvas>`.

## Rodando localmente

1) Build da lib (atualiza `dist/`):

```bash
npm run build
```

2) Sirva `demo/` com um servidor estático (abrir via `file://` normalmente quebra `fetch`):

```bash
cd demo
python -m http.server 5173
```

3) Abra:
- `http://localhost:5173/`

## Modos de entrada

- Presets: usa `demo/specs/*.json` (tipicamente gerados pelo `tucoopy`)
- URL: carrega um `spec.json` arbitrário
- Colar: cola um JSON cru

## Builder de jogo (sidebar)

O builder é um UI de conveniência para jogos pequenos:
- escolher `n_players` (2–4)
- editar `v(S)` para cada coalizão
- clicar **Load game**

O JSON gerado é propositalmente mínimo (`game` + `schema_version`). Quando `series` está vazio, o parser gera uma série estática automaticamente.
