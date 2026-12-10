"use strict";

const stage = document.getElementById("stage");
const segments = document.getElementById("segments");
const counter = document.getElementById("counter");
const navigation = document.querySelector(".deck-nav");
const previous = document.getElementById("prevBtn");
const next = document.getElementById("nextBtn");
const numberFormat = new Intl.NumberFormat("zh-TW");
const metricLabels = {views: "瀏覽", likes: "讚", replies: "回覆", reposts: "轉發", quotes: "引用"};
let recap;
let pages = [];
let current = 0;
let motion;
let shareFile;
let toastTimer;
let touchStart;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function knownNumber(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function validateData(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("回顧資料須為 JSON 物件。");
  if (!data.profile || typeof data.profile.name !== "string" || !data.profile.name.trim()) throw new Error("請填寫 profile.name。");
  if (data.profile.handle != null && typeof data.profile.handle !== "string") throw new Error("profile.handle 須為文字。");
  if (data.sample != null && typeof data.sample !== "boolean") throw new Error("sample 須為 true 或 false。");
  for (const key of ["coverLine", "observation"]) {
    if (data[key] != null && typeof data[key] !== "string") throw new Error(`${key} 須為文字。`);
  }
  for (const key of ["shareCaption"]) {
    if (data[key] != null && typeof data[key] !== "string") throw new Error(`${key} 須為文字。`);
  }
  if (data.motion != null) {
    if (typeof data.motion !== "object" || Array.isArray(data.motion)) throw new Error("motion 須為物件。");
    if (data.motion.style !== undefined && !["playful", "calm", "off"].includes(data.motion.style)) throw new Error("motion.style 請填 playful、calm 或 off。");
    for (const [key, minimum, maximum] of [["staggerMs", 80, 250], ["summaryDelayMs", 0, 600]]) {
      const value = data.motion[key];
      if (value !== undefined && (!knownNumber(value) || value < minimum || value > maximum)) throw new Error(`motion.${key} 須介於 ${minimum} 與 ${maximum} 毫秒。`);
    }
  }
  if (!/^\d{4}$/.test(data.year)) throw new Error("year 須為四位數年份。");
  for (const key of ["start", "end"]) {
    const date = data.period?.[key];
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
      throw new Error(`period.${key} 須為有效日期，格式為 YYYY-MM-DD。`);
    }
  }
  if (data.period.start > data.period.end) throw new Error("統計起日須早於或等於迄日。");
  if (!data.totals || typeof data.totals !== "object" || Array.isArray(data.totals)) throw new Error("請填寫 totals 物件。");
  for (const value of Object.values(data.totals)) {
    if (value != null && !knownNumber(value)) throw new Error("totals 請填非負數字，未知值填 null。");
  }
  for (const key of ["monthlyLikes", "featuredPosts", "moments", "audience"]) {
    if (!Array.isArray(data[key])) throw new Error(`${key} 須為陣列，沒有資料時填 []。`);
  }
  if (data.nonFollowerViews != null && (!knownNumber(data.nonFollowerViews) || !knownNumber(data.totals.views) || data.nonFollowerViews > data.totals.views)) {
    throw new Error("nonFollowerViews 須為非負數字，且不超過 totals.views。");
  }
  const months = new Set();
  for (const month of data.monthlyLikes) {
    if (!month || !Number.isInteger(month.month) || month.month < 1 || month.month > 12 || months.has(month.month) || !knownNumber(month.likes)) {
      throw new Error("每月讚數須包含不重複的 1–12 月與非負讚數。");
    }
    months.add(month.month);
  }
  for (const post of data.featuredPosts) {
    if (!post || typeof post.text !== "string" || !post.text.trim() || typeof post.title !== "string") throw new Error("代表作須提供 title 與 text 原文。");
    for (const value of Object.values(post.metrics ?? {})) {
      if (value != null && !knownNumber(value)) throw new Error("貼文數字請填非負數字，未知值填 null。");
    }
    if (post.highlights != null && (!Array.isArray(post.highlights) || post.highlights.length > 2 || new Set(post.highlights).size !== post.highlights.length || post.highlights.some(key => !Object.hasOwn(metricLabels, key) || !knownNumber(post.metrics?.[key])))) {
      throw new Error("highlights 最多填兩個有數字的指標：views、likes、replies、reposts 或 quotes。");
    }
  }
  for (const moment of data.moments) {
    if (!moment || typeof moment.title !== "string" || typeof moment.date !== "string") throw new Error("其他貼文須提供 title 與 date。");
  }
  for (const group of data.audience) {
    if (!group || typeof group.title !== "string" || !Array.isArray(group.rows)) throw new Error("追蹤者分類須提供 title 與 rows。");
    let sum = 0;
    for (const row of group.rows) {
      if (!row || typeof row.label !== "string" || !knownNumber(row.percent) || row.percent > 100) throw new Error("追蹤者比例須介於 0 與 100。");
      sum += row.percent;
    }
    if (sum > 100.5) throw new Error("同一分類的比例合計超過 100%。");
  }
  return data;
}

function page(title, content) {
  return `<section class="page" aria-label="${escapeHtml(title)}">
    <h2>${escapeHtml(title)}</h2>${content}
  </section>`;
}

function metricIcon(key) {
  const shapes = {
    likes: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
    replies: '<path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.1A8.5 8.5 0 1 1 21 11.5Z"/>',
    reposts: '<g><path d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14"/></g><g><path d="m7 22-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3"/></g>',
    views: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    quotes: '<path d="M10 7H4v6h6V7Zm10 0h-6v6h6V7ZM10 13c0 3-2 4-4 4m14-4c0 3-2 4-4 4"/>'
  };
  return `<svg class="metric-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[key]}</svg>`;
}

// Threads-style post footer: likes, replies and reposts as an icon row; date, views and quotes on the meta line.
function postFooter(post) {
  const metrics = post.metrics ?? {};
  const highlights = post.highlights ?? [];
  const mark = key => `data-metric="${key}"${highlights.includes(key) ? " data-highlight" : ""}`;
  const format = key => numberFormat.format(metrics[key]);
  const actionKeys = ["likes", "replies", "reposts"].filter(key => knownNumber(metrics[key]));
  const label = actionKeys.map(key => `${metricLabels[key]} ${format(key)}`).join("、");
  const actions = actionKeys.length ? `<div class="tpost-actions" aria-label="互動數據：${label}">${actionKeys.map(key =>
    `<span class="tact" ${mark(key)}>${metricIcon(key)}<span class="metric-value">${format(key)}</span></span>`).join("")}</div>` : "";
  const meta = [];
  if (post.date) meta.push(`<time>${escapeHtml(post.date)}</time>`);
  if (knownNumber(metrics.views)) meta.push(`<span ${mark("views")}>${highlights.includes("views") ? metricIcon("views") : ""}<b class="metric-value">${format("views")}</b> 次瀏覽</span>`);
  if (knownNumber(metrics.quotes)) meta.push(`<span ${mark("quotes")}>${highlights.includes("quotes") ? metricIcon("quotes") : ""}引用 <b class="metric-value">${format("quotes")}</b> 次</span>`);
  return actions + (meta.length ? `<div class="tpost-meta">${meta.join("")}</div>` : "");
}

function shareCaption() {
  return recap.shareCaption ?? `這是我的 ${recap.year} Threads 回顧。你看過裡面的哪一篇？`;
}

function totalStats() {
  const values = recap.totals;
  return [
    [values.views, "總瀏覽次數"], [values.likes, "總讚數"], [values.replies, "回覆"],
    [knownNumber(values.reposts) && knownNumber(values.quotes) ? values.reposts + values.quotes : null, "轉發與引用"]
  ];
}

function nonFollowerPercent() {
  if (!knownNumber(recap.nonFollowerViews) || !knownNumber(recap.totals.views) || recap.totals.views === 0) return null;
  return recap.nonFollowerViews / recap.totals.views * 100;
}

function render(data) {
  recap = validateData(data);
  motion?.destroy();
  motion = RecapMotion.create(recap.motion ?? undefined);
  shareFile = null;
  document.documentElement.dataset.motionStyle = recap.motion?.style ?? "playful";
  const name = escapeHtml(recap.profile.name);
  const handle = recap.profile.handle ? `@${escapeHtml(recap.profile.handle.replace(/^@/, ""))}` : "";
  const period = `${escapeHtml(recap.period.start)}–${escapeHtml(recap.period.end)}`;
  const sections = [
    `<section class="page cover-page" aria-label="封面"><div class="cover-content">
      <h1 class="hero-title">${escapeHtml(recap.year)}<br>Wrapped</h1>
      ${recap.coverLine ? `<p class="cover-summary">${escapeHtml(recap.coverLine)}</p>` : ""}
      <p class="cover-account">${name} <span>${handle}</span></p><p class="cover-period">${period}</p>
    </div></section>`
  ];
  const stats = totalStats();
  // Total views, when known, is the one huge number; the rest sit smaller in a row below it.
  const statCards = stats.filter(([value]) => knownNumber(value)).map(([value, label]) => `
    <div class="stat${label === "總瀏覽次數" ? " hero-stat" : ""}">
      <div class="num">${numberFormat.format(value)}</div><div class="lab">${label}</div>
    </div>`).join("");
  if (statCards) sections.push(page("今年的總成績", `<div class="bigstats">${statCards}</div>`));
  const percent = nonFollowerPercent();
  if (percent !== null) {
    sections.push(page(`${percent.toFixed(1)}% 的瀏覽來自沒追蹤你的人`, `<div class="panel">
      <h3>瀏覽次數</h3>
      <div class="reachbar" aria-hidden="true">
      <i style="width:${percent}%">
      </i>
      </div>
      <div class="legend">
      <span>非追蹤者 <b>${numberFormat.format(recap.nonFollowerViews)}</b>
      </span>
      <span>追蹤者 <b>${numberFormat.format(recap.totals.views - recap.nonFollowerViews)}</b>
      </span>
      </div>
      </div>`));
  }
  if (recap.monthlyLikes.length) {
    const months = [...recap.monthlyLikes].sort((a, b) => a.month - b.month);
    const maximum = Math.max(...months.map(month => month.likes));
    const description = months.map(month => `${month.month} 月 ${numberFormat.format(month.likes)} 讚`).join("，");
    const bars = months.map(month => {
      const height = maximum ? month.likes / maximum * 100 : 0;
      const hot = maximum > 0 && month.likes === maximum ? "hot" : "";
      return `<div class="bar-col ${hot}" style="--height:${height}%">
        <div class="bar-plot"><span class="bar-val">${numberFormat.format(month.likes)}</span><div class="bar"></div></div>
        <span class="bar-lab">${month.month}</span>
      </div>`;
    }).join("");
    sections.push(page("每月收到的讚", `<div class="chart-wrap"><div class="bars" style="grid-template-columns:repeat(${months.length},minmax(0,1fr))" role="img" aria-label="${escapeHtml(description)}">${bars}</div></div>`));
  }
  for (const post of recap.featuredPosts) {
    sections.push(page(post.title, `${post.reason ? `<p class="post-summary">${escapeHtml(post.reason)}</p>` : ""}<article class="tpost">
      <header class="tpost-head">
      <div class="avatar" aria-hidden="true">${escapeHtml([...recap.profile.name.trim()][0] ?? "")}</div>
      <div>
      <div class="tname">${name}</div>
      <div class="thandle">${escapeHtml((recap.profile.handle ?? "").replace(/^@/, ""))}</div>
      </div>
      </header>
      <p class="tpost-body">${escapeHtml(post.text)}</p>
      ${postFooter(post)}</article>`));
  }
  if (recap.moments.length || recap.observation) {
    const moments = recap.moments.map(moment => `<div class="tl"><time>${escapeHtml(moment.date)}</time><p><b>${escapeHtml(moment.title)}</b>${moment.detail ? `<br>${escapeHtml(moment.detail)}` : ""}</p></div>`).join("");
    sections.push(page("還有這幾篇", `${moments ? `<div class="timeline">${moments}</div>` : ""}${recap.observation ? `<p class="story-note">${escapeHtml(recap.observation)}</p>` : ""}`));
  }
  if (recap.audience.length) {
    const groups = recap.audience.map(group => {
      const rows = group.rows.map(row => `<div class="row">
        <div class="row-top"><span>${escapeHtml(row.label)}</span><span>${row.percent}%</span></div>
        <div class="track" aria-hidden="true"><i style="width:${row.percent}%"></i></div>
      </div>`).join("");
      return `<div class="panel"><h3>${escapeHtml(group.title)}</h3>${rows}</div>`;
    }).join("");
    sections.push(page("誰在追蹤你？", `<div class="aud">${groups}</div>`));
  }
  sections.push(`<section class="page" aria-label="分享">
      <div class="share-content">
      <h2>把這一年分享出去</h2>
      <canvas class="share-card" id="sharePreview" width="1080" height="1350" role="img" aria-label="${escapeHtml(recap.year)} 年度回顧圖卡，${escapeHtml(stats.filter(([value]) => knownNumber(value)).map(([value, label]) => label + numberFormat.format(value)).join('，'))}">
      </canvas>
      <div class="share-actions">
      <button class="btn primary" id="downloadCard" type="button">下載圖卡</button>
      <button class="btn" id="copySummary" type="button">複製文案</button>
      <textarea id="copyFallback" aria-label="摘要文字" rows="5" readonly hidden>
      </textarea>
      </div>
      </div>
      </section>`);
  stage.innerHTML = sections.join("");
  pages = Array.from(stage.querySelectorAll(".page"));
  segments.replaceChildren(...pages.map(() => document.createElement("span")));
  document.getElementById("brand").textContent = recap.sample ? "Threads Wrapped · 示範資料" : "Threads Wrapped";
  document.documentElement.classList.add("js");
  navigation.hidden = false;
  current = 0;
  document.getElementById("downloadCard").addEventListener("click", shareCard);
  document.getElementById("copySummary").addEventListener("click", copySummary);
  renderCard();
  const canvas = document.getElementById("sharePreview");
  const button = document.getElementById("downloadCard");
  canvas.toBlob(blob => {
    if (!blob || !canvas.isConnected) return;
    const file = new File([blob], `threads-wrapped-${recap.year}.png`, {type: "image/png"});
    if (navigator.share && navigator.canShare?.({files: [file]})) {
      shareFile = file;
      button.textContent = "分享圖卡";
    }
  }, "image/png");
  go(0);
}

// Solid triangles for previous/next; the restart arrow uses a thicker stroke to match their weight.
const navIcons = {
  previous: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M16 5 7 12l9 7Z"/></svg>',
  next: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M8 5l9 7-9 7Z"/></svg>',
  restart: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9L4 8.5M4 3.5v5h5"/></svg>'
};

function go(index) {
  if (!pages.length) return;
  current = Math.max(0, Math.min(pages.length - 1, index));
  pages.forEach((section, i) => {
    section.classList.toggle("active", i === current);
    section.classList.toggle("before", i < current);
    section.setAttribute("aria-hidden", String(i !== current));
    if (i === current) section.scrollTop = 0;
  });
  Array.from(segments.children).forEach((segment, i) => segment.classList.toggle("done", i <= current));
  counter.textContent = `第 ${current + 1} / ${pages.length} 頁`;
  previous.disabled = current === 0;
  const last = current === pages.length - 1;
  next.innerHTML = last ? navIcons.restart : navIcons.next;
  next.setAttribute("aria-label", last ? "回到第一頁" : "下一頁");
  // Let the page slide without the star canvas repainting underneath.
  window.skyQuietUntil = performance.now() + 520;
  motion.enter(pages[current]);
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3000);
}

async function copySummary() {
  const lines = [shareCaption() || `我的 ${recap.year} Threads 年度回顧`, `${recap.period.start}–${recap.period.end}`];
  for (const [value, label] of totalStats()) {
    if (knownNumber(value)) lines.push(`${label} ${numberFormat.format(value)}`);
  }
  const percent = nonFollowerPercent();
  if (percent !== null) lines.push(`${percent.toFixed(1)}% 的瀏覽來自沒追蹤我的人。`);
  const text = lines.join("\n");
  const field = document.getElementById("copyFallback");
  try {
    await navigator.clipboard.writeText(text);
    field.hidden = true;
    showToast("文案已複製");
    return;
  } catch {
    field.value = text;
    field.hidden = false;
    field.focus();
    field.select();
    showToast("請手動複製已選取的文案");
  }
}

// Same seed gives the same sky, so the background and the share card stay stable.
function seededRandom(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Tints follow star color temperature: mostly warm white, some blue-white. Last value is the share.
const starTints = [[255, 244, 232, .34], [255, 233, 200, .2], [255, 214, 178, .12], [242, 245, 255, .19], [205, 219, 255, .15]];

function pickTint(random) {
  let roll = random();
  for (const tint of starTints) {
    roll -= tint[3];
    if (roll <= 0) return tint;
  }
  return starTints[0];
}

function makeStars(width, height, seed) {
  const random = seededRandom(seed);
  return Array.from({length: Math.round(width * height / 2600)}, () => {
    const level = random() ** 3; // Most stars are faint; only a few are bright.
    const [red, green, blue] = pickTint(random);
    return {
      x: random() * width, y: random() * height, level,
      rgb: `${red},${green},${blue}`,
      r: .35 + level * 1.25,
      twinkles: random() < .35,
      speed: .25 + random() * .7, phase: random() * Math.PI * 2
    };
  });
}

// Returns 0.7–1.0: two mixed waves so the flicker is gentle and irregular.
function twinkleAt(star, time) {
  if (time === null || !star.twinkles) return 1;
  const wave = .6 * Math.sin(time * star.speed + star.phase) + .4 * Math.sin(time * star.speed * 2.3 + star.phase * 1.7);
  return .85 + .15 * wave;
}

function drawStar(context, star, scale, glow, spikes) {
  const x = star.x * scale;
  const y = star.y * scale;
  const r = star.r * scale;
  const alpha = (.18 + star.level * .82) * glow;
  if (star.level > .35) {
    const halo = context.createRadialGradient(x, y, 0, x, y, r * 5);
    halo.addColorStop(0, `rgba(${star.rgb},${alpha * .45})`);
    halo.addColorStop(.25, `rgba(${star.rgb},${alpha * .12})`);
    halo.addColorStop(1, `rgba(${star.rgb},0)`);
    context.fillStyle = halo;
    context.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
  }
  context.fillStyle = `rgba(${star.rgb},${alpha})`;
  context.beginPath();
  context.arc(x, y, r * .7, 0, Math.PI * 2);
  context.fill();
  if (!spikes || star.level < .95) return;
  // Only the brightest stars get spikes: thin, tapered and tilted the same way, like one telescope.
  const length = r * (9 + 5 * (glow - .7) / .3);
  for (let i = 0; i < 4; i++) {
    const angle = .35 + i * Math.PI / 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const fade = context.createLinearGradient(x, y, x + dx * length, y + dy * length);
    fade.addColorStop(0, `rgba(${star.rgb},${alpha * .35})`);
    fade.addColorStop(1, `rgba(${star.rgb},0)`);
    context.fillStyle = fade;
    context.beginPath();
    context.moveTo(x - dy * r * .35, y + dx * r * .35);
    context.lineTo(x + dx * length, y + dy * length);
    context.lineTo(x + dy * r * .35, y - dx * r * .35);
    context.fill();
  }
}

// Hash-based value noise: smooth, non-repeating and the same for the same seed.
function valueNoise(seed) {
  const hash = (x, y) => {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 982451653) | 0;
    h = Math.imul(h ^ h >>> 13, 1274126177);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  };
  return (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const sx = (x - ix) ** 2 * (3 - 2 * (x - ix));
    const sy = (y - iy) ** 2 * (3 - 2 * (y - iy));
    const top = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * sx;
    const bottom = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * sx;
    return top + (bottom - top) * sy;
  };
}

// Four noise layers from large to small give clouds their wisps.
function fbm(noise, x, y) {
  let value = 0;
  let amplitude = .5;
  for (let i = 0; i < 4; i++) {
    value += amplitude * noise(x, y);
    x = x * 2.03 + 17.3;
    y = y * 2.03 + 9.1;
    amplitude *= .5;
  }
  return value;
}

function smoothstep(edge0, edge1, value) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Deep blue, mid blue and the near-white glow of the brightest cores.
const NEBULA_PALETTE = [[14, 38, 108], [46, 108, 210], [214, 232, 255]];

// Builds the nebula at half resolution. Like recap: clouds are lit by two soft glows beside the content,
// their brightest cores heat toward white, and a blurred copy added on top makes them glow.
function makeNebula(width, height, seed) {
  const w = Math.ceil(width / 2);
  const h = Math.ceil(height / 2);
  const raw = document.createElement("canvas");
  raw.width = w;
  raw.height = h;
  const rawContext = raw.getContext("2d");
  const image = rawContext.createImageData(w, h);
  const pixels = image.data;
  const noise = valueNoise(seed);
  const random = seededRandom(seed + 7);
  const unit = 3.2 / Math.min(w, h);
  const [deep, mid, glow] = NEBULA_PALETTE;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x * unit;
      const py = y * unit;
      const warpX = fbm(noise, px + 3.1, py + 1.7);
      const warpY = fbm(noise, px + 8.3, py + 2.8);
      const cloud = fbm(noise, px + 1.8 * warpX, py + 1.8 * warpY);
      const lane = fbm(noise, px * 2.4 + 5.2, py * 2.4 + 1.3);
      // Two soft light sources sit off the content column (lower left, upper right); their falloff is
      // measured in short-side units so the glow keeps the same size on phones and wide screens.
      const short = Math.min(w, h);
      const lightA = Math.exp(-(((x - w * .1) / short) ** 2 + ((y - h * .95) / short) ** 2) / .28);
      const lightB = Math.exp(-(((x - w * .92) / short) ** 2 + ((y - h * .08) / short) ** 2) / .2);
      const light = Math.min(1, lightA + .8 * lightB);
      const shape = smoothstep(.3, .78, cloud) * (1 - .5 * smoothstep(.5, .72, lane));
      const density = shape * (.12 + .88 * light);
      const tint = smoothstep(.3, .7, fbm(noise, px * .6 + 11, py * .6 + 4));
      const core = smoothstep(.35, .95, light) * smoothstep(.35, .8, cloud) * .75;
      const grain = (random() - .5) * density;
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const base = deep[c] + (mid[c] - deep[c]) * tint;
        pixels[i + c] = base + (glow[c] - base) * core + (random() - .5) * density * 80;
      }
      pixels[i + 3] = 255 * Math.min(1, density * .55 + core * .35 + grain * .2);
    }
  }
  rawContext.putImageData(image, 0, 0);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext("2d");
  context.drawImage(raw, 0, 0);
  // Bloom: a blurred copy added with "lighter" (skipped where canvas filters are unsupported).
  if ("filter" in context) {
    context.globalCompositeOperation = "lighter";
    context.globalAlpha = .5;
    context.filter = `blur(${Math.round(Math.min(w, h) / 40)}px)`;
    context.drawImage(raw, 0, 0);
  }
  return canvas;
}

// Card grain: a light layer everywhere, stronger inside the nebula.
function addGrain(context, width, height, amount) {
  const image = context.getImageData(0, 0, width, height);
  const pixels = image.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const light = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 765;
    const noise = (Math.random() - .5) * amount * (.5 + light * 3);
    pixels[i] += noise;
    pixels[i + 1] += noise;
    pixels[i + 2] += noise;
  }
  context.putImageData(image, 0, 0);
}

// The nebula is drawn once into its own canvas and drifted by CSS, so the drift costs no repaint. This canvas
// only redraws the twinkling stars (about 30 fps) and pauses while a page is sliding.
function startSky() {
  const canvas = document.getElementById("sky");
  const context = canvas.getContext("2d");
  const nebulaCanvas = document.getElementById("nebula");
  const starLayer = document.createElement("canvas");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let twinkling = [];
  let ratio = 1;
  let lastFrame = 0;
  let stillDrawn = false;
  let resizeTimer;
  function build() {
    ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = starLayer.width = innerWidth * ratio;
    canvas.height = starLayer.height = innerHeight * ratio;
    // 10% larger than the screen so the drift never shows an edge.
    const cloud = makeNebula(innerWidth * 1.1, innerHeight * 1.1, 2026);
    nebulaCanvas.width = cloud.width;
    nebulaCanvas.height = cloud.height;
    nebulaCanvas.getContext("2d").drawImage(cloud, 0, 0);
    const layer = starLayer.getContext("2d");
    layer.setTransform(ratio, 0, 0, ratio, 0, 0);
    const stars = makeStars(innerWidth, innerHeight, 2026);
    stars.filter(star => !star.twinkles).forEach(star => drawStar(layer, star, 1, 1, true));
    twinkling = stars.filter(star => star.twinkles);
    stillDrawn = false;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const still = reduced.matches || document.documentElement.dataset.motionStyle === "off";
    if (still ? stillDrawn : now - lastFrame < 33 || now < (window.skyQuietUntil || 0)) return;
    lastFrame = now;
    stillDrawn = still;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(starLayer, 0, 0);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    twinkling.forEach(star => drawStar(context, star, 1, twinkleAt(star, still ? null : now / 1000), true));
  }
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(build, 200);
  });
  reduced.addEventListener("change", () => { stillDrawn = false; });
  build();
  requestAnimationFrame(frame);
}

function renderCard() {
  const canvas = document.getElementById("sharePreview");
  const context = canvas.getContext("2d");
  context.fillStyle = "#05060c";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(makeNebula(canvas.width, canvas.height, 2026), 0, 0, canvas.width, canvas.height);
  // Card stars skip spikes so they never cross the text.
  makeStars(canvas.width / 2.5, canvas.height / 2.5, 2026).forEach(star => drawStar(context, star, 2.5, 1, false));
  addGrain(context, canvas.width, canvas.height, 22);
  context.fillStyle = "#a8a29e";
  context.font = '700 34px system-ui, sans-serif';
  context.fillText(recap.sample ? "Threads Wrapped · 示範資料" : "Threads 年度回顧", 90, 150, 900);
  context.fillStyle = "#fafaf9";
  context.font = '900 170px Georgia, serif';
  context.fillText(recap.year, 86, 330, 900);
  context.font = '900 120px Georgia, serif';
  context.fillText("Wrapped", 86, 470, 900);
  context.font = '500 44px system-ui, sans-serif';
  const handle = recap.profile.handle ? ` @${recap.profile.handle.replace(/^@/, "")}` : "";
  context.fillText(recap.profile.name + handle, 90, 560, 900);
  context.font = '400 30px system-ui, sans-serif';
  context.fillStyle = "#d6d3d1";
  context.fillText(`${recap.period.start}–${recap.period.end}`, 90, 615, 900);
  totalStats().forEach(([value, label], i) => {
    const x = 90 + i % 2 * 470;
    const y = 790 + Math.floor(i / 2) * 190;
    context.fillStyle = "#fafaf9";
    context.font = '900 64px system-ui, sans-serif';
    context.fillText(knownNumber(value) ? numberFormat.format(value) : "—", x, y, 420);
    context.fillStyle = "#a8a29e";
    context.font = '400 34px system-ui, sans-serif';
    context.fillText(label, x, y + 56, 420);
  });
  const percent = nonFollowerPercent();
  if (percent !== null) {
    context.font = '500 38px system-ui, sans-serif';
    context.fillText(`${percent.toFixed(1)}% 的瀏覽來自非追蹤者`, 90, 1275, 900);
  }
}

async function shareCard() {
  if (!shareFile || !navigator.share) return downloadCard();
  try {
    await navigator.share({files: [shareFile], title: `${recap.year} Threads Wrapped`, text: shareCaption()});
  } catch (error) {
    if (error.name === "AbortError") return;
    shareFile = null;
    document.getElementById("downloadCard").textContent = "下載圖卡";
    showToast("分享失敗，請下載圖卡後分享");
  }
}

function downloadCard() {
  document.getElementById("sharePreview").toBlob(blob => {
    if (!blob) return showToast("圖卡產生失敗，請再試一次");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `threads-wrapped-${recap.year}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    showToast("圖卡已送出下載");
  }, "image/png");
}

previous.innerHTML = navIcons.previous;
previous.addEventListener("click", () => go(current - 1));
next.addEventListener("click", () => go(current === pages.length - 1 ? 0 : current + 1));
document.addEventListener("keydown", event => {
  if (event.target.matches("input, textarea, select, [contenteditable]")) return;
  if (event.key === "ArrowRight") go(current + 1);
  if (event.key === "ArrowLeft") go(current - 1);
});
stage.addEventListener("touchstart", event => {
  if (event.target.closest("input, textarea, button")) {
    touchStart = null;
    return;
  }
  touchStart = event.touches.length === 1 ? {x: event.touches[0].clientX, y: event.touches[0].clientY} : null;
}, {passive: true});
stage.addEventListener("touchcancel", () => { touchStart = null; }, {passive: true});
stage.addEventListener("touchend", event => {
  if (!touchStart) return;
  const dx = event.changedTouches[0].clientX - touchStart.x;
  const dy = event.changedTouches[0].clientY - touchStart.y;
  touchStart = null;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) go(current + (dx < 0 ? 1 : -1));
}, {passive: true});

document.getElementById("dataFile").addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    validateData(data);
    render(data);
    showToast("回顧已載入");
  } catch (error) {
    showToast(`載入失敗，${error.message}`);
  }
  event.target.value = "";
});

startSky();

fetch("data.example.json", {cache: "no-cache"}).then(response => {
  if (!response.ok) throw new Error("示範資料讀取失敗。");
  return response.json();
}).then(data => {
  // A local import may finish before the example request.
  if (!recap) render(data);
}).catch(() => {
  if (!recap) document.getElementById("loadStatus").textContent = "請按「載入資料」選擇回顧 JSON。";
});
