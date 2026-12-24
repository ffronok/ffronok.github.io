// Makes the list of cities (tools/cities.tsv) that the site uses to find the position of a trip.
// You only need this to refresh the list. In an empty folder outside the site:
//   npm install all-the-cities
//   node /path/to/tools/build_cities.js node_modules/all-the-cities
// Cities: GeoNames, https://www.geonames.org, CC BY 4.0
const fs = require('fs');
const path = require('path');

const cities = require(path.resolve(process.argv[2]))
  .filter(city => city.population >= 1000 && city.country)
  .map(city => {
    const [lon, lat] = city.loc.coordinates;
    return [city.country, city.name.trim(), lat.toFixed(2), lon.toFixed(2), city.population];
  })
  .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : b[4] - a[4])); // by country, largest city first

const head = '# Country, city, lat, lon, population. Made by tools/build_cities.js from GeoNames (geonames.org), CC BY 4.0\n';
fs.writeFileSync(path.join(__dirname, 'cities.tsv'), head + cities.map(city => city.join('\t')).join('\n') + '\n');
console.log(`${cities.length} cities`);
