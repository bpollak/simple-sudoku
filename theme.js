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

const viewer = document.querySelector("#viewer");
if (viewer?.showModal) {
  const shot = viewer.querySelector("img");
  const title = document.querySelector("#shot-title");
  for (const link of document.querySelectorAll(".coach-shot")) {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      title.textContent = link.dataset.title;
      shot.alt = link.querySelector("img")?.alt ||
        "The Coach menu offers a nudge, a square explanation, a note check, a technique lesson and Ask Coach.";
      shot.src = link.href;
      viewer.showModal();
      viewer.scrollTop = 0;
    });
  }
  viewer.querySelector("button").addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", event => {
    if (event.target !== viewer) return;
    const rect = viewer.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) viewer.close();
  });
}
