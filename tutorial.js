// The HTML alone still provides the native player and direct download.
(() => {
  const section = document.querySelector("#how-to-play");
  const video = section.querySelector("video");
  const button = section.querySelector(".tutorial-player button");
  const backup = section.querySelector("a").href;
  const alternative = section.querySelector(".use-lesson");
  const lesson = section.querySelector(".walkthrough");
  if (!lesson) return; // Older cached HTML still has working native controls.
  const preferLesson = /CriOS\//i.test(navigator.userAgent);
  let timer, localURL, download, started = false;

  function walkthrough() {
    if (!lesson.hidden) return;
    clearTimeout(timer);
    download?.abort();
    const position = video.currentTime;
    video.pause();
    video.parentElement.hidden = true;
    video.removeAttribute("src");
    video.load();
    if (localURL) URL.revokeObjectURL(localURL);
    alternative.hidden = true;
    lesson.hidden = false;
    startLesson(lesson, position || 0);
    lesson.querySelector(".toggle").focus({preventScroll: true});
    lesson.scrollIntoView({block: "nearest"});
  }

  function show(label, busy = false) {
    button.querySelector("span").textContent = label;
    button.disabled = busy;
    button.hidden = false;
    video.controls = false;
    video.setAttribute("aria-hidden", "true");
  }

  function play() {
    if (!lesson.hidden) return;
    started = true;
    if (preferLesson) return walkthrough();
    if (video.error) return recover();
    show("Starting…", true);
    const src = video.src;
    timer = setTimeout(recover, 9000);
    video.play().catch(error => {
      if (!lesson.hidden || download || src !== video.src) return;
      if (error.name !== "NotAllowedError") return recover();
      clearTimeout(timer);
      show("Tap to play");
    });
  }

  async function recover() {
    clearTimeout(timer);
    if (!lesson.hidden || download) return;
    if (localURL) return walkthrough();
    video.pause();
    show("Loading smaller video…", true);
    download = new AbortController();
    const timeout = setTimeout(() => download.abort(), 30000);
    try {
      const response = await fetch(backup, {cache: "no-store", signal: download.signal});
      if (response.status !== 200 || !response.headers.get("content-type")?.startsWith("video/mp4")) {
        return walkthrough();
      }
      const data = await response.blob();
      if (!lesson.hidden) return;
      localURL = URL.createObjectURL(data);
      video.src = localURL;
      video.load();
    } catch {
      return walkthrough();
    } finally {
      clearTimeout(timeout);
      download = null;
    }
    play();
  }

  video.addEventListener("timeupdate", () => {
    if (!lesson.hidden || button.hidden || download || video.paused || video.currentTime <= 0) return;
    clearTimeout(timer);
    button.hidden = true;
    video.removeAttribute("aria-hidden");
    video.controls = true;
  });
  video.addEventListener("error", () => {
    if (started) recover();
  });
  if (!preferLesson) {
    video.preload = "metadata";
    alternative.hidden = false;
    alternative.addEventListener("click", walkthrough);
  }
  button.addEventListener("click", play);
  window.addEventListener("pagehide", event => {
    if (!event.persisted && localURL) URL.revokeObjectURL(localURL);
  });
  show(preferLesson ? "Play walkthrough" : "Play video");

  // A separate clock keeps captions and puzzle moves running even without audio.
  function startLesson(panel, position) {
    const {times, captions} = JSON.parse(document.querySelector("#lesson-data").textContent);
    const canvas = panel.querySelector("canvas");
    const context = canvas.getContext("2d");
    const caption = panel.querySelector(".caption");
    const toggle = panel.querySelector(".toggle");
    const sound = panel.querySelector(".sound");
    const slider = panel.querySelector("input");
    const elapsed = panel.querySelector(".elapsed");
    const duration = Number(slider.max);
    let interval, start, current, next, lastFrame = -1;
    let audio, voice, source, muted = false;

    // Only retain the current and following sheets. Each contains a 4 by 4 grid.
    function sheet(index) {
      const img = new Image();
      img.onload = draw;
      img.src = "../assets/lesson/" + index + ".webp";
      return {index, img};
    }

    function draw() {
      const frame = times.findLastIndex(t => t <= position);
      const index = Math.floor(frame / 16);
      if (current?.index !== index) {
        current = next?.index === index ? next : sheet(index);
        next = (index + 1) * 16 < times.length ? sheet(index + 1) : null;
      }
      const img = current.img;
      if (lastFrame === frame || !img.complete || !img.naturalWidth) return;
      context.drawImage(img, frame % 4 * 450, Math.floor(frame % 16 / 4) * 800,
                        450, 800, 0, 0, 450, 800);
      lastFrame = frame;
    }

    function render() {
      draw();
      const line = captions.find(([from, to]) => from <= position && position < to);
      const words = line?.[2] || "";
      if (caption.textContent !== words) caption.textContent = words;
      slider.value = position;
      const label = Math.floor(position / 60) + ":" + String(Math.floor(position % 60)).padStart(2, "0");
      if (elapsed.textContent !== label) {
        elapsed.textContent = label;
        slider.setAttribute("aria-valuetext", label + " of 1:31");
      }
    }

    function syncVoice() {
      source?.stop();
      source = null;
      if (!voice || muted || !interval || audio.state !== "running" || position >= voice.duration) return;
      source = audio.createBufferSource();
      source.buffer = voice;
      source.connect(audio.destination);
      source.start(0, position);
    }

    async function narration() {
      try {
        if (!audio) {
          audio = new AudioContext();
          audio.onstatechange = syncVoice;
          audio.resume().catch(() => { sound.hidden = true; });
          const response = await fetch("../assets/lesson/voice.mp3");
          if (!response.ok) throw new Error("Narration unavailable");
          voice = await audio.decodeAudioData(await response.arrayBuffer());
        } else if (audio.state !== "running") {
          await audio.resume();
        }
        syncVoice();
      } catch {
        sound.hidden = true;
      }
    }

    function pause() {
      clearInterval(interval);
      interval = null;
      toggle.textContent = position >= duration ? "Replay" : "Play";
      syncVoice();
    }

    function resume() {
      if (position >= duration) position = 0;
      start = performance.now() - position * 1000;
      toggle.textContent = "Pause";
      render();
      interval = setInterval(() => {
        position = Math.min(duration, (performance.now() - start) / 1000);
        render();
        if (position >= duration) pause();
      }, 80);
      if (!muted) narration();
    }

    slider.addEventListener("input", () => {
      position = Number(slider.value);
      start = performance.now() - position * 1000;
      render();
      if (!interval || position >= duration) pause();
      else syncVoice();
    });
    toggle.addEventListener("click", () => interval ? pause() : resume());
    sound.addEventListener("click", () => {
      muted = !muted;
      sound.textContent = muted ? "Sound" : "Mute";
      if (muted) syncVoice();
      else narration();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) pause();
    });
    window.addEventListener("pagehide", pause);
    resume();
  }
})();
