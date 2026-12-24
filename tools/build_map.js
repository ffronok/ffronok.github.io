// Makes the map drawing (assets/travel/world.json) and the country names (_data/countries.yml).
// You only need this if borders or names change:
//   node tools/build_map.js            downloads the shapes
//   node tools/build_map.js file.json  uses a copy you already have
// Shapes: Natural Earth 1:50m, public domain, https://www.naturalearthdata.com
const fs = require('fs');
const path = require('path');
const source = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_countries.geojson';
const size = 8000; // width of the drawing. Points are whole numbers, so neighbours share the exact same border

const x = lon => Math.round((lon + 180) / 360 * size);
const y = lat => {
  const l = Math.max(-85, Math.min(85, lat)) * Math.PI / 180;
  return Math.round((0.5 - Math.log(Math.tan(Math.PI / 4 + l / 2)) / (2 * Math.PI)) * size);
};

// A closed shape, written as steps from one point to the next to keep the file small
function shape(ring) {
  const points = [];
  for (const [lon, lat] of ring) {
    const p = [x(lon), y(lat)];
    const last = points[points.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) points.push(p);
  }
  if (points.length < 4) { // too small to draw: a dot, so tiny countries can still be tinted
    const [px, py] = points[0];
    return `M${px} ${py}h2v2h-2z`;
  }
  let d = `M${points[0].join(' ')}l`;
  for (let i = 1; i < points.length - 1; i++) {
    const step = [points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]].join(' ');
    d += (i > 1 && step[0] !== '-' ? ' ' : '') + step.replace(' -', '-');
  }
  return d + 'z';
}

function inside([px, py], ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[j];
    if ((ay > py) !== (by > py) && px < (bx - ax) * (py - ay) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}

(async () => {
  const text = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : await (await fetch(source)).text();
  const shapes = new Map(); // country code, or a made-up one for areas without a code
  let unnamed = 0;
  for (const { properties, geometry } of JSON.parse(text).features) {
    const code = /^[A-Z]{2}$/.test(properties.ISO_A2_EH) ? properties.ISO_A2_EH : '-' + ++unnamed;
    const parts = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    shapes.set(code, (shapes.get(code) || []).concat(parts));
  }
  // The source draws Crimea as part of Russia. The United Nations counts it as Ukraine.
  const crimea = shapes.get('RU').filter(part => inside([34.3, 45.3], part[0]));
  if (crimea.length === 1 && crimea[0][0].length < 500) {
    shapes.set('RU', shapes.get('RU').filter(part => part !== crimea[0]));
    shapes.get('UA').push(crimea[0]);
  }

  const countries = {};
  for (const [code, parts] of [...shapes].sort()) countries[code] = parts.flat().map(shape).join('');
  const root = path.join(__dirname, '..');
  fs.mkdirSync(path.join(root, 'assets/travel'), { recursive: true });
  fs.writeFileSync(path.join(root, 'assets/travel/world.json'), JSON.stringify({ size, countries }));

  const names = new Intl.DisplayNames('en', { type: 'region' });
  const list = Object.keys(countries).filter(code => code[0] !== '-')
    .map(code => `${code}: ${JSON.stringify(names.of(code).replace(/ SAR China$/, ''))}`)
    .map(line => line.replace(/^NO:/, '"NO":')); // plain NO means "no" in this kind of file
  fs.writeFileSync(path.join(root, '_data/countries.yml'),
    '# Country codes for _data/travel.yml. Made by tools/build_map.js, so change that, not this.\n' + list.join('\n') + '\n');
  console.log(list.length + ' countries');
})();
