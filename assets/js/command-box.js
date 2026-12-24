// The box on Home: commands first, then the search (search.js). Nothing typed here leaves the visitor's browser,
// and it is only ever shown as text (textContent), never as HTML.
(function () {
  const box = document.getElementById('command-box');
  const data = JSON.parse(document.getElementById('command-data').textContent);
  const log = box.querySelector('.log');
  const form = box.querySelector('form');
  const input = box.querySelector('input');
  const prompt = box.querySelector('.prompt');

  data.themes.sort((a, b) => a.order - b.order);
  const page = name => data.pages.find(p => p.name.toLowerCase() === name);

  /* ---------- Writing answers ---------- */
  let answer;

  function element(tag, text, properties) {
    const node = Object.assign(document.createElement(tag), properties);
    node.textContent = text;
    return node;
  }
  // One line of text, links and commands
  function line(...parts) {
    const row = document.createElement('p');
    row.append(...parts);
    answer.append(row);
  }
  const link = (text, url) => element('a', text, { href: url });
  function button(command, text) {
    const node = element('button', text || command, { type: 'button' });
    node.dataset.command = command;
    return node;
  }
  function choices(buttons) {
    line(...buttons.flatMap(b => [b, ' ']));
    answer.lastChild.className = 'choices';
  }

  /* ---------- Commands ---------- */
  const commands = new Map();

  for (const { name, url } of data.pages) {
    commands.set(name.toLowerCase(), () => {
      line('Opening ' + name + '…');
      location.assign(url);
    });
  }

  commands.set('contact', () => {
    for (const { name, text, url } of data.links) line(name + ': ', link(text, url));
    if (page('contact')) line(link('Open the Contact page', page('contact').url));
  });

  if (data.now && data.now.length) {
    commands.set('now', () => {
      for (const { label, text } of data.now) line(label + ': ' + text);
    });
  }

  const listThemes = () => choices(data.themes.map(t => button('theme ' + t.id, t.name)));
  commands.set('theme', words => {
    if (!words) return listThemes();
    const found = findThemes(words);
    if (!found.length) return suggestTheme(words);
    // "theme retro" fits two themes, so each go moves on to the next one
    const now = found.findIndex(t => t.id === document.documentElement.dataset.theme);
    changeTheme(found[(now + 1) % found.length]);
  });

  let last;
  commands.set('surprise me', () => {
    const ideas = [
      ...data.articles.map(a => [a.url, () => line('An article to read: ', link(a.name, a.url))]),
      ...data.themes.filter(t => t.id !== document.documentElement.dataset.theme).map(t => [t.id, () => changeTheme(t)])
    ].filter(([id]) => id !== last);
    const [id, show] = ideas[Math.floor(Math.random() * ideas.length)];
    last = id;
    show();
  });

  commands.set('clear', () => log.replaceChildren());

  commands.set('help', () => {
    choices([...commands.keys()].filter(name => name !== 'help').map(name => button(name)));
    line('To change the look, try ', button('theme dark'), '.');
    line('To search, type any word, such as ', button('java'), '.');
  });

  function changeTheme(theme) {
    window.siteTheme.set(theme.id);
    line('Theme changed to ' + theme.name + '.');
  }

  /* ---------- Finding what the visitor meant ---------- */
  const plain = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

  function findThemes(words) {
    const exact = data.themes.filter(t => plain(t.id) === plain(words));
    if (exact.length) return exact;
    const wanted = plain(words).split(' ').filter(Boolean);
    return wanted.length ? data.themes.filter(t => {
      const parts = plain(t.id + ' ' + t.name).split(' ');
      return wanted.every(word => parts.some(part => part.startsWith(word)));
    }) : [];
  }

  function closest(word, options) {
    const [best] = options.map(o => [window.siteSearch.distance(word, o), o]).sort((a, b) => a[0] - b[0]);
    return best && best[0] <= Math.max(1, Math.floor(word.length / 2)) && best[0] <= 3 ? best[1] : null;
  }

  function suggestTheme(words) {
    const names = new Map(data.themes.flatMap(t => [t.id, ...plain(t.name).split(' ')].map(name => [name, t.id])));
    const guess = closest(plain(words), [...names.keys()]);
    if (guess) return line('Did you mean ', button('theme ' + names.get(guess)), '?');
    line('I couldn’t find “' + words + '”. Here is what there is:');
    listThemes();
  }

  /* ---------- Running a command ---------- */
  function run(text) {
    const typed = text.trim().replace(/\s+/g, ' ');
    if (!typed) return;
    answer = document.createElement('div');
    line(prompt.cloneNode(true), ' ' + typed);
    log.append(answer);

    const whole = typed.toLowerCase();
    const [first, ...rest] = whole.split(' ');
    if (first === 'surprise') commands.get('surprise me')();
    else if (commands.has(whole)) commands.get(whole)('');
    else if (rest.length && first === 'theme') commands.get('theme')(rest.join(' '));
    else search(typed, answer);
    log.scrollTop = log.scrollHeight;
  }

  // Not a command, so look for it. A clear result wins over a guess at a command, and that wins over a corrected typo
  async function search(typed, place) {
    let found;
    try {
      found = await window.siteSearch.find(typed);
    } catch {
      found = null;
    }
    answer = place; // other commands may have run in the meantime

    const [first, ...rest] = typed.toLowerCase().split(' ');
    const guess = closest(first, [...commands.keys()].map(name => name.split(' ')[0]));
    if (found && found.complete && !found.corrected) showResults(found);
    else if (guess) {
      const extra = rest.length && guess === 'theme' ? ' ' + rest.join(' ') : '';
      line('Did you mean ', button((guess === 'surprise' ? 'surprise me' : guess) + extra), '?');
    } else if (found && found.results.length) showResults(found);
    else if (found) line('I couldn’t find “' + typed + '”. Try another word or ', button('help'), '.');
    else line('The search isn’t available right now. Try ', button('help'), '.');
    // A long answer starts at the top, where the best result is
    log.scrollTop += place.getBoundingClientRect().top - log.getBoundingClientRect().top;
  }

  function showResults({ results, corrected }) {
    const shown = 5;
    if (corrected) line('Showing results for “' + corrected + '”:');
    for (const { kind, title, url } of results.slice(0, shown)) {
      line(element('span', kind, { className: 'kind' }), ' ', link(title, url));
      answer.lastChild.className = 'result';
    }
    if (results.length > shown) line('And ' + (results.length - shown) + ' more. Add a word to find fewer.');
  }

  /* ---------- Typing and tapping ---------- */
  const history = [];
  let position = 0;

  function fill(text) {
    input.value = text;
    input.setSelectionRange(text.length, text.length);
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (input.value.trim() && input.value !== history[history.length - 1]) history.push(input.value);
    position = history.length;
    run(input.value);
    input.value = '';
  });

  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowUp' && position > 0) {
      event.preventDefault();
      fill(history[--position]);
    } else if (event.key === 'ArrowDown' && position < history.length) {
      event.preventDefault();
      fill(history[++position] || '');
    } else if (event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
      // Only hold on to Tab when it can finish the word. Otherwise it moves on as usual.
      const longer = complete(input.value);
      if (longer) {
        event.preventDefault();
        fill(longer);
      }
    }
  });

  function complete(text) {
    const start = text.trimStart().toLowerCase();
    if (!start) return null;
    const all = [...commands.keys(), ...data.themes.map(t => 'theme ' + t.id)];
    const fits = all.filter(option => option.startsWith(start));
    if (!fits.length) return null;
    let shared = fits[0];
    for (const option of fits) while (!option.startsWith(shared)) shared = shared.slice(0, -1);
    return shared.length > start.length ? shared : null;
  }

  box.addEventListener('click', event => {
    const pressed = event.target.closest('button[data-command]');
    if (pressed) run(pressed.dataset.command);
    else if (event.target.closest('.screen') && !event.target.closest('a') && !String(getSelection())) input.focus({ preventScroll: true });
  });

  input.addEventListener('focus', () => window.siteSearch.load().catch(() => {}), { once: true });

  run('help');
})();
