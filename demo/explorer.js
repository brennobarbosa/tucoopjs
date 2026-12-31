import { draw, drawNucleolus, drawShapley, parseGame } from "./dist/index.js";

/** The function that draws each view. */
const views = { explore: draw, shapley: drawShapley, nucleolus: drawNucleolus };

const texts = {
  en: {
    title: "How should we split what we earn together?",
    lead: "Say what each group is worth, drag the split, and see who would rather leave.",
    explore: "Explore splits",
    shapley: "Shapley value step by step",
    nucleolus: "Nucleolus step by step",
    examples: "Examples:",
    use: "Use it in your page",
    useText: "One line draws the game. This code has the values that are on the screen.",
    share: "Copy a link to this game",
    copied: "Link copied.",
    failed: "Copy the address of this page.",
    player: "Player for results computed with tucoopy",
    other: "Português",
    story: {
      gas: ["Pipeline", "Three companies share a pipeline. Each pair could build a smaller one."],
      talmud: [
        "Talmud",
        "An estate of 200 has to pay debts of 100, 200 and 300. The nucleolus is the division given in the Talmud: 50, 75 and 75.",
      ],
      gloves: ["Gloves", "Ana has a left glove, Bia and Caio have a right one each, and only pairs can be sold."],
      majority: ["Majority", "Any two players get everything, so in every split some pair gains by leaving."],
    },
  },
  pt: {
    title: "Como dividir o que ganhamos juntos?",
    lead: "Diga quanto vale cada grupo, arraste a divisão e veja quem prefere sair.",
    explore: "Explorar divisões",
    shapley: "Shapley passo a passo",
    nucleolus: "Nucleolus passo a passo",
    examples: "Exemplos:",
    use: "Use na sua página",
    useText: "Uma linha desenha o jogo. Este código já tem os valores que estão na tela.",
    share: "Copiar link deste jogo",
    copied: "Link copiado.",
    failed: "Copie o endereço desta página.",
    player: "Player para resultados calculados com o tucoopy",
    other: "English",
    story: {
      gas: ["Gasoduto", "Três empresas dividem um gasoduto. Cada dupla poderia construir um menor."],
      talmud: [
        "Talmude",
        "Um patrimônio de 200 precisa pagar dívidas de 100, 200 e 300. O nucleolus é a divisão que está no Talmude: 50, 75 e 75.",
      ],
      gloves: ["Luvas", "Ana tem uma luva esquerda, Bia e Caio têm uma direita cada, e só dá para vender o par."],
      majority: [
        "Maioria",
        "Quaisquer dois jogadores ficam com tudo, então em toda divisão alguma dupla ganha saindo.",
      ],
    },
  },
};
const games = {
  gas: { "Ana,Bia": 70, "Ana,Caio": 50, "Bia,Caio": 30, "Ana,Bia,Caio": 100 },
  talmud: { "Bia,Caio": 100, "Ana,Bia,Caio": 200 },
  gloves: { "Ana,Bia": 1, "Ana,Caio": 1, "Ana,Bia,Caio": 1 },
  majority: { "Ana,Bia": 1, "Ana,Caio": 1, "Bia,Caio": 1, "Ana,Bia,Caio": 1 },
};

const $ = (id) => document.getElementById(id);
const players = ["Ana", "Bia", "Caio"];
const hash = new URLSearchParams(location.hash.slice(1));
const state = {
  lang: hash.get("lang") ?? (navigator.language.toLowerCase().startsWith("pt") ? "pt" : "en"),
  view: Object.hasOwn(views, hash.get("view")) ? hash.get("view") : "explore",
  example: "gas",
  game: { players, v: games.gas },
};
if (!(state.lang in texts)) state.lang = "en";
if (hash.has("game")) {
  try {
    const shared = JSON.parse(hash.get("game"));
    if (parseGame(shared).players.length === 3) Object.assign(state, { game: shared, example: null });
  } catch (error) {
    console.warn("The game in the link could not be read:", error);
  }
}

let drawing = null;

/** The game as someone would write it: coalitions worth 0 are left out. */
function written(game) {
  const v = {};
  game.values.forEach((value, mask) => {
    if (value) v[game.players.filter((_, i) => mask & (1 << i)).join(",")] = Number(value.toPrecision(12));
  });
  return { players: [...game.players], v };
}

function update() {
  const call = views[state.view].name;
  const lines = Object.entries(state.game.v).map(([k, x]) => `    ${JSON.stringify(k)}: ${x},`);
  $("code").textContent =
    `import { ${call} } from "tucoopjs";\n\n${call}("#game", {\n  players: ${JSON.stringify(state.game.players)},\n  v: {\n${lines.join("\n")}\n  },\n});`;
  const next = new URLSearchParams({ lang: state.lang, view: state.view, game: JSON.stringify(state.game) });
  history.replaceState(null, "", `#${next}`);
  $("shared").textContent = "";
}

function show() {
  const t = texts[state.lang];
  document.documentElement.lang = state.lang === "pt" ? "pt-BR" : "en";
  for (const el of document.querySelectorAll("[data-text]")) el.textContent = t[el.dataset.text];
  $("lang").textContent = t.other;
  for (const b of document.querySelectorAll("[data-view]"))
    b.setAttribute("aria-pressed", String(b.dataset.view === state.view));
  $("examples").replaceChildren(
    ...Object.keys(games).map((id) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = t.story[id][0];
      b.setAttribute("aria-pressed", String(id === state.example));
      b.addEventListener("click", () => {
        Object.assign(state, { example: id, game: { players, v: games[id] } });
        show();
      });
      return b;
    })
  );
  $("story").textContent = state.example ? t.story[state.example][1] : "";
  drawing?.destroy();
  drawing = views[state.view]("#game", state.game, {
    lang: state.lang,
    onChange: ({ game }) => {
      state.game = written(game);
      update();
    },
  });
  update();
}

for (const b of document.querySelectorAll("[data-view]")) {
  b.addEventListener("click", () => {
    state.view = b.dataset.view;
    show();
  });
}
$("lang").addEventListener("click", (e) => {
  e.preventDefault();
  state.lang = state.lang === "pt" ? "en" : "pt";
  show();
});
$("share").addEventListener("click", async () => {
  const t = texts[state.lang];
  try {
    await navigator.clipboard.writeText(location.href);
    $("shared").textContent = t.copied;
  } catch {
    $("shared").textContent = t.failed;
  }
});
show();
