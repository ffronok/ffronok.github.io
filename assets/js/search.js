// Finds articles, CV entries and trips in assets/search.json. Used by the box on Home and the field on Blog.
// The search runs in the visitor's browser, so what they type isn't sent anywhere.
(function () {
  const source = document.currentScript.dataset.index;
  const filler = new Set('a an and about article articles blog did do does find for from how in is me my of on or regarding search show the to what where with you your'.split(' '));
  let index;

  // The same text for "Felsőörs", "felsoors" and "FELSOORS"
  const plain = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ß/g, 'ss').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

  // Downloaded once, when a visitor starts to search
  function load() {
    index = index || fetch(source).then(answer => {
      if (!answer.ok) throw new Error('The search list is missing');
      return answer.json();
    }).then(list => list.filter(Boolean).map(item => {
      const words = new Map(); // each word, with how much it counts
      for (const [text, value] of [[item.text, 1], [item.topics, 5], [item.title, 10]]) {
        for (const word of plain(text || '').split(' ')) if (word) words.set(word, value);
      }
      return { ...item, words };
    }));
    index.catch(() => { index = null; }); // try again next time
    return index;
  }

  // How many letters must change to turn one word into the other
  function distance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
      row = next;
    }
    return row[b.length];
  }

  // Short words must match exactly. Longer ones also find words that start the same: "micro" finds "microservices"
  const fits = (word, wanted) => word === wanted || (wanted.length > 2 && word.startsWith(wanted));

  // "giskas" becomes "giscus". The first letter must be right, and short words are never changed
  function correct(wanted, words) {
    const limit = wanted.length < 4 ? 0 : wanted.length < 6 ? 1 : 2;
    let best = null;
    let changes = limit + 1;
    for (const word of words) {
      if (word[0] !== wanted[0] || Math.abs(word.length - wanted.length) > limit) continue;
      const needed = distance(wanted, word);
      if (needed < changes) [best, changes] = [word, needed];
    }
    return best;
  }

  // Returns the results, best first. "corrected" is set if a typo was changed,
  // and "complete" is false if some words weren't found at all.
  async function find(text, kind) {
    const items = (await load()).filter(item => !kind || item.kind === kind);
    const typed = plain(text).split(' ').filter(Boolean);
    const useful = typed.filter(word => !filler.has(word));
    let changed = false;
    const known = new Set(items.flatMap(item => [...item.words.keys()]));
    const wanted = (useful.length ? useful : typed).map(word => {
      if ([...known].some(other => fits(other, word))) return word;
      const better = correct(word, known);
      if (better) changed = true;
      return better || word;
    });

    const found = items.map(item => {
      let matched = 0;
      let score = 0;
      for (const word of wanted) {
        let best = 0;
        for (const [other, value] of item.words) if (fits(other, word)) best = Math.max(best, other === word ? value * 2 : value);
        if (best) matched++;
        score += best;
      }
      return { item, matched, score };
    });
    const most = Math.max(0, ...found.map(entry => entry.matched));
    return {
      results: most ? found.filter(entry => entry.matched === most).sort((a, b) => b.score - a.score).map(entry => entry.item) : [],
      corrected: changed ? wanted.join(' ') : null,
      complete: most > 0 && most === wanted.length
    };
  }

  window.siteSearch = { find, load, distance };
})();
