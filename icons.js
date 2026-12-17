const icon = (() => {
  const paths = {
    calc: '<rect x="4" y="2" width="16" height="20" rx="3"/><path d="M8 6.5h8M8 11h.1m4 0h.1m4 0h.1M8 14.5h.1m4 0h.1m4 0V18M8 18h.1m4 0h.1"/>',
    crown:
      '<path d="m3 7 5 4 4-7 4 7 5-4-2 10H5zM6 21h12"/><circle cx="3" cy="6" r=".8"/><circle cx="21" cy="6" r=".8"/>',
    history: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6m3-3v5l3 2"/>',
    help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.5 9a2.6 2.6 0 1 1 4 2.3Q12 12 12 13.5M12 17h.01"/>',
    github:
      '<path fill="currentColor" stroke="none" d="M12 .8a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.2.8-.6v-2.2c-3.2.7-3.9-1.3-3.9-1.3-.5-1.3-1.3-1.7-1.3-1.7-1-.7 0-.7 0-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.8-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11.6 11.6 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.1v3.2c0 .4.2.7.8.6A11.5 11.5 0 0 0 12 .8"/>',
    layers: '<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    undo: '<path d="M9 4 3 10l6 6M3 10h10q8 0 8 9"/>',
    redo: '<path d="m15 4 6 6-6 6m6-6H11q-8 0-8 9"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9q0 2 2 2"/>',
    trash: '<path d="M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    keyboard:
      '<rect x="1" y="5" width="22" height="14" rx="3"/><path d="M5 9h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M5 12h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M8 15h8"/>',
    settings:
      '<path d="M3 6h4m5 0h9M3 12h11m5 0h2M3 18h3m5 0h10"/><circle cx="9" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
    chart: '<path d="M4 20V10m8 10V4m8 16v-7" stroke-width="3.5"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  };
  return (name) => '<svg aria-hidden="true" viewBox="0 0 24 24">' + paths[name] + '</svg>';
})();
document.querySelectorAll('[data-icon]').forEach((el) => (el.outerHTML = icon(el.dataset.icon)));
