const choices = document.querySelector(".themes");
const game = document.querySelector("#game");
const descriptions = {
  Paper: "Paper theme with a cream Sudoku board and a wide keypad",
  Sage: "Sage theme with a green Sudoku board and single-row keypad",
  Midnight: "Midnight theme with a navy Sudoku board and pencil marks"
};
choices.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  const name = button.dataset.name;
  document.documentElement.dataset.theme = name.toLowerCase();
  game.src = "assets/" + name + ".png";
  game.alt = descriptions[name];
  for (const option of choices.children) {
    option.setAttribute("aria-pressed", String(option === button));
  }
});
choices.hidden = false;
