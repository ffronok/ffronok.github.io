// The command box on Home. Nothing typed here leaves the visitor's browser,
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

  commands.set('work', words => {
    if (!words) {
      choices(data.projects.map(p => button('work ' + p.id, p.name)));
      return line('Pick one, or ', link('open the Work page', page('work').url), '.');
    }
    const found = search(data.projects, words, p => [p.id, p.name, p.company]);
    if (found.length === 1) return showProject(found[0]);
    if (found.length) return choices(found.map(p => button('work ' + p.id, p.name)));
    suggest('work', words, data.projects);
  });

  commands.set('contact', () => {
    for (const { name, text, url } of data.links) line(name + ': ', link(text, url));
    if (page('contact')) line(link('Open the Contact page', page('contact').url));
  });

  if (data.now && data.now.length) {
    commands.set('now', () => {
      for (const { label, text } of data.now) line(label + ': ' + text);
    });
  }

  commands.set('theme', words => {
    if (!words) return choices(data.themes.map(t => button('theme ' + t.id, t.name)));
    const found = search(data.themes, words, t => [t.id, t.name]);
    if (!found.length) return suggest('theme', words, data.themes);
    // "theme retro" fits two themes, so each go moves on to the next one
    const now = found.findIndex(t => t.id === document.documentElement.dataset.theme);
    changeTheme(found[(now + 1) % found.length]);
  });

  let last;
  commands.set('surprise me', () => {
    const ideas = [
      ...data.projects.map(p => [p.id, () => showProject(p)]),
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
    line('Add a name to see more, such as ', button('work ' + data.projects[0].id), ' or ', button('theme dark'), '.');
  });

  function showProject(p) {
    line(element('strong', p.name));
    line(p.company + ', ' + p.dates);
    line(p.result);
    line(p.tools);
    line(link('Read more', page('work').url + '#' + p.id));
  }
  function changeTheme(theme) {
    window.siteTheme.set(theme.id);
    line('Theme changed to ' + theme.name + '.');
  }

  /* ---------- Finding what the visitor meant ---------- */
  const plain = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

  function search(items, words, fields) {
    const exact = items.filter(item => plain(item.id) === plain(words));
    if (exact.length) return exact;
    const wanted = plain(words).split(' ').filter(Boolean);
    return wanted.length ? items.filter(item => {
      const text = plain(fields(item).join(' '));
      return wanted.every(word => text.split(' ').some(part => part.startsWith(word)));
    }) : [];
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
  function closest(word, options) {
    const [best] = options.map(o => [distance(word, o), o]).sort((a, b) => a[0] - b[0]);
    return best && best[0] <= Math.max(1, Math.floor(word.length / 2)) && best[0] <= 3 ? best[1] : null;
  }

  function suggest(command, words, items) {
    const names = new Map(items.flatMap(i => [i.id, ...plain(i.name).split(' ')].map(name => [name, i.id])));
    const guess = closest(plain(words), [...names.keys()]);
    if (guess) return line('Did you mean ', button(command + ' ' + names.get(guess)), '?');
    line('I couldn’t find “' + words + '”. Here is what there is:');
    choices(items.map(i => button(command + ' ' + i.id, i.name)));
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
    else if (rest.length && (first === 'work' || first === 'theme')) commands.get(first)(rest.join(' '));
    else {
      const guess = closest(first, [...commands.keys()].map(name => name.split(' ')[0]));
      const full = guess === 'surprise' ? 'surprise me' : guess;
      const extra = rest.length && (guess === 'work' || guess === 'theme') ? ' ' + rest.join(' ') : '';
      if (guess) line('Did you mean ', button(full + extra), '?');
      else line('I don’t know “' + typed + '”. Try ', button('help'), '.');
    }
    log.scrollTop = log.scrollHeight;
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
    const all = [...commands.keys(), ...data.projects.map(p => 'work ' + p.id), ...data.themes.map(t => 'theme ' + t.id)];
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

  run('help');
})();
