/*!
MIT License

Copyright (c) 2026 Ben Merritt

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

const type = "merritt-media-player-card";
const MEDIA_PLAYER_PAUSE = 1;
const MEDIA_PLAYER_PLAY = 16384;
const layouts = [
  { value: "bar", label: "Bar", size: 2 },
  { value: "poster", label: "Poster", size: 8 },
  { value: "lock-screen", label: "Lock screen", size: 9 },
  { value: "standby", label: "StandBy", size: 4 },
];

function active(player) {
  return player?.state === "playing" || player?.state === "paused";
}

function selectPlayer(states, entity) {
  if (entity) return states[entity];
  let best;
  let bestScore = -1;
  for (const id in states) {
    if (!id.startsWith("media_player.")) continue;
    const player = states[id];
    if (!active(player)) continue;
    const a = player.attributes;
    if (!a.media_title || (!a.mass_player_type && a.device_class !== "speaker")) continue;
    if (a.device_class === "tv" || a.app_id === "tv" || a.source === "TV") continue;

    const leader = !a.group_members?.length || a.group_members[0] === id;
    const score = (player.state === "playing" ? 4 : 0) + (a.mass_player_type ? 2 : 0) + (leader ? 1 : 0);
    if (score > bestScore || (score === bestScore && Date.parse(player.last_changed) > Date.parse(best.last_changed))) {
      best = player;
      bestScore = score;
    }
  }
  return best;
}

function artwork(path) {
  if (!path || typeof path !== "string") return;
  try {
    const url = new URL(path, document.baseURI);
    if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch {
    return;
  }
}

const template = document.createElement("template");
template.innerHTML = `
  <style>
    :host { display: block; container-type: inline-size; }
    [hidden] { display: none !important; }
    ha-card {
      --unit: min(25cqi, 125px);
      --inset: clamp(12px, 5cqi, 24px);
      --gap: calc(var(--inset) * 2 / 3);
      --track: 4px;
      --radius: 24px;
      padding: var(--inset) var(--inset) calc(2 * var(--gap) + var(--track));
      column-gap: var(--gap);
      transition: none;
      position: relative;
      isolation: isolate;
      display: grid;
      overflow: hidden;
      box-sizing: border-box;
      border-radius: var(--radius);
      border: 1px solid rgba(255,255,255,.14);
      box-shadow: 0 10px 30px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.08);
      background: #222635;
      font-family: -apple-system, "SF Pro Text", Roboto, sans-serif;
      color: white;
      text-align: start;
      line-height: 1.25;
    }
    .wash, .cover img { width: 100%; height: 100%; object-fit: cover; position: absolute; inset: 0; }
    .wash {
      z-index: -2;
      filter: blur(48px) saturate(150%) brightness(.45);
      transform: scale(1.35);
    }
    ha-card::before {
      content: "";
      position: absolute;
      inset: 0;
      z-index: -1;
      background: linear-gradient(rgba(8,10,24,.1), rgba(8,10,24,.55));
    }
    .cover {
      grid-area: cover;
      position: relative;
      display: grid;
      place-items: center;
      aspect-ratio: 1;
      width: 100%;
      align-self: center;
      border-radius: calc(var(--radius) / 2);
      background: rgba(255,255,255,.08);
      overflow: hidden;
      --mdc-icon-size: min(16cqi, 72px);
    }
    .cover ha-icon { opacity: .4; }
    .cover:has(img:not([hidden])) { box-shadow: 0 16px 36px rgba(0,0,0,.45); }
    .meta, .source { position: relative; }
    .meta { grid-area: meta; min-width: 0; }
    .title, .artist, .where { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
    .title { font-size: clamp(17px, 6cqi, 28px); font-weight: 700; line-height: 1.15; }
    .artist { font-size: clamp(14px, 4.5cqi, 20px); opacity: .88; margin-top: 4px; }
    .source {
      grid-area: source;
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      --mdc-icon-size: 16px;
    }
    .speaker, .indicator { flex: none; display: inline-flex; }
    .speaker, .paused .levels, .playing .pause { display: none; }
    .levels { display: flex; gap: 3px; height: 14px; }
    .levels i {
      width: 3px;
      background: currentColor;
      border-radius: 2px;
      transform-origin: bottom;
      animation: pulse 1.1s ease-in-out infinite;
    }
    .levels i:nth-child(2) { animation-delay: -.45s; }
    .levels i:nth-child(3) { animation-delay: -.8s; }
    @keyframes pulse { 0%,100% { transform: scaleY(.3); } 50% { transform: scaleY(1); } }
    @media (prefers-reduced-motion: reduce) { .levels i { animation: none; transform: scaleY(.6); } }
    .progress {
      position: absolute;
      inset-inline: var(--inset);
      bottom: var(--gap);
      height: var(--track);
      border-radius: var(--track);
      overflow: hidden;
      background: rgba(255,255,255,.25);
    }
    .fill { height: 100%; background: rgba(255,255,255,.9); transform-origin: left; border-radius: inherit; }
    .fill:dir(rtl) { transform-origin: right; }
    button {
      padding: 0;
      border: none;
      background: transparent;
      color: inherit;
      cursor: pointer;
      border-radius: 50%;
      display: grid;
      place-items: center;
      -webkit-tap-highlight-color: transparent;
    }
    button:focus-visible { outline: 3px solid white; outline-offset: -5px; }
    .details { position: absolute; inset: 0; border-radius: inherit; z-index: 1; }
    .play {
      grid-area: play;
      position: relative;
      z-index: 2;
      align-self: center;
      width: clamp(44px, 16cqi, 64px);
      aspect-ratio: 1;
      --mdc-icon-size: clamp(32px, 12cqi, 46px);
    }
    .play:active { background: rgba(255,255,255,.18); }

    .bar {
      grid-template: "cover meta source play" 1fr / clamp(44px, 13cqi, 64px) minmax(0,1fr) auto auto;
      align-items: center;
      min-height: max(84px, var(--unit));
      padding-top: var(--gap);
    }
    .bar:has(.progress[hidden]) { padding-bottom: var(--gap); }
    .bar .cover { --mdc-icon-size: 24px; }
    .bar .title { font-size: 17px; font-weight: 600; }
    .bar .artist { font-size: 14px; }
    .bar .where { display: none; }
    .bar .source { opacity: .88; }
    .bar .play { width: 44px; --mdc-icon-size: 32px; }

    .poster {
      grid-template: "source" auto "." 1fr "meta" auto / minmax(0,1fr);
      min-height: max(150px, calc(4 * var(--unit)));
    }
    .poster::before {
      background: linear-gradient(to top, rgba(0,0,0,.88), rgba(0,0,0,.62) min(118px,58%), transparent min(210px,80%), rgba(0,0,0,.18));
    }
    .poster .cover { grid-area: auto; position: absolute; inset: 0; z-index: -2; aspect-ratio: auto; height: 100%; border-radius: 0; }
    .poster .speaker { display: inline-flex; }
    .poster .indicator { margin-inline-start: auto; }
    .poster .location, .poster .indicator, .standby .source {
      display: flex;
      align-items: center;
      box-sizing: border-box;
      gap: 6px;
      padding: 0 11px;
      height: 30px;
      min-width: 0;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,.16);
      background: rgba(20,22,34,.66);
      backdrop-filter: blur(14px);
      font-size: 13px;
      font-weight: 600;
    }

    .lock-screen {
      grid-template: "cover cover" 1fr "meta play" auto "source play" auto / minmax(0,1fr) auto;
      min-height: max(300px, calc(5 * var(--unit)));
    }
    .lock-screen .cover {
      justify-self: center;
      width: min(calc(3 * var(--unit)), 100%);
      margin-bottom: var(--gap);
    }
    .lock-screen .source { font-size: 14px; opacity: .88; margin-top: calc(var(--gap) / 2); }
    :is(.lock-screen,.standby) .location { min-width: 0; }
    :is(.lock-screen,.standby) .indicator { order: -1; }

    .standby {
      grid-template: "cover source" auto "cover meta" 1fr / min(36cqi, 180px) minmax(0,1fr);
      min-height: max(144px, calc(2 * var(--unit)));
    }
    .standby .title {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      white-space: normal;
      overflow-wrap: anywhere;
    }
    .standby .source { justify-self: start; max-width: 100%; }
    .standby .meta { align-self: center; }

    @container (max-width: 310px) {
      .bar .source { display: none; }
      .bar .meta { grid-column: meta-start / play-start; }
    }
    @container (max-width: 230px) {
      .bar, .standby {
        grid-template: "cover source" 44px "meta meta" 1fr / 44px minmax(0,1fr);
        row-gap: var(--gap);
      }
      .bar { min-height: 124px; }
      .bar:has(.progress[hidden]) {
        grid-template-rows: 44px auto;
        align-content: center;
      }
      .bar .meta { grid-column: 1 / -1; }
      .bar .play { grid-area: source; justify-self: end; }
      .standby .source { align-self: center; justify-self: end; }
      .standby .title { font-size: 16px; line-height: 1.125; }
      .poster .location, .poster .indicator, .standby .source { padding-inline: 6px; gap: 4px; }
      .lock-screen {
        grid-template: "cover cover" 1fr "meta meta" auto "source play" 44px / minmax(0,1fr) auto;
        min-height: calc(3 * var(--unit) + 128px);
      }
      .lock-screen .source { margin-top: 0; }
    }
    @container (max-width: 149px) {
      .standby .location { display: none; }
    }
    @container (max-width: 122px) {
      .bar, .standby { grid-template: "cover" 44px "meta" 1fr / minmax(0,1fr); }
      .bar .cover, .standby .cover { width: 44px; justify-self: center; }
      .bar:has(.play:not([hidden])) .cover, .poster .location, .lock-screen .source, .standby .source { display: none; }
      .bar .play { grid-area: cover; justify-self: center; }
      .lock-screen .play { grid-column: 1 / -1; justify-self: center; }
      .meta .title { font-size: 14px; }
      .meta .artist { font-size: 13px; }
    }
  </style>
  <ha-card>
    <img class="wash" alt="" referrerpolicy="no-referrer" hidden>
    <div class="cover">
      <ha-icon icon="mdi:music-note" aria-hidden="true"></ha-icon>
      <img alt="" referrerpolicy="no-referrer" hidden>
    </div>
    <div class="source">
      <div class="location">
        <ha-icon class="speaker" icon="mdi:speaker" aria-hidden="true"></ha-icon>
        <div class="where"></div>
      </div>
      <span class="indicator" aria-hidden="true">
        <span class="levels"><i></i><i></i><i></i></span>
        <ha-icon class="pause" icon="mdi:pause"></ha-icon>
      </span>
    </div>
    <div class="meta">
      <div class="title"></div>
      <div class="artist"></div>
    </div>
    <div class="progress" hidden><div class="fill"></div></div>
    <button type="button" class="details" aria-haspopup="dialog" hidden></button>
    <button type="button" class="play" hidden><ha-icon aria-hidden="true"></ha-icon></button>
  </ha-card>
`;

class MerrittMediaPlayerCard extends HTMLElement {
  static getStubConfig() {
    return { layout: "bar" };
  }

  static getConfigForm() {
    return {
      schema: [
        {
          name: "layout", required: true, default: "bar",
          selector: { select: { mode: "dropdown", options: layouts.map(({ value, label }) => ({ value, label })) } },
        },
        { name: "entity", selector: { entity: { domain: "media_player" } } },
      ],
      computeLabel: field => field.name === "layout" ? "Layout" : "Media player",
      computeHelper: field => field.name === "entity" ? "Leave blank to follow the active speaker automatically." : undefined,
    };
  }

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.append(template.content.cloneNode(true));
    this.card = root.querySelector("ha-card");
    this.details = root.querySelector(".details");
    this.play = root.querySelector(".play");
    this.cover = root.querySelector(".cover img");
    this.wash = root.querySelector(".wash");
    this.cover.onload = () => {
      this.cover.hidden = false;
      this.wash.hidden = this._playerLayout === "poster";
    };
    this.cover.onerror = () => {
      this.cover.hidden = this.wash.hidden = true;
    };
    this.details.onclick = () => {
      if (!this.player) return;
      this.dispatchEvent(new CustomEvent("hass-more-info", {
        bubbles: true, composed: true, detail: { entityId: this.player.entity_id },
      }));
    };
    this.play.onclick = () => {
      if (this.play.hidden || !active(this.player)) return;
      const action = this.player.state === "playing" ? "media_pause" : "media_play";
      this._hass.callService("media_player", action, { entity_id: this.player.entity_id });
    };
  }

  setConfig(config) {
    const layout = config.layout ?? "bar";
    if (!layouts.some(option => option.value === layout)) throw new Error("Unknown media player layout.");
    if (config.entity != null && config.entity !== "" &&
        (typeof config.entity !== "string" || !/^media_player\.[a-z0-9_]+$/.test(config.entity))) {
      throw new Error("Select a media_player entity or leave the field blank.");
    }
    this._playerLayout = layout;
    this.entity = config.entity || undefined;
    this.update(true);
  }

  set hass(hass) {
    this._hass = hass;
    this.update();
  }

  getCardSize() {
    return layouts.find(option => option.value === this._playerLayout)?.size ?? 2;
  }

  getGridOptions() {
    return { columns: "full", rows: "auto", min_columns: 6 };
  }

  update(force = false) {
    if (!this._hass || !this._playerLayout) return;
    const player = selectPlayer(this._hass.states, this.entity);
    if (!force && this.rendered && player === this.player) return;
    this.rendered = true;
    this.player = player;
    const a = player?.attributes ?? {};
    const playing = player?.state === "playing";
    const live = active(player);
    const unavailable = this.entity && (!player || ["unknown", "unavailable"].includes(player.state));
    const title = unavailable ? "Player unavailable" : live ? a.media_title || "Unknown track" : "Nothing playing";
    const artist = live ? a.media_artist || "" : "";
    const name = String(a.friendly_name || this.entity || player?.entity_id || "").replace(/ \(Music Assistant\)$/, "");
    const where = a.group_members?.length > 1 ? name + " + " + (a.group_members.length - 1) : name;
    const subtitle = live && this._playerLayout === "bar" ? [artist, where].filter(Boolean).join(" · ") : live ? artist : name;

    this.card.className = this._playerLayout + (playing ? " playing" : " paused");
    this.card.querySelector(".title").textContent = title;
    this.card.querySelector(".artist").textContent = subtitle;
    this.card.querySelector(".where").textContent = where;
    this.card.querySelector(".source").hidden = !live;
    this.details.hidden = !player;
    this.details.setAttribute("aria-label", [where, title, artist, live && player.state].filter(Boolean).join(", "));
    const requiredFeature = playing ? MEDIA_PLAYER_PAUSE : MEDIA_PLAYER_PLAY;
    this.play.hidden = !live || !(a.supported_features & requiredFeature) || !["bar", "lock-screen"].includes(this._playerLayout);
    this.play.setAttribute("aria-label", playing ? "Pause" : "Play");
    this.play.querySelector("ha-icon").setAttribute("icon", playing ? "mdi:pause" : "mdi:play");

    const image = live && (artwork(a.entity_picture_local) || artwork(a.entity_picture));
    if (image !== this.image) {
      this.image = image;
      this.cover.hidden = this.wash.hidden = true;
      if (image) {
        this.cover.src = this.wash.src = image;
      } else {
        this.cover.removeAttribute("src");
        this.wash.removeAttribute("src");
      }
    } else {
      this.wash.hidden = this.cover.hidden || this._playerLayout === "poster";
    }
    this.updateProgress(live ? a : {}, playing);
  }

  updateProgress({ media_duration: duration, media_position: position, media_position_updated_at: updated }, playing) {
    this.animation?.cancel();
    const progress = this.card.querySelector(".progress");
    progress.hidden = !Number.isFinite(duration) || duration <= 0 || !Number.isFinite(position);
    if (progress.hidden) return;

    const age = (Date.now() - Date.parse(updated)) / 1000;
    const elapsed = playing && Number.isFinite(age) ? Math.max(0, age) : 0;
    const current = Math.min(duration, Math.max(0, position + elapsed));
    const fill = this.card.querySelector(".fill");
    fill.style.transform = "scaleX(" + current / duration + ")";
    if (playing && current < duration) {
      this.animation = fill.animate(
        [{ transform: fill.style.transform }, { transform: "scaleX(1)" }],
        { duration: (duration - current) * 1000, fill: "forwards" },
      );
    }
  }
}

if (!customElements.get(type)) {
  customElements.define(type, MerrittMediaPlayerCard);
  window.customCards ??= [];
  window.customCards.push({
    type,
    name: "Merritt Home · Media Player",
    description: "Follow the active speaker or choose a media player.",
    preview: true,
    documentationURL: "https://github.com/benwmerritt/merritt-home#media-player",
  });
}
