import './styles/main.css';
import {
  CREATION_DAYS,
  getEnochGateForDay,
  LANDMARKS,
  LAYERS,
  type Citation,
  type LandmarkInfo,
  type LayerId,
} from './data/cosmosData';
import { BiblicalCosmosScene, type CameraPreset } from './scene/BiblicalCosmosScene';

// State
let currentMode: 'standard' | 'creation' | 'flood' = 'standard';
let currentCreationDay = 1;
let isPlaying = true;
let speedHoursPerSec = 1.0; // 1 hr/s default
let dayOfYear = 80; // Spring Equinox (Mar 21)
let solarHour = 12.0; // Jerusalem Noon
let selectedLayerId: LayerId | null = 'firmament';
let selectedLandmarkId: string | null = null;
const layerVisibility: Record<LayerId, boolean> = {
  throne: true,
  watersAbove: true,
  firmament: true,
  gatesWindows: true,
  luminaries: true,
  earth: true,
  pillars: true,
  tehom: true,
  sheol: true,
};

// DOM references
const canvas = document.getElementById('cosmos-canvas') as HTMLCanvasElement;
const loadingVeil = document.getElementById('loading-veil')!;
const leftDrawer = document.getElementById('left-drawer')!;
const rightDrawer = document.getElementById('right-drawer')!;
const expandLeftTab = document.getElementById('expand-left-tab')!;
const expandRightTab = document.getElementById('expand-right-tab')!;
const layerListEl = document.getElementById('layer-list')!;
const landmarkChipsEl = document.getElementById('landmark-chips')!;
const explodeSlider = document.getElementById('explode-slider') as HTMLInputElement;
const explodeVal = document.getElementById('explode-val')!;
const daySlider = document.getElementById('day-slider') as HTMLInputElement;
const hourSlider = document.getElementById('hour-slider') as HTMLInputElement;
const dayLabel = document.getElementById('day-label')!;
const hourLabel = document.getElementById('hour-label')!;
const telemetryText = document.getElementById('telemetry-text')!;
const playBtn = document.getElementById('play-btn')!;
const playIcon = document.getElementById('play-icon')!;
const creationBanner = document.getElementById('creation-banner')!;
const creationDaysBtns = document.getElementById('creation-days-btns')!;
const creationDayTitle = document.getElementById('creation-day-title')!;
const creationDayRef = document.getElementById('creation-day-ref')!;
const floodBanner = document.getElementById('flood-banner')!;
const floodSlider = document.getElementById('flood-slider') as HTMLInputElement;
const floodVal = document.getElementById('flood-val')!;

// Inspector DOM
const inspEyebrow = document.getElementById('inspector-eyebrow')!;
const inspTitle = document.getElementById('inspector-title')!;
const inspOrig = document.getElementById('inspector-orig')!;
const inspTranslit = document.getElementById('inspector-translit')!;
const inspDesc = document.getElementById('inspector-desc')!;
const inspCitations = document.getElementById('inspector-citations')!;
const inspActionWrap = document.getElementById('inspector-action-wrap')!;
const inspActionBtn = document.getElementById('inspector-action-btn')!;

// Tooltip DOM
const tooltip = document.getElementById('hover-tooltip')!;
const ttTitle = document.getElementById('tt-title')!;
const ttSub = document.getElementById('tt-sub')!;
const ttMeta = document.getElementById('tt-meta')!;

// Collapse drawers by default on narrow mobile screens so the 3D canvas breathes
const isMobile = window.innerWidth <= 960;
if (isMobile) {
  leftDrawer.classList.add('collapsed');
  rightDrawer.classList.add('collapsed');
}

const cosmos = new BiblicalCosmosScene(canvas, {
  onSelectLayer: (id) => {
    selectLayer(id);
    if (window.innerWidth <= 960) {
      rightDrawer.classList.remove('collapsed');
      leftDrawer.classList.add('collapsed');
    }
  },
  onSelectLandmark: (lm) => {
    selectLandmark(lm);
    cosmos.flyToLandmark(lm);
    if (window.innerWidth <= 960) {
      rightDrawer.classList.remove('collapsed');
      leftDrawer.classList.add('collapsed');
    }
  },
  onHover: (payload) => {
    if (!payload) {
      tooltip.classList.add('hidden');
      return;
    }
    ttTitle.textContent = payload.title;
    ttSub.textContent = payload.subtitle;
    ttMeta.textContent = payload.meta;
    tooltip.classList.remove('hidden');
    const pad = 16;
    const tx = Math.min(window.innerWidth - 260, payload.clientX + pad);
    const ty = Math.min(window.innerHeight - 110, payload.clientY + pad);
    tooltip.style.left = `${tx}px`;
    tooltip.style.top = `${ty}px`;
  },
  onReady: () => {
    loadingVeil.classList.add('fade-out');
  },
});

function renderCitations(citations: Citation[]): void {
  inspCitations.innerHTML = '';
  for (const c of citations) {
    const card = document.createElement('article');
    card.className = `citation-card ${c.source}`;
    const tag = c.source === 'enoch' ? '1 Enoch' : c.source === 'apocrypha' ? 'Apocrypha' : 'Bible';
    card.innerHTML = `
      <div class="citation-ref">
        <strong>${c.ref}</strong>
        <span class="citation-tag">${tag}</span>
      </div>
      <p class="citation-quote">“${c.quote}”</p>
    `;
    inspCitations.appendChild(card);
  }
}

function selectLayer(id: LayerId): void {
  selectedLayerId = id;
  selectedLandmarkId = null;
  const info = LAYERS.find((l) => l.id === id);
  if (!info) return;

  inspEyebrow.textContent = 'COSMIC LAYER';
  inspTitle.textContent = info.name;
  inspOrig.textContent = info.origScript;
  inspTranslit.textContent = `${info.translit} — “${info.meaning}”`;
  inspDesc.textContent = info.description;
  renderCitations(info.citations);

  if (info.actionLabel && info.actionType) {
    inspActionWrap.classList.remove('hidden');
    inspActionBtn.textContent = info.actionLabel;
    inspActionBtn.classList.toggle(
      'active',
      (info.actionType === 'follow-moon' && cosmos.getFollowMode() === 'moon') ||
        (info.actionType === 'follow-sun' && cosmos.getFollowMode() === 'sun')
    );
    inspActionBtn.onclick = () => {
      if (info.actionType === 'follow-moon') {
        const next = cosmos.getFollowMode() === 'moon' ? 'none' : 'moon';
        cosmos.setFollowMode(next);
        inspActionBtn.classList.toggle('active', next === 'moon');
        inspActionBtn.textContent = next === 'moon' ? 'Following the Moon (Stop)' : 'Follow the Moon';
      } else if (info.actionType === 'fly-throne') {
        activateCameraPreset('throne');
      } else if (info.actionType === 'fly-sheol') {
        activateCameraPreset('cut');
      }
    };
  } else {
    inspActionWrap.classList.add('hidden');
  }

  refreshLayerListHighlight();
  refreshLandmarkChipsHighlight();
}

function selectLandmark(lm: LandmarkInfo): void {
  selectedLandmarkId = lm.id;
  selectedLayerId = null;

  inspEyebrow.textContent = 'SACRED LANDMARK';
  inspTitle.textContent = lm.name;
  inspOrig.textContent = lm.origScript;
  inspTranslit.textContent = `${lm.translit} — “${lm.meaning}”`;
  inspDesc.textContent = lm.description;
  renderCitations(lm.citations);

  inspActionWrap.classList.remove('hidden');
  inspActionBtn.classList.remove('active');
  inspActionBtn.textContent = `Fly to ${lm.name.split(' & ')[0]}`;
  inspActionBtn.onclick = () => cosmos.flyToLandmark(lm);

  refreshLayerListHighlight();
  refreshLandmarkChipsHighlight();
}

function buildLayerList(): void {
  layerListEl.innerHTML = '';
  for (const layer of LAYERS) {
    const row = document.createElement('div');
    row.className = 'layer-row';
    row.dataset.id = layer.id;

    const dot = document.createElement('span');
    dot.className = 'layer-dot';
    dot.style.color = layer.color;
    dot.style.background = layer.color;

    const info = document.createElement('div');
    info.className = 'layer-info';
    info.innerHTML = `
      <span class="layer-name">${layer.name}</span>
      <span class="layer-sub">${layer.subtitle}</span>
    `;

    const toggle = document.createElement('button');
    toggle.className = 'layer-toggle';
    toggle.title = 'Toggle visibility';
    toggle.textContent = '👁';
    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      layerVisibility[layer.id] = !layerVisibility[layer.id];
      cosmos.setLayerVisible(layer.id, layerVisibility[layer.id]);
      toggle.classList.toggle('off', !layerVisibility[layer.id]);
    });

    row.addEventListener('click', () => selectLayer(layer.id));
    row.append(dot, info, toggle);
    layerListEl.appendChild(row);
  }
}

function refreshLayerListHighlight(): void {
  layerListEl.querySelectorAll('.layer-row').forEach((el) => {
    const id = (el as HTMLElement).dataset.id as LayerId;
    el.classList.toggle('selected', id === selectedLayerId);
    const btn = el.querySelector('.layer-toggle');
    if (btn) btn.classList.toggle('off', !layerVisibility[id]);
  });
}

function buildLandmarkChips(): void {
  landmarkChipsEl.innerHTML = '';
  for (const lm of LANDMARKS) {
    const btn = document.createElement('button');
    btn.className = 'landmark-chip';
    btn.dataset.id = lm.id;
    btn.textContent = lm.name.split(' & ')[0].replace(' (Horeb)', '');
    btn.addEventListener('click', () => {
      selectLandmark(lm);
      cosmos.flyToLandmark(lm);
    });
    landmarkChipsEl.appendChild(btn);
  }
}

function refreshLandmarkChipsHighlight(): void {
  landmarkChipsEl.querySelectorAll('.landmark-chip').forEach((el) => {
    el.classList.toggle('active', (el as HTMLElement).dataset.id === selectedLandmarkId);
  });
}

function activateCameraPreset(preset: CameraPreset): void {
  document.querySelectorAll('.cam-btn').forEach((b) => {
    b.classList.toggle('active', (b as HTMLElement).dataset.cam === preset);
  });
  cosmos.setCameraPreset(preset);
}

// Camera Buttons
document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const preset = (btn as HTMLElement).dataset.cam as CameraPreset;
    activateCameraPreset(preset);
  });
});

// Biblical Mode Switcher
function setMode(mode: 'standard' | 'creation' | 'flood'): void {
  currentMode = mode;
  document.querySelectorAll('.mode-btn').forEach((b) => {
    b.classList.toggle('active', (b as HTMLElement).dataset.mode === mode);
  });

  creationBanner.classList.toggle('hidden', mode !== 'creation');
  floodBanner.classList.toggle('hidden', mode !== 'flood');

  if (mode === 'standard') {
    cosmos.setFloodLevel(0);
    (Object.keys(layerVisibility) as LayerId[]).forEach((id) => {
      layerVisibility[id] = true;
      cosmos.setLayerVisible(id, true);
    });
    refreshLayerListHighlight();
  } else if (mode === 'creation') {
    cosmos.setFloodLevel(0);
    applyCreationDay(currentCreationDay);
  } else if (mode === 'flood') {
    (Object.keys(layerVisibility) as LayerId[]).forEach((id) => {
      layerVisibility[id] = true;
      cosmos.setLayerVisible(id, true);
    });
    refreshLayerListHighlight();
    const lvl = Number(floodSlider.value) / 100;
    cosmos.setFloodLevel(lvl);
    selectLayer('gatesWindows');
  }
}

document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = (btn as HTMLElement).dataset.mode as 'standard' | 'creation' | 'flood';
    setMode(mode);
  });
});

// Creation Day Stepper
function buildCreationStepper(): void {
  creationDaysBtns.innerHTML = '';
  for (const d of CREATION_DAYS) {
    const b = document.createElement('button');
    b.className = 'day-pill';
    b.dataset.day = String(d.day);
    b.textContent = `Day ${d.day}`;
    b.addEventListener('click', () => applyCreationDay(d.day));
    creationDaysBtns.appendChild(b);
  }
}

function applyCreationDay(day: number): void {
  currentCreationDay = day;
  const info = CREATION_DAYS.find((d) => d.day === day)!;
  creationDayTitle.textContent = info.title;
  creationDayRef.textContent = info.ref;

  creationDaysBtns.querySelectorAll('.day-pill').forEach((el) => {
    el.classList.toggle('active', Number((el as HTMLElement).dataset.day) === day);
  });

  (Object.keys(layerVisibility) as LayerId[]).forEach((id) => {
    const vis = info.visibleLayers.includes(id);
    layerVisibility[id] = vis;
    cosmos.setLayerVisible(id, vis);
  });
  refreshLayerListHighlight();

  // Also show Creation Day details in Scripture Panel
  inspEyebrow.textContent = `SEVEN DAYS OF CREATION · ${info.ref}`;
  inspTitle.textContent = info.title;
  inspOrig.textContent = 'בְּרֵאשִׁית';
  inspTranslit.textContent = 'Bĕrēʾšît — “In the Beginning”';
  inspDesc.textContent = info.summary;
  inspActionWrap.classList.add('hidden');
  renderCitations(info.citations);
}

// Flood Slider
floodSlider.addEventListener('input', () => {
  const val = Number(floodSlider.value);
  floodVal.textContent = `${val}%`;
  if (currentMode === 'flood') {
    cosmos.setFloodLevel(val / 100);
  }
});

// Lifted Apart Slider
explodeSlider.addEventListener('input', () => {
  const val = Number(explodeSlider.value);
  explodeVal.textContent = `${val}%`;
  cosmos.setExplode(val / 100);
});

// Drawer Collapse/Expand
document.getElementById('collapse-left')!.addEventListener('click', () => {
  leftDrawer.classList.add('collapsed');
  expandLeftTab.classList.remove('hidden');
});
expandLeftTab.addEventListener('click', () => {
  leftDrawer.classList.remove('collapsed');
  expandLeftTab.classList.add('hidden');
});
document.getElementById('collapse-right')!.addEventListener('click', () => {
  rightDrawer.classList.add('collapsed');
  expandRightTab.classList.remove('hidden');
});
expandRightTab.addEventListener('click', () => {
  rightDrawer.classList.remove('collapsed');
  expandRightTab.classList.add('hidden');
});

// Mobile toggle buttons
document.getElementById('toggle-left-btn')!.addEventListener('click', () => {
  const willOpen = leftDrawer.classList.contains('collapsed');
  leftDrawer.classList.toggle('collapsed', !willOpen);
  if (willOpen) rightDrawer.classList.add('collapsed');
});
document.getElementById('toggle-right-btn')!.addEventListener('click', () => {
  const willOpen = rightDrawer.classList.contains('collapsed');
  rightDrawer.classList.toggle('collapsed', !willOpen);
  if (willOpen) leftDrawer.classList.add('collapsed');
});

// Timeline Controls
function formatHour(h: number): string {
  const norm = ((h % 24) + 24) % 24;
  const hh = Math.floor(norm).toString().padStart(2, '0');
  const mm = Math.floor((norm % 1) * 60).toString().padStart(2, '0');
  return `${hh}:${mm}`;
}

function syncTimelineUI(): void {
  const gateInfo = getEnochGateForDay(dayOfYear);
  const hStr = formatHour(solarHour);
  daySlider.value = String(Math.round(dayOfYear));
  hourSlider.value = String(solarHour.toFixed(2));
  dayLabel.textContent = `Day ${Math.round(dayOfYear)} (${gateInfo.monthLabel})`;
  hourLabel.textContent = hStr;
  telemetryText.textContent = `Sun in Enoch Gate ${gateInfo.gate} · ${gateInfo.direction} · Jerusalem Solar ${hStr}`;
  cosmos.setDayAndHour(dayOfYear, solarHour);
}

playBtn.addEventListener('click', () => {
  isPlaying = !isPlaying;
  playIcon.textContent = isPlaying ? '❚❚' : '▶';
});

document.querySelectorAll('.speed-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    speedHoursPerSec = Number((btn as HTMLElement).dataset.speed);
    document.querySelectorAll('.speed-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

document.querySelectorAll('.jump-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const j = (btn as HTMLElement).dataset.jump;
    if (j === 'spring') dayOfYear = 80;
    else if (j === 'summer') dayOfYear = 171;
    else if (j === 'winter') dayOfYear = 353;
    else if (j === 'noon') solarHour = 12.0;
    else if (j === 'midnight') solarHour = 0.0;
    syncTimelineUI();
  });
});

daySlider.addEventListener('input', () => {
  dayOfYear = Number(daySlider.value);
  syncTimelineUI();
});

hourSlider.addEventListener('input', () => {
  solarHour = Number(hourSlider.value);
  syncTimelineUI();
});

// Simulation Loop
let lastTick = performance.now();
function tick(now: number): void {
  const dt = Math.min((now - lastTick) / 1000, 0.1);
  lastTick = now;

  if (isPlaying) {
    if (speedHoursPerSec >= 24) {
      dayOfYear += (speedHoursPerSec / 24) * dt * 3.0;
      if (dayOfYear > 364) dayOfYear -= 364;
    } else {
      solarHour += speedHoursPerSec * dt;
      if (solarHour >= 24) {
        solarHour -= 24;
        dayOfYear = dayOfYear >= 364 ? 1 : dayOfYear + 1;
      }
    }
    syncTimelineUI();
  }
  requestAnimationFrame(tick);
}

// Initialize UI
buildLayerList();
buildLandmarkChips();
buildCreationStepper();
selectLayer('firmament');
syncTimelineUI();
requestAnimationFrame(tick);
