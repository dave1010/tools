import { ianaZones } from './iana-zones.js';

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;
const minTime = Date.parse('0002-01-02T00:00Z');
const maxTime = Date.parse('9998-12-30T23:59Z');

const lanes = document.getElementById('lanes');
const timestamp = document.getElementById('timestamp');
const timezoneInput = document.getElementById('timezone-input');
const suggestions = document.getElementById('timezone-suggestions');
const workStart = document.getElementById('work-start');
const workEnd = document.getElementById('work-end');
const jumpForm = document.getElementById('jump-form');
const jumpZone = document.getElementById('jump-zone');
const jumpTime = document.getElementById('jump-time');
const jumpMessage = document.getElementById('jump-message');

const supportedZones = new Set([
  ...Object.keys(ianaZones),
  ...(Intl.supportedValuesOf?.('timeZone') ?? []),
]);
const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
supportedZones.add(localZone);
const zoneNames = new Map();
for (const zone of [...supportedZones].sort()) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    zoneNames.set(zone.toLowerCase(), zone);
    suggestions.append(new Option(zone));
  } catch {
    // The browser's time zone data may be older than the bundled IANA list.
  }
}

function readSettings() {
  const params = new URLSearchParams(location.search);
  if (['tz', 'at', 'workStart', 'workEnd'].some((key) => params.has(key))) return params;
  try {
    return new URLSearchParams(localStorage.getItem('multi-timezone-visualizer') || '');
  } catch {
    return params;
  }
}

const settings = readSettings();
const zones = [...new Set(settings.getAll('tz').map((zone) => zoneNames.get(zone.toLowerCase())).filter(Boolean))];
if (!zones.length) zones.push(localZone);
const clockPattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
for (const input of [workStart, workEnd]) {
  const value = settings.get(input === workStart ? 'workStart' : 'workEnd');
  if (clockPattern.test(value)) input.value = value;
}

function withinTimeline(time) {
  return time >= minTime && time <= maxTime;
}

const savedTime = Date.parse(settings.get('at'));
let live = !withinTimeline(savedTime);
let focusTime = live ? Date.now() : savedTime;
let drag;

function saveSettings(remember = false) {
  const url = new URL(location.href);
  for (const key of ['tz', 'at', 'workStart', 'workEnd']) url.searchParams.delete(key);
  const preferences = new URLSearchParams();
  for (const zone of zones) preferences.append('tz', zone);
  preferences.set('workStart', workStart.value || workStart.defaultValue);
  preferences.set('workEnd', workEnd.value || workEnd.defaultValue);
  for (const [key, value] of preferences) url.searchParams.append(key, value);
  if (!live) url.searchParams.set('at', new Date(Math.floor(focusTime / minute) * minute).toISOString());
  if (url.href !== location.href) history.replaceState(null, '', url);
  if (remember) {
    try {
      localStorage.setItem('multi-timezone-visualizer', preferences.toString());
    } catch {
      // The URL also works when storage is unavailable.
    }
  }
}

const formatters = new Map();

function zonedParts(time, zone) {
  if (!formatters.has(zone)) {
    formatters.set(zone, new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hourCycle: 'h23', weekday: 'short', timeZoneName: 'short',
    }));
  }
  const parts = Object.fromEntries(formatters.get(zone).formatToParts(time)
    .map(({ type, value }) => [type, value]));
  const date = [parts.year.padStart(4, '0'), parts.month, parts.day].join('-');
  const clock = `${parts.hour}:${parts.minute}`;
  const wallTime = Date.parse(`${date}T${clock}:${parts.second}Z`);
  return { ...parts, date, clock, wallTime, offset: wallTime - Math.floor(time / 1000) * 1000 };
}

function formatOffset(offset) {
  const hoursAndMinutes = new Date(Math.abs(offset)).toISOString().slice(11, 16);
  return `UTC${offset < 0 ? '−' : '+'}${hoursAndMinutes}`;
}

function offsetsNear(wallTime, zone) {
  return new Set([-day, 0, day].map((delta) => zonedParts(wallTime + delta, zone).offset));
}

function wallTimeCandidates(wallTime, zone, offsets) {
  return [...offsets].map((offset) => wallTime - offset)
    .filter((time) => zonedParts(time, zone).wallTime === wallTime)
    .sort((a, b) => a - b);
}

function workBoundary(wallTime, zone, offsets) {
  // Advance a boundary in a clock gap by the size of the offset change.
  return wallTimeCandidates(wallTime, zone, offsets)[0] ?? wallTime - Math.min(...offsets);
}

function clockOffset(input) {
  const [hours, minutes] = (input.value || input.defaultValue).split(':').map(Number);
  return hours * hour + minutes * minute;
}

function zoneLocation(zone) {
  const entry = Object.hasOwn(ianaZones, zone) ? ianaZones[zone] : null;
  return typeof entry === 'string' ? zoneLocation(entry) : entry;
}

function estimateDaylight(localDay, localNoon, coordinates) {
  const [latitude, longitude] = coordinates;
  const radians = Math.PI / 180;
  const date = new Date(localDay);
  date.setUTCMonth(0, 1);
  const dayOfYear = (localDay - date.getTime()) / day;
  // NOAA fractional-year approximation for declination and equation of time.
  const angle = 2 * Math.PI * dayOfYear / 365;
  const equation = 229.18 * (0.000075 + 0.001868 * Math.cos(angle) - 0.032077 * Math.sin(angle)
    - 0.014615 * Math.cos(2 * angle) - 0.040849 * Math.sin(2 * angle));
  const declination = 0.006918 - 0.399912 * Math.cos(angle) + 0.070257 * Math.sin(angle)
    - 0.006758 * Math.cos(2 * angle) + 0.000907 * Math.sin(2 * angle)
    - 0.002697 * Math.cos(3 * angle) + 0.00148 * Math.sin(3 * angle);
  const lat = latitude * radians;
  const cosine = (Math.cos(90.833 * radians) - Math.sin(lat) * Math.sin(declination))
    / (Math.cos(lat) * Math.cos(declination));
  if (cosine >= 1) return { polar: 'Polar night' };
  if (cosine <= -1) return { polar: 'Midnight sun' };
  const utcNoon = localDay + (720 - 4 * longitude - equation) * minute;
  // Pick the solar noon closest to local civil noon, including across the date line.
  const solarNoon = utcNoon + Math.round((localNoon - utcNoon) / day) * day;
  const halfDaylight = Math.acos(cosine) / radians * 4 * minute;
  return { sunrise: solarNoon - halfDaylight, sunset: solarNoon + halfDaylight };
}

function dayDetails(localDay, zone) {
  const offsets = offsetsNear(localDay + 12 * hour, zone);
  const boundary = (wallTime) => workBoundary(wallTime, zone, offsets);
  const start = boundary(localDay);
  const end = boundary(localDay + day);
  const coordinates = zoneLocation(zone);
  const solar = coordinates ? estimateDaylight(localDay, boundary(localDay + 12 * hour), coordinates) : null;
  const ticks = [];
  for (let hours = 0; hours < 24; hours += 4) {
    for (const time of wallTimeCandidates(localDay + hours * hour, zone, offsets)) {
      ticks.push({ time, label: `${String(hours).padStart(2, '0')}:00` });
    }
  }
  return { boundary, start, end, solar, ticks };
}

function timeBlock(start, end, windowStart, color) {
  const left = Math.max(0, (start - windowStart) * 100 / day);
  const right = Math.min(100, (end - windowStart) * 100 / day);
  if (left >= right) return null;
  const block = document.createElement('div');
  block.style.cssText = `position:absolute;inset-block:0;left:${left}%;width:${right - left}%;background:${color}`;
  return block;
}

function localMidnight({ wallTime }) {
  return Math.floor(wallTime / day) * day;
}

function updateLane(zone, lane) {
  const local = zonedParts(focusTime, zone);
  const windowStart = focusTime - 12 * hour;
  const windowEnd = windowStart + day;
  const firstDay = localMidnight(zonedParts(windowStart, zone));
  const lastDay = localMidnight(zonedParts(windowEnd, zone));
  const centerDay = localMidnight(local);
  const startWork = clockOffset(workStart);
  const endWork = clockOffset(workEnd);
  const daylight = [];
  const work = [];
  const labels = [];
  const solarMarkers = [];
  const availableDays = new Set();

  lane.time.textContent = `${local.weekday} ${local.date} · ${local.clock} · ${local.timeZoneName} · ${formatOffset(local.offset)}`;
  lane.center.textContent = live ? 'Now' : 'Selected time';
  lane.track.style.background = zoneLocation(zone) ? '#312e81' : '#475569';

  // Include the neighboring dates for overnight shifts and daylight crossing midnight.
  for (let date = firstDay - day; date <= lastDay + day; date += day) {
    availableDays.add(date);
    if (!lane.days.has(date)) lane.days.set(date, dayDetails(date, zone));
    const { boundary, start, end, solar, ticks } = lane.days.get(date);
    if (solar?.polar === 'Midnight sun') {
      daylight.push(timeBlock(start, end, windowStart, '#fcd34d'));
    } else if (solar && !solar.polar) {
      daylight.push(timeBlock(solar.sunrise, solar.sunset, windowStart,
        'linear-gradient(90deg, #fb923c, #fde68a 18%, #fde68a 82%, #fb923c)'));
      for (const time of [solar.sunrise, solar.sunset]) {
        if (time < windowStart || time > windowEnd) continue;
        const marker = document.createElement('span');
        marker.style.cssText = `position:absolute;left:${(time - windowStart) * 100 / day}%;top:0;height:35%;border-left:2px solid #fff7ed`;
        solarMarkers.push(marker);
      }
    }
    if (date === centerDay) {
      lane.sun.textContent = solar?.polar ?? (solar
        ? `Sunrise ≈ ${zonedParts(solar.sunrise, zone).clock} · Sunset ≈ ${zonedParts(solar.sunset, zone).clock}`
        : 'Sunrise and sunset unavailable for this zone');
    }

    const weekday = new Date(date).getUTCDay();
    if (weekday > 0 && weekday < 6 && startWork !== endWork) {
      const endDate = date + (endWork < startWork ? day : 0);
      work.push(timeBlock(boundary(date + startWork), boundary(endDate + endWork), windowStart, '#34d399'));
    }
    for (const { time, label } of ticks) {
      if (time < windowStart || time >= windowEnd) continue;
      const percent = (time - windowStart) * 100 / day;
      const tick = document.createElement('span');
      tick.className = 'absolute bottom-0 whitespace-nowrap rounded bg-white px-0.5 text-[10px] font-medium text-slate-900';
      tick.style.left = `clamp(15px, ${percent}%, calc(100% - 15px))`;
      tick.style.transform = 'translateX(-50%)';
      tick.textContent = label;
      labels.push(tick);
    }
  }

  for (const date of lane.days.keys()) {
    if (!availableDays.has(date)) lane.days.delete(date);
  }
  lane.daylight.replaceChildren(...daylight.filter(Boolean), ...solarMarkers);
  lane.work.replaceChildren(...work.filter(Boolean));
  lane.ticks.replaceChildren(...labels);
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

const laneViews = new Map();

function render() {
  timestamp.textContent = `Centered at ${new Date(focusTime).toISOString().replace('T', ' ').slice(0, 16)} UTC`;
  for (const [zone, lane] of laneViews) updateLane(zone, lane);
  if (!jumpTime.matches(':focus')) updateJumpTime();
}

function updateJumpTime() {
  const local = zonedParts(focusTime, jumpZone.value);
  jumpTime.value = `${local.date}T${local.clock}`;
}

function bindDrag(track) {
  track.addEventListener('pointerdown', (event) => {
    if (drag || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    drag = {
      pointer: event.pointerId,
      startX: event.clientX,
      startTime: focusTime,
      width: track.getBoundingClientRect().width,
      moved: false,
    };
    track.setPointerCapture(event.pointerId);
  });

  track.addEventListener('pointermove', (event) => {
    if (drag?.pointer !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) < 3) return;
    drag.moved = true;
    const target = Math.round((drag.startTime - dx * day / drag.width) / minute) * minute;
    focusTime = Math.min(maxTime, Math.max(minTime, target));
    live = false;
    jumpMessage.hidden = true;
    render();
  });

  function endDrag(event) {
    if (drag?.pointer !== event.pointerId) return;
    if (drag.moved) saveSettings();
    drag = null;
  }

  track.addEventListener('pointerup', endDrag);
  track.addEventListener('pointercancel', endDrag);
  track.addEventListener('lostpointercapture', endDrag);
}

function createLane(zone) {
  const article = element('article', 'rounded-lg border border-slate-200 p-2');
  const top = element('div', 'mb-2 flex items-start justify-between gap-2 text-xs');
  const label = element('div', 'min-w-0');
  const name = element('h2', 'break-words font-semibold text-slate-900', zone);
  const time = element('p', 'text-slate-600');
  const sun = element('p', 'text-slate-600');
  label.append(name, time, sun);
  const remove = element('button', 'btn btn-secondary py-0.5 text-xs', 'Remove');
  remove.setAttribute('aria-label', `Remove ${zone}`);
  remove.disabled = zones.length === 1;
  remove.addEventListener('click', () => {
    zones.splice(zones.indexOf(zone), 1);
    renderZones();
    saveSettings(true);
  });
  top.append(label, remove);

  const track = element('div', 'relative h-16 cursor-ew-resize overflow-hidden rounded border border-slate-300');
  track.style.touchAction = 'pan-y';
  track.setAttribute('aria-hidden', 'true');
  const daylight = element('div', 'pointer-events-none absolute inset-0');
  const work = element('div', 'pointer-events-none absolute inset-x-0 top-1/2 h-1.5');
  const marker = element('div', 'pointer-events-none absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-rose-500');
  const center = element('div', 'pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 whitespace-nowrap rounded-b bg-rose-700 px-1 text-[10px] font-semibold text-white');
  const ticks = element('div', 'pointer-events-none absolute inset-0');
  track.append(daylight, work, marker, center, ticks);
  bindDrag(track);

  article.append(top, track);
  return { article, track, time, sun, daylight, work, center, ticks, days: new Map() };
}

function renderZones() {
  const previous = jumpZone.value;
  jumpZone.replaceChildren(...zones.map((zone) => new Option(zone, zone)));
  if (zones.includes(previous)) jumpZone.value = previous;
  jumpMessage.hidden = true;
  laneViews.clear();
  for (const zone of zones) laneViews.set(zone, createLane(zone));
  lanes.replaceChildren(...Array.from(laneViews.values(), ({ article }) => article));
  render();
}

function addZone() {
  const value = timezoneInput.value.trim();
  if (!value) return;
  const zone = zoneNames.get(value.toLowerCase());
  if (!zone || zones.includes(zone)) {
    timezoneInput.setCustomValidity(zone ? 'This time zone is already displayed.' : 'Choose an IANA time zone supported by your browser.');
    timezoneInput.reportValidity();
    return;
  }
  zones.push(zone);
  timezoneInput.value = '';
  renderZones();
  saveSettings(true);
}

document.getElementById('add-timezone').addEventListener('click', addZone);
timezoneInput.addEventListener('input', () => timezoneInput.setCustomValidity(''));
timezoneInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    addZone();
  }
});

jumpZone.addEventListener('change', () => {
  jumpMessage.hidden = true;
  updateJumpTime();
});
jumpTime.addEventListener('input', () => {
  jumpMessage.hidden = true;
});
jumpForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const zone = jumpZone.value;
  const requested = Date.parse(`${jumpTime.value}Z`);
  const candidates = wallTimeCandidates(requested, zone, offsetsNear(requested, zone));
  const [target] = candidates;
  if (!withinTimeline(target)) {
    jumpMessage.textContent = candidates.length
      ? 'Choose a date within the timeline range.'
      : 'That local time is skipped by a clock change. Choose another time.';
    jumpMessage.hidden = false;
    return;
  }
  focusTime = target;
  live = false;
  jumpMessage.textContent = 'This local time occurs twice. Showing the earlier occurrence.';
  jumpMessage.hidden = candidates.length < 2;
  render();
  saveSettings();
});

for (const input of [workStart, workEnd]) {
  input.addEventListener('change', () => {
    if (!input.value) input.value = input.defaultValue;
    render();
    saveSettings(true);
  });
}

document.getElementById('reset-now').addEventListener('click', () => {
  live = true;
  focusTime = Date.now();
  jumpMessage.hidden = true;
  render();
  saveSettings();
});

setInterval(() => {
  if (!live || drag) return;
  focusTime = Date.now();
  render();
}, 30_000);

renderZones();
