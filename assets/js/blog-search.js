// The search field on the Blog page. It shortens the list of articles while the visitor types.
(function () {
  const form = document.getElementById('blog-search');
  const input = form.querySelector('input');
  const status = form.querySelector('[role="status"]');
  const rows = [...document.querySelectorAll('.post-list li')];

  async function update() {
    const text = input.value.trim();
    let found = null;
    if (text) {
      try {
        found = await window.siteSearch.find(text, 'Article');
      } catch {
        status.textContent = 'The search isn’t available right now.';
        rows.forEach(row => { row.hidden = false; });
        return;
      }
    }
    if (text !== input.value.trim()) return; // the visitor has typed more in the meantime

    const addresses = found && new Set(found.results.map(item => item.url));
    rows.forEach(row => { row.hidden = Boolean(found) && !addresses.has(row.querySelector('a').getAttribute('href')); });
    if (!found) status.textContent = '';
    else if (!found.results.length) status.textContent = 'No articles for “' + text + '”.';
    else {
      const count = found.results.length;
      status.textContent = count + (count === 1 ? ' article for “' : ' articles for “') + (found.corrected || text) + '”';
    }
  }

  input.addEventListener('focus', () => window.siteSearch.load().catch(() => {}), { once: true });
  input.addEventListener('input', update);
  form.addEventListener('submit', event => { event.preventDefault(); update(); });
  if (input.value) update(); // after going back to this page
})();
