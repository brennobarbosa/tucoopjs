# Demo

A página em `demo/` apresenta os [desenhos interativos](interactive.md), com uma história para cada ideia. Os textos acompanham os valores: mude um número no desenho, e a história muda também.

- duas pessoas e um acordo: BATNA e ZOPA, como nos cursos de negociação;
- três sócios e uma empresa: o núcleo e uma divisão que pode ser arrastada;
- o que cada um acrescenta: o valor de Shapley;
- o poder de três partidos em uma votação: o índice de Shapley–Shubik;
- por que um modelo de aprendizado de máquina deu uma resposta: a ideia do SHAP;
- uma herança que não cobre as dívidas, tirada do Talmude: o nucleolus;
- duplas cujo valor ninguém conhece: as divisões que são estáveis mesmo assim.

No fim, escolha um exemplo ou digite seus próprios valores. A página escreve o código que desenha o jogo e um link que o abre.

## Rodando localmente

```bash
npm run build
cd demo
python -m http.server 5173
```

Depois, abra `http://localhost:5173/`. A página precisa de um servidor, porque os navegadores não carregam módulos a partir de `file://`.

## Player

A página `player.html` carrega arquivos JSON gerados pelo tucoopy e os reproduz em um `<canvas>`.

### Modos de entrada

- Presets: usa `demo/specs/*.json` (tipicamente gerados pelo `tucoopy`)
- URL: carrega um `spec.json` arbitrário
- Colar: cola um JSON cru

### Builder de jogo (sidebar)

O builder é um UI de conveniência para jogos pequenos:
- escolher `n_players` (2–4)
- editar `v(S)` para cada coalizão
- clicar **Load game**

O JSON gerado é propositalmente mínimo (`game` + `schema_version`). Quando `series` está vazio, o parser gera uma série estática automaticamente.
