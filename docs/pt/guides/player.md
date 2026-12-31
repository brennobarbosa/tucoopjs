# Player

A página `player.html` carrega arquivos JSON gerados pelo tucoopy e os reproduz em um `<canvas>`.

## Rodando localmente

```bash
npm run build
python -m http.server 5173 -d demo
```

Depois, abra `http://localhost:5173/player.html`.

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
