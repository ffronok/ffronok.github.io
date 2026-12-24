// Draws the travel map on the Travel page, and the small one on Home.
// Everything comes from this site, so no map service learns about your visitors.
(async function () {
  const root = document.getElementById('travel-map');
  const map = root.querySelector('.map');
  const svg = root.querySelector('svg');
  const layer = root.querySelector('.pins');
  const small = root.classList.contains('small');
  const trips = JSON.parse(document.getElementById('travel-data').textContent);

  let world;
  try {
    const answer = await fetch(root.dataset.world);
    if (!answer.ok) throw new Error(answer.status);
    world = await answer.json();
  } catch {
    root.hidden = true; // the list still has every trip
    return;
  }

  function element(tag, text, properties) {
    const node = Object.assign(document.createElement(tag), properties);
    if (text) node.textContent = text;
    return node;
  }

  /* ---------- Countries and places ---------- */
  const visited = new Set(trips.map(t => t.country));
  for (const [code, d] of Object.entries(world.countries)) {
    const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    shape.setAttribute('d', d);
    shape.setAttribute('class', visited.has(code) ? 'land visited' : 'land');
    svg.append(shape);
  }

  // One place for every city, with all its visits. Positions use the units of the drawing.
  const places = [];
  for (const trip of trips) {
    let place = places.find(p => p.city === trip.city && p.country === trip.country);
    if (!place) {
      const lat = trip.lat * Math.PI / 180;
      place = {
        id: places.length, city: trip.city, country: trip.country, name: trip.city + ', ' + trip.country_name, visits: [],
        x: (trip.lon + 180) / 360 * world.size,
        y: (0.5 - Math.log(Math.tan(Math.PI / 4 + lat / 2)) / (2 * Math.PI)) * world.size
      };
      places.push(place);
    }
    place.visits.push(trip);
  }
  const years = list => [...new Set(list.flatMap(p => p.visits.map(v => v.year)))].sort().join(', ');

  /* ---------- What part of the world is shown ---------- */
  // x and y are the middle, scale is how many pixels one unit of the drawing takes
  const view = { x: 0, y: 0, scale: 1, name: 'trips' };
  const degree = world.size / 360;
  const top = world.size * 0.12, bottom = world.size * 0.72; // leaves out the empty poles
  const closest = 300 / degree;
  let width, height;

  function fit(x1, y1, x2, y2, space) {
    const w = Math.max(1, width - space.left - space.right), h = Math.max(1, height - space.top - space.bottom);
    view.scale = Math.min(w / (x2 - x1 || 1), h / (y2 - y1 || 1));
    view.x = (x1 + x2) / 2 + (space.right - space.left) / 2 / view.scale;
    view.y = (y1 + y2) / 2 + (space.bottom - space.top) / 2 / view.scale;
  }
  function fitPlaces(list, smallest) {
    const xs = list.map(p => p.x), ys = list.map(p => p.y);
    const grow = v => { // a single city still shows the countries around it
      const more = Math.max(0, smallest * degree - (v[1] - v[0])) / 2;
      return [v[0] - more, v[1] + more];
    };
    const [x1, x2] = grow([Math.min(...xs), Math.max(...xs)]), [y1, y2] = grow([Math.min(...ys), Math.max(...ys)]);
    fit(x1, y1, x2, y2, small ? { top: 40, bottom: 40, left: 40, right: 60 } : { top: 50, bottom: 90, left: 50, right: Math.min(130, width / 5) });
  }
  function setView(name) {
    view.name = name;
    if (name === 'trips') fitPlaces(places, 12);
    if (name === 'world') fit(0, top, world.size, bottom, { top: 0, bottom: 0, left: 0, right: 0 });
    draw();
  }
  function zoom(factor, px = width / 2, py = height / 2) {
    const before = view.scale;
    view.scale *= factor;
    limit();
    // Keep the point under the fingers, or the middle, where it is
    view.x += (px - width / 2) * (1 / before - 1 / view.scale);
    view.y += (py - height / 2) * (1 / before - 1 / view.scale);
    view.name = '';
    draw();
  }
  function limit() {
    const all = Math.min(width / world.size, height / (bottom - top));
    view.scale = Math.max(all, Math.min(closest, view.scale));
    const hold = (value, from, to, half) => to - from <= half * 2 ? (from + to) / 2 : Math.max(from + half, Math.min(to - half, value));
    view.x = hold(view.x, 0, world.size, width / 2 / view.scale);
    view.y = hold(view.y, top, bottom, height / 2 / view.scale);
  }

  /* ---------- Pins ---------- */
  const pins = new Map(); // the same pins are reused, so the keyboard keeps its place

  function groups() {
    const near = 46 / view.scale;
    const found = [];
    for (const place of places) {
      const group = small ? null : found.find(g => Math.hypot(g.x - place.x, g.y - place.y) < near);
      if (!group) { found.push({ x: place.x, y: place.y, list: [place] }); continue; }
      group.list.push(place);
      group.x = group.list.reduce((sum, p) => sum + p.x, 0) / group.list.length;
      group.y = group.list.reduce((sum, p) => sum + p.y, 0) / group.list.length;
    }
    return found;
  }

  function pinFor({ list }) {
    const key = list.map(p => p.id).join('-');
    if (pins.has(key)) return pins.get(key);
    const many = list.length > 1;
    const cities = list.map(p => p.city).join(', ');
    const title = list.length > 2 ? 'places' : cities;
    const pin = element(small ? 'span' : 'button', '', { className: many ? 'pin many' : 'pin' });
    if (!small) {
      pin.type = 'button';
      // Starts with the words on the map, for people who use their voice to select things
      pin.setAttribute('aria-label', many ? `${list.length} ${title} ${years(list)}${list.length > 2 ? ': ' + cities : ''}` : `${title} ${years(list)}, ${list[0].visits[0].country_name}`);
      if (many) pin.addEventListener('click', () => open(list, pin));
      else {
        pin.setAttribute('aria-expanded', 'false');
        pin.addEventListener('click', () => (shown === key ? close() : show(list, pin)));
      }
    }
    pin.append(element('span', many ? String(list.length) : '', { className: 'dot' }));
    if (!small || list[0] === places[0]) {
      const label = element('span', '', { className: 'label' });
      label.append(element('b', title), ' ', element('i', years(list)));
      pin.append(' ', label);
    }
    pin.dataset.count = list.length;
    pin.key = key;
    pins.set(key, pin);
    return pin;
  }

  // Several pins in one spot: look closer. If that can't separate them, show them all.
  function open(list, pin) {
    const spread = Math.max(...list.map(p => p.x)) - Math.min(...list.map(p => p.x)) + Math.max(...list.map(p => p.y)) - Math.min(...list.map(p => p.y));
    if (view.scale >= closest * 0.99 || spread * closest < 46) return show(list, pin);
    close(false);
    view.name = '';
    fitPlaces(list, 0.4);
    draw();
    const next = groups().find(g => g.list.includes(list[0]));
    pinFor(next).focus({ preventScroll: true });
  }

  function draw() {
    limit();
    const w = width / view.scale, h = height / view.scale;
    svg.setAttribute('viewBox', `${view.x - w / 2} ${view.y - h / 2} ${w} ${h}`);

    const inView = groups().map(g => ({ pin: pinFor(g), left: (g.x - view.x) * view.scale + width / 2, top: (g.y - view.y) * view.scale + height / 2 }))
      .filter(p => p.left > 0 && p.left < width && p.top > 0 && p.top < height);
    for (const pin of [...layer.children]) if (!inView.some(p => p.pin === pin)) pin.remove();
    for (const { pin, left, top } of inView) {
      pin.style.left = left + 'px';
      pin.style.top = top + 'px';
      pin.classList.remove('flip', 'short', 'plain');
      if (!pin.isConnected) layer.append(pin);
    }
    placeLabels(inView);

    for (const button of root.querySelectorAll('[data-view]')) button.setAttribute('aria-pressed', button.dataset.view === view.name);
  }

  // A name goes right of its pin, or left, or is shortened to the year, or left out, so that none overlap
  function placeLabels(list) {
    const frame = map.getBoundingClientRect();
    const box = node => node.getBoundingClientRect();
    const taken = list.map(p => box(p.pin.querySelector('.dot')));
    const buttons = map.querySelector('.map-buttons');
    if (buttons) taken.push(...[...buttons.querySelectorAll('button')].map(box));
    const free = b => b.left > frame.left + 4 && b.right < frame.right - 4 && b.top > frame.top && b.bottom < frame.bottom &&
      !taken.some(t => b.left < t.right + 2 && b.right > t.left - 2 && b.top < t.bottom && b.bottom > t.top);
    for (const { pin } of list) {
      const label = pin.querySelector('.label');
      if (!label) continue;
      const looks = [[], ['flip'], ['short'], ['short', 'flip']].slice(0, pin.dataset.count > 2 ? 1 : pin.dataset.count > 1 ? 2 : 4); // "3 places" only reads well on the right
      const fits = looks.some(look => {
        pin.classList.remove('flip', 'short');
        pin.classList.add(...look);
        return free(box(label));
      });
      if (fits) taken.push(box(label));
      else pin.classList.add('plain');
    }
  }

  /* ---------- The card about a place ---------- */
  let shown = null, card = null, opener = null;

  function show(list, pin) {
    close(false);
    shown = pin.key;
    opener = pin;
    pin.classList.add('on');
    pin.setAttribute('aria-expanded', 'true');
    card = element('div', '', { className: 'card', tabIndex: -1 });
    card.setAttribute('role', 'group');
    card.setAttribute('aria-label', list.map(p => p.name).join(' and '));
    if (pin.offsetLeft < width / 2) card.classList.add('right'); // don't cover the pin
    const shut = element('button', '×', { type: 'button', className: 'close' });
    shut.setAttribute('aria-label', 'Close');
    shut.addEventListener('click', () => close());
    card.append(shut);
    for (const place of list) {
      card.append(element('h3', place.name));
      for (const visit of place.visits) {
        if (visit.photo) card.append(element('img', '', { src: root.dataset.photos + visit.photo, alt: `${place.city}, ${visit.year}` }));
        const text = element('p');
        text.append(element('b', String(visit.year)), visit.text ? ' ' + visit.text : '');
        card.append(text);
      }
    }
    root.append(card);
    card.focus({ preventScroll: true });
    if (getComputedStyle(card).position !== 'absolute') card.scrollIntoView({ block: 'nearest' }); // below the map on phones
  }
  function close(back = true) {
    if (!card) return;
    card.remove();
    opener.classList.remove('on');
    opener.setAttribute('aria-expanded', 'false');
    if (back && opener.isConnected) opener.focus({ preventScroll: true });
    card = shown = opener = null;
  }

  /* ---------- Buttons, mouse and fingers ---------- */
  if (!small) {
    root.addEventListener('click', event => {
      const button = event.target.closest('[data-view], [data-zoom]');
      if (!button) return;
      if (button.dataset.view) setView(button.dataset.view);
      else zoom(Number(button.dataset.zoom));
    });
    root.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });

    const fingers = new Map();
    const middle = () => {
      const [a, b = a] = [...fingers.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.hypot(a.x - b.x, a.y - b.y) };
    };
    svg.addEventListener('pointerdown', event => {
      if (event.button) return;
      fingers.set(event.pointerId, { x: event.offsetX, y: event.offsetY });
      svg.setPointerCapture(event.pointerId);
    });
    svg.addEventListener('pointermove', event => {
      if (!fingers.has(event.pointerId)) return;
      const before = middle();
      const frame = svg.getBoundingClientRect();
      fingers.set(event.pointerId, { x: event.clientX - frame.left, y: event.clientY - frame.top });
      const after = middle();
      view.x -= (after.x - before.x) / view.scale;
      view.y -= (after.y - before.y) / view.scale;
      view.name = '';
      if (before.apart && after.apart) zoom(after.apart / before.apart, after.x, after.y);
      else draw();
    });
    for (const end of ['pointerup', 'pointercancel']) svg.addEventListener(end, event => fingers.delete(event.pointerId));
    // Scrolling the page never moves the map. Pinching on a touchpad does (it arrives as ctrl + wheel).
    map.addEventListener('wheel', event => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const frame = map.getBoundingClientRect();
      zoom(Math.exp(-event.deltaY / 100), event.clientX - frame.left, event.clientY - frame.top);
    }, { passive: false });
  }

  root.classList.add('ready');
  new ResizeObserver(() => {
    if (!map.clientWidth || (map.clientWidth === width && map.clientHeight === height)) return;
    width = map.clientWidth;
    height = map.clientHeight;
    setView(view.name);
  }).observe(map);
  document.fonts.ready.then(() => width && draw()); // names can change size when the font arrives
  new MutationObserver(() => document.fonts.ready.then(() => width && draw()))
    .observe(document.documentElement, { attributeFilter: ['data-theme'] });
})();
