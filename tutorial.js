// Keep native playback with no script. A tap starts the stream synchronously on iOS.
(() => {
  const section = document.querySelector("#how-to-play");
  const video = section.querySelector("video");
  const button = section.querySelector("button");
  const backup = section.querySelector("a").href;
  let timer, localURL, downloading = false, retry = false;

  function show(label, busy = false) {
    button.querySelector("span").textContent = label;
    button.disabled = busy;
    button.hidden = false;
    video.controls = false;
    video.setAttribute("aria-hidden", "true");
  }

  function play() {
    if (video.error || retry) return recover();
    show("Starting…", true);
    timer = setTimeout(recover, 9000);
    video.play().catch(error => {
      if (error.name === "AbortError" || downloading) return;
      if (error.name !== "NotAllowedError") return recover();
      clearTimeout(timer);
      show("Tap to play");
    });
  }

  // Use a different encode and one ordinary GET, bypassing failed media range requests.
  async function recover() {
    clearTimeout(timer);
    if (downloading) return;
    video.pause();
    retry = true;
    if (localURL) {
      URL.revokeObjectURL(localURL);
      localURL = null;
      show("Retry video");
      return;
    }
    downloading = true;
    show("Loading smaller video…", true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(backup, {cache: "no-store", signal: controller.signal});
      if (response.status !== 200 || !response.headers.get("content-type")?.startsWith("video/mp4")) {
        throw new Error("Missing tutorial");
      }
      localURL = URL.createObjectURL(await response.blob());
      retry = false;
      video.src = localURL;
      video.load();
    } catch {
      show("Retry video");
      return;
    } finally {
      clearTimeout(timeout);
      downloading = false;
    }
    play();
  }

  // WebKit can show a Pause control before the first frame advances.
  video.addEventListener("timeupdate", () => {
    if (button.hidden || downloading || video.paused || video.currentTime <= 0) return;
    clearTimeout(timer);
    button.hidden = true;
    video.removeAttribute("aria-hidden");
    video.controls = true;
  });
  video.addEventListener("error", () => {
    if (button.disabled || button.hidden) recover();
  });
  button.addEventListener("click", play);
  window.addEventListener("pagehide", event => {
    if (!event.persisted && localURL) URL.revokeObjectURL(localURL);
  });
  show("Play video");
})();
