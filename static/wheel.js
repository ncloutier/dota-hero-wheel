import { RANDOM_POOL_SIZES, prepareRoster, validatePools, randomIndex, makePool } from "./pools.mjs";
import { boundariesPassed, unlockAudio, playClick } from "./click.mjs";

(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const TOP = -Math.PI / 2;
  const SIZE = 1000;
  const CENTER = SIZE / 2;
  const RADIUS = 468;
  const palette = [
    ["#713e42", "#925052"],
    ["#345b50", "#477963"],
    ["#38536f", "#466d93"],
    ["#594864", "#775989"],
  ];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const normalize = angle => ((angle % TAU) + TAU) % TAU;
  const images = new Map();
  let current = null;

  function getIcon(hero) {
    if (!images.has(hero.icon)) {
      const img = new Image();
      img.referrerPolicy = "no-referrer";
      const asset = { img, loaded: false, failed: false };
      img.onload = () => {
        asset.loaded = true;
        if (current && !current.spinning) draw(current);
      };
      img.onerror = () => {
        asset.failed = true;
        if (current && !current.spinning) draw(current);
      };
      images.set(hero.icon, asset);
      img.src = hero.icon;
    }
    return images.get(hero.icon);
  }

  let roster = [];
  let themedPools = {};

  function populateSelect() {
    const select = document.getElementById("pool-size");
    for (const size of RANDOM_POOL_SIZES) {
      select.add(new Option(`${size} random heroes`, size));
    }
    const group = document.createElement("optgroup");
    group.label = "Themed pools";
    for (const [key, config] of Object.entries(themedPools)) {
      group.append(new Option(config.title, key));
    }
    if (group.childElementCount) select.append(group);
  }

  function choosePool(key) {
    if (current?.spinning) return;
    const game = document.getElementById("game");
    const canvas = game.querySelector("#wheel");
    const heroes = makePool(key, roster, themedPools);
    const state = {
      game, canvas, heroes, ctx: canvas.getContext("2d"),
      angle: 0, spinning: false, winner: null
    };
    current = state;
    game.querySelector("#pool-size").value = key;
    game.querySelector("#shuffle-button").hidden = !RANDOM_POOL_SIZES.includes(key);
    game.querySelector("#pool-count").textContent = `${heroes.length} heroes`;
    game.querySelector("#pool-note").textContent = themedPools[key]?.description
      || "Smaller pools make individual hero icons easier to see.";
    game.querySelector("#error").hidden = true;
    game.querySelector("#result").replaceChildren(
      document.getElementById("empty-result-template").content.cloneNode(true)
    );
    canvas.setAttribute("aria-label", `Spinning wheel containing ${heroes.length} Dota 2 heroes`);
    heroes.forEach(getIcon);
    draw(state);
    busy(state, false);
  }

  async function loadJSON(relativePath) {
    const response = await fetch(new URL(relativePath, import.meta.url));
    if (!response.ok) throw new Error(`Data request failed: ${response.status}`);
    return response.json();
  }

  async function initialize() {
    try {
      const [heroes, pools] = await Promise.all([
        loadJSON("../data/heroes.json"),
        loadJSON("../data/pools.json")
      ]);
      roster = prepareRoster(heroes);
      themedPools = validatePools(pools, roster);
      populateSelect();
      document.getElementById("pool-size").addEventListener("change", event => {
        choosePool(event.target.value);
      });
      document.getElementById("shuffle-button").addEventListener("click", () => {
        choosePool(document.getElementById("pool-size").value);
      });
      document.getElementById("spin-button").addEventListener("click", spin);
      choosePool("all");
    } catch (error) {
      console.error(error);
      document.getElementById("pool-count").textContent = "Heroes unavailable";
      const message = document.getElementById("error");
      message.textContent = "Could not load the hero roster. Check the data files and serve this folder over HTTP.";
      message.hidden = false;
    }
  }

  function draw(state) {
    const { ctx, heroes, angle, winner } = state;
    const count = heroes.length;
    const step = TAU / count;
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.save();
    ctx.translate(CENTER, CENTER);

    // The wheel's outer metal rim.
    ctx.beginPath();
    ctx.arc(0, 0, RADIUS + 15, 0, TAU);
    ctx.fillStyle = "#0b0e13";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#91806a";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, RADIUS + 7, 0, TAU);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#53555b";
    ctx.stroke();

    for (let i = 0; i < count; i++) {
      const hero = heroes[i];
      const mid = TOP + i * step + angle;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, RADIUS, mid - step / 2, mid + step / 2);
      ctx.closePath();
      const colors = palette[hero.attribute] || palette[3];
      ctx.fillStyle = colors[i % 2];
      ctx.fill();
      ctx.strokeStyle = "rgba(13,16,22,.6)";
      ctx.lineWidth = count > 64 ? 0.8 : 1.8;
      ctx.stroke();
    }

    if (winner !== null) {
      const mid = TOP + winner * step + angle;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, RADIUS - 1, mid - step / 2, mid + step / 2);
      ctx.closePath();
      ctx.fillStyle = "#f9c17e44";
      ctx.fill();
      ctx.strokeStyle = "#ffd69b";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Icons stay upright; each icon is centered in its slice. A very large
    // roster necessarily has small icons, so the pool selector offers larger ones.
    const iconRadius = count <= 6 ? 375 : count <= 12 ? 347 : count <= 48 ? 367 : 430;
    const maxIconSize = count <= 6 ? 130 : 108;
    const iconSize = Math.max(16, Math.min(maxIconSize, 2 * iconRadius * Math.sin(step / 2) * 0.78));
    for (let i = 0; i < count; i++) {
      const hero = heroes[i];
      const theta = TOP + i * step + angle;
      const x = Math.cos(theta) * iconRadius;
      const y = Math.sin(theta) * iconRadius;
      const asset = getIcon(hero);
      if (asset.loaded) {
        const { naturalWidth: w, naturalHeight: h } = asset.img;
        const scale = iconSize / Math.max(w, h);
        ctx.drawImage(asset.img, x - w * scale / 2, y - h * scale / 2, w * scale, h * scale);
      } else {
        // A readable fallback when an external image is unavailable.
        const letters = hero.name.split(/[- &]+/).map(s => s[0]).join("").slice(0, 2);
        ctx.font = "bold " + Math.min(24, iconSize * 0.6) + "px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fff";
        ctx.fillText(letters, x, y);
      }
      if (count <= 6) {
        // Wide slices have room for large upright names clear of the hub.
        ctx.font = "600 30px system-ui";
        ctx.fillStyle = "#fff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(hero.name, Math.cos(theta) * 195, Math.sin(theta) * 195, 150);
      } else if (count <= 24) {
        // Radial labels fit the narrower slices; keep the inner end clear
        // of the spin button and its rim.
        ctx.save();
        ctx.rotate(theta);
        ctx.translate(iconRadius - iconSize * 0.55 - 10, 0);
        const direction = Math.cos(theta);
        ctx.rotate(direction < 0 ? Math.PI : 0);
        ctx.font = "600 " + (count <= 12 ? 24 : 18) + "px system-ui";
        ctx.fillStyle = "#fff";
        ctx.textAlign = direction < 0 ? "left" : "right";
        ctx.textBaseline = "middle";
        ctx.fillText(hero.name, 0, 0, count <= 12 ? 160 : 192);
        ctx.restore();
      }
    }

    // A restrained inner ring and center hub cover the converging slices.
    ctx.beginPath();
    ctx.arc(0, 0, 103, 0, TAU);
    ctx.fillStyle = "#12161d";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#77664f";
    ctx.stroke();
    ctx.restore();
    const assets = heroes.map(getIcon);
    const pending = assets.filter(asset => !asset.loaded && !asset.failed).length;
    const failed = assets.filter(asset => asset.failed).length;
    const status = state.game.querySelector("#art-status");
    status.textContent = pending
      ? `Loading hero icons… ${count - pending}/${count}`
      : failed ? `${failed} icon${failed === 1 ? "" : "s"} unavailable; initials shown.` : "";
  }

  function busy(state, disabled) {
    for (const id of ["#spin-button", "#pool-size", "#shuffle-button"]) {
      const element = state.game.querySelector(id);
      if (element) element.disabled = disabled;
    }
    state.game.querySelector("#spin-label").textContent = disabled ? "…" : "SPIN";
    state.game.querySelector("#wheel").setAttribute("aria-busy", String(disabled));
  }

  function showError(state, message) {
    const error = state.game.querySelector("#error");
    error.textContent = message;
    error.hidden = false;
    state.spinning = false;
    busy(state, false);
  }

  function showWinner(state, index) {
    const hero = state.heroes[index];
    const result = document.getElementById("hero-result-template").content.firstElementChild.cloneNode(true);
    result.dataset.winnerIndex = String(index);
    result.dataset.heroId = String(hero.id);
    result.dataset.heroSlug = hero.slug;
    result.querySelector(".hero-name").textContent = hero.name;
    result.querySelector(".hero-attribute").textContent = hero.attribute_name;
    const portraitFrame = result.querySelector(".portrait-frame");
    portraitFrame.classList.add(`attribute-${hero.attribute}`);
    const portrait = result.querySelector(".hero-portrait");
    portrait.addEventListener("error", () => { portraitFrame.hidden = true; }, { once: true });
    portrait.src = hero.portrait;
    const icon = result.querySelector(".result-icon");
    icon.addEventListener("error", () => { icon.hidden = true; }, { once: true });
    icon.src = hero.icon;
    state.game.querySelector("#result").replaceChildren(result);
  }

  function spin() {
    const state = current;
    if (!state || state.spinning) return;
    state.spinning = true;
    unlockAudio();
    state.game.querySelector("#error").hidden = true;
    busy(state, true);
    try {
      animate(state, randomIndex(state.heroes.length));
    } catch (error) {
      console.error(error);
      showError(state, "Could not spin the wheel. Try again.");
    }
  }

  function animate(state, index) {
    const initial = state.angle;
    const step = TAU / state.heroes.length;

    // A slice starts centered at TOP + index*step. The fixed pointer is TOP.
    // Therefore -index*step (modulo a full turn) is the unique stopping angle.
    const target = normalize(-index * step);
    const travel = (reducedMotion.matches ? 0 : 5) * TAU + normalize(target - normalize(initial));
    const duration = reducedMotion.matches ? 0 : 4400;
    const started = performance.now();
    let passed = boundariesPassed(initial, step);
    state.winner = null;

    function frame(now) {
      if (current !== state) return;
      const progress = duration === 0 ? 1 : Math.min((now - started) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 4);
      state.angle = initial + travel * ease;
      if (progress === 1) {
        state.angle = target;
        state.winner = index;
        state.spinning = false;
        draw(state);
        showWinner(state, index);
        busy(state, false);
        return;
      }
      const nowPassed = boundariesPassed(state.angle, step);
      if (nowPassed !== passed) playClick();
      passed = nowPassed;
      draw(state);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  initialize();
})();
