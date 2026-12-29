(() => {
  // A downloaded build can be opened directly as well as served by GitHub Pages.
  if (location.protocol === 'file:') {
    for (const link of document.links) {
      if (link.protocol === 'file:' && link.pathname.endsWith('/')) {
        const url = new URL(link.href);
        url.pathname += 'index.html';
        link.href = url.href;
      }
    }
  }

  const menu = document.querySelector('.resume-menu');
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu?.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  document.addEventListener('click', event => {
    if (menu?.open && (!menu.contains(event.target) || event.target.closest('a'))) menu.open = false;
  });
  document.addEventListener('focusin', event => {
    if (menu?.open && !menu.contains(event.target)) menu.open = false;
  });

  const filters = document.querySelector('.filters');
  if (filters) {
    const buttons = filters.querySelectorAll('[data-filter]');
    const projects = document.querySelectorAll('[data-categories]');
    const status = filters.querySelector('[role="status"]');
    function apply(value) {
      const name = [...buttons].some(b => b.dataset.filter === value) ? value : 'All';
      buttons.forEach(button => button.setAttribute('aria-pressed', button.dataset.filter === name));
      let count = 0;
      projects.forEach(project => {
        project.hidden = !project.dataset.categories.split('|').includes(name);
        if (!project.hidden) count++;
      });
      status.textContent = count + (count === 1 ? ' project' : ' projects');
    }
    for (const button of buttons) {
      button.addEventListener('click', () => {
        const value = button.dataset.filter;
        const url = new URL(location.href);
        if (value === 'All') url.searchParams.delete('category');
        else url.searchParams.set('category', value);
        apply(value);
        if (location.protocol !== 'file:') history.replaceState(null, '', url);
      });
    }
    apply(new URL(location.href).searchParams.get('category'));
    filters.hidden = false;
  }

  const datasets = document.querySelector('.scope-controls');
  if (datasets) {
    const buttons = datasets.querySelectorAll('[data-scope]');
    function show(target) {
      buttons.forEach(button => {
        const active = target === button;
        button.setAttribute('aria-pressed', active);
        const group = document.getElementById(button.getAttribute('aria-controls'));
        group.hidden = !active;
        if (active) {
          const best = group.querySelector('tbody tr');
          document.getElementById('scope-status').textContent =
            group.querySelector('caption').textContent + '. Highest ROC-AUC, ' +
            best.querySelector('th').textContent + ', ' + best.querySelector('.metric').textContent + '.';
        }
      });
    }
    for (const button of buttons) button.addEventListener('click', () => show(button));
    show(buttons[0]);
    datasets.hidden = false;
  }
})();
