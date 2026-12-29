import { CAFE_INFO, CATEGORIES, HOUSE_RITUALS, MENU_ITEMS } from './menu-data.js';

const TRAY_STORAGE_KEY = 'whispering-cups-tray-v1';

const state = {
  search: '',
  diet: 'all',
  category: 'all',
  sort: 'curated',
  view: 'cards',
  tray: loadTray(),
  activeDish: null,
  selectedVariantIndex: 0,
};

const el = {
  topbar: document.getElementById('topbar'),
  ritualsGrid: document.getElementById('rituals-grid'),
  searchInput: document.getElementById('search-input'),
  dietPills: Array.from(document.querySelectorAll('.diet-pill')),
  sortSelect: document.getElementById('sort-select'),
  viewBtns: Array.from(document.querySelectorAll('.view-btn')),
  categoryRail: document.getElementById('category-rail'),
  catIndicator: document.getElementById('cat-indicator'),
  menuCanvas: document.getElementById('menu-canvas'),
  emptyState: document.getElementById('empty-state'),
  resultsSummary: document.getElementById('results-summary'),
  resetFiltersBtn: document.getElementById('reset-filters-btn'),
  statTotal: document.getElementById('stat-total'),
  statCategories: document.getElementById('stat-categories'),
  statFeatured: document.getElementById('stat-featured'),
  statRange: document.getElementById('stat-range'),

  trayTrigger: document.getElementById('tray-trigger'),
  trayCount: document.getElementById('tray-count'),
  floatingTray: document.getElementById('floating-tray'),
  floatingCount: document.getElementById('floating-count'),
  floatingTotal: document.getElementById('floating-total'),

  dishModal: document.getElementById('dish-modal'),
  modalClose: document.getElementById('modal-close'),
  modalMeta: document.getElementById('modal-meta'),
  modalTitle: document.getElementById('modal-title'),
  modalPortion: document.getElementById('modal-portion'),
  modalDesc: document.getElementById('modal-desc'),
  modalNotes: document.getElementById('modal-notes'),
  modalPairingValue: document.getElementById('modal-pairing-value'),
  modalVariants: document.getElementById('modal-variants'),
  modalPrice: document.getElementById('modal-price'),
  modalAddBtn: document.getElementById('modal-add-btn'),

  trayDrawer: document.getElementById('tray-drawer'),
  trayClose: document.getElementById('tray-close'),
  trayBody: document.getElementById('tray-body'),
  traySubtotal: document.getElementById('tray-subtotal'),
  copyTrayBtn: document.getElementById('copy-tray-btn'),
  clearTrayBtn: document.getElementById('clear-tray-btn'),

  toast: document.getElementById('toast'),
};

let toastTimer = null;
let revealObserver = null;

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function loadTray() {
  try {
    const raw = localStorage.getItem(TRAY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveTray() {
  try {
    localStorage.setItem(TRAY_STORAGE_KEY, JSON.stringify(state.tray));
  } catch {
    // Ignore storage issues in restricted modes.
  }
}

function formatPriceValue(value) {
  return value === null || value === undefined ? 'MRP' : `${CAFE_INFO.currency}${value}`;
}

function getMinPrice(item) {
  if (Array.isArray(item.variants) && item.variants.length > 0) {
    return Math.min(...item.variants.map((v) => v.price));
  }
  return item.price ?? Infinity;
}

function getDisplayPrice(item) {
  if (Array.isArray(item.variants) && item.variants.length > 0) {
    const uniquePrices = [...new Set(item.variants.map((v) => v.price))];
    if (uniquePrices.length === 1) {
      return `${CAFE_INFO.currency}${uniquePrices[0]}`;
    }
    return uniquePrices.map((p) => `${CAFE_INFO.currency}${p}`).join(' / ');
  }
  return item.price === null ? item.priceLabel || 'MRP' : `${CAFE_INFO.currency}${item.price}`;
}

function createDietBadge(diet) {
  const labels = {
    veg: ['badge-veg', 'Veg'],
    nonveg: ['badge-nonveg', 'Non-Veg'],
    dual: ['badge-dual', 'Veg / Non-Veg'],
    drink: ['badge-drink', 'Pour'],
    sweet: ['badge-sweet', 'Sweet'],
  };
  const [cls, label] = labels[diet] || labels.veg;
  return node('span', `diet-badge ${cls}`, label);
}

function showToast(message) {
  el.toast.textContent = message;
  el.toast.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toast.hidden = true;
  }, 2600);
}

function updateStats() {
  const priced = MENU_ITEMS.flatMap((item) => {
    if (Array.isArray(item.variants)) return item.variants.map((v) => v.price);
    return typeof item.price === 'number' ? [item.price] : [];
  });
  const min = Math.min(...priced);
  const max = Math.max(...priced);
  el.statTotal.textContent = String(MENU_ITEMS.length);
  el.statCategories.textContent = String(CATEGORIES.length);
  el.statFeatured.textContent = String(MENU_ITEMS.filter((i) => i.featured).length);
  el.statRange.textContent = `₹${min}–₹${max}`;
}

function renderRituals() {
  el.ritualsGrid.replaceChildren();
  for (const ritual of HOUSE_RITUALS) {
    const items = ritual.itemIds
      .map((id) => MENU_ITEMS.find((m) => m.id === id))
      .filter(Boolean);
    const total = items.reduce((sum, item) => sum + (getMinPrice(item) === Infinity ? 0 : getMinPrice(item)), 0);

    const card = node('article', 'ritual-card');
    card.append(
      node('span', 'ritual-label', ritual.eyebrow),
      node('h3', 'ritual-title', ritual.title),
      node('p', 'ritual-desc', ritual.description),
    );

    const foot = node('div', 'ritual-footer');
    foot.append(node('span', 'ritual-price', `Pairing · ₹${total}`));
    const btn = node('button', 'ritual-btn', 'Add Pairing');
    btn.type = 'button';
    btn.addEventListener('click', () => {
      for (const item of items) {
        addToTray(item, item.variants?.[0] ?? null, true);
      }
      showToast(`Added "${ritual.title}" pairing to your tray.`);
    });
    foot.append(btn);
    card.append(foot);
    el.ritualsGrid.append(card);
  }
}

function renderCategoryRail() {
  // Remove old tabs while preserving the indicator bar.
  for (const old of Array.from(el.categoryRail.querySelectorAll('.cat-tab'))) {
    old.remove();
  }

  const tabs = [
    { id: 'all', name: 'All Chapters', count: MENU_ITEMS.length },
    ...CATEGORIES.map((cat) => ({
      id: cat.id,
      name: cat.name,
      count: MENU_ITEMS.filter((item) => item.category === cat.id).length,
    })),
  ];

  for (const tab of tabs) {
    const btn = node('button', `cat-tab${state.category === tab.id ? ' is-active' : ''}`);
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(state.category === tab.id));
    btn.dataset.category = tab.id;
    btn.append(document.createTextNode(tab.name), node('span', 'cat-count', String(tab.count)));
    btn.addEventListener('click', () => {
      state.category = tab.id;
      for (const other of el.categoryRail.querySelectorAll('.cat-tab')) {
        const active = other.dataset.category === tab.id;
        other.classList.toggle('is-active', active);
        other.setAttribute('aria-selected', String(active));
      }
      positionCategoryIndicator();
      renderMenu();
    });
    el.categoryRail.append(btn);
  }

  requestAnimationFrame(positionCategoryIndicator);
}

function positionCategoryIndicator() {
  const activeTab = el.categoryRail.querySelector('.cat-tab.is-active');
  if (!activeTab) return;
  el.catIndicator.style.width = `${activeTab.offsetWidth}px`;
  el.catIndicator.style.transform = `translateX(${activeTab.offsetLeft}px)`;
}

function matchesDiet(item) {
  if (state.diet === 'all') return true;
  if (state.diet === 'veg') return item.diet === 'veg' || item.diet === 'dual';
  if (state.diet === 'nonveg') return item.diet === 'nonveg' || item.diet === 'dual';
  if (state.diet === 'drinks') return item.diet === 'drink' || item.diet === 'sweet';
  return true;
}

function matchesSearch(item) {
  const query = state.search.trim().toLowerCase();
  if (!query) return true;
  const catName = CATEGORIES.find((c) => c.id === item.category)?.name ?? '';
  const haystack = [
    item.name,
    item.subtitle ?? '',
    item.description,
    item.addon ?? '',
    item.pairing ?? '',
    catName,
    ...(item.notes ?? []),
    ...(item.variants ?? []).map((v) => v.label),
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(query);
}

function getFilteredItems() {
  const filtered = MENU_ITEMS.filter(
    (item) =>
      (state.category === 'all' || item.category === state.category) &&
      matchesDiet(item) &&
      matchesSearch(item),
  );

  if (state.sort === 'price-asc') {
    return [...filtered].sort((a, b) => getMinPrice(a) - getMinPrice(b));
  }
  if (state.sort === 'price-desc') {
    return [...filtered].sort((a, b) => {
      const pa = getMinPrice(a) === Infinity ? -1 : getMinPrice(a);
      const pb = getMinPrice(b) === Infinity ? -1 : getMinPrice(b);
      return pb - pa;
    });
  }
  if (state.sort === 'name') {
    return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
  }
  return filtered;
}

function buildMenuCard(item) {
  const card = node('article', 'menu-card');
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', `${item.name}, ${getDisplayPrice(item)}. Open tasting details.`);

  const top = node('div', 'card-top');
  const badges = node('div', 'badge-row');
  badges.append(createDietBadge(item.diet));
  if (item.featured) {
    badges.append(node('span', 'featured-tag', 'House Pick'));
  }
  top.append(badges, node('span', 'card-price', getDisplayPrice(item)));
  card.append(top);

  card.append(node('h3', 'card-title', item.name));
  if (item.subtitle || item.portion) {
    const metaText = [item.portion, item.subtitle].filter(Boolean).join(' · ');
    card.append(node('p', 'card-subtitle', metaText));
  }

  card.append(node('p', 'card-desc', item.description));

  if (item.notes?.length) {
    const notesRow = node('div', 'card-notes');
    for (const note of item.notes) {
      notesRow.append(node('span', 'note-chip', note));
    }
    card.append(notesRow);
  }

  if (item.addon) {
    card.append(node('p', 'card-addon', item.addon));
  }

  const foot = node('div', 'card-foot');
  const pairing = node('span', 'card-pairing');
  pairing.append(document.createTextNode('Pairs with '), node('strong', '', item.pairing));
  const addBtn = node('button', 'add-btn', item.variants?.length ? 'Choose' : '+ Add');
  addBtn.type = 'button';
  addBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    if (item.variants?.length) {
      openDishModal(item);
    } else {
      addToTray(item, null);
    }
  });
  foot.append(pairing, addBtn);
  card.append(foot);

  card.addEventListener('click', () => openDishModal(item));
  card.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openDishModal(item);
    }
  });

  return card;
}

function buildLedgerRow(item) {
  const row = node('div', 'ledger-row');
  row.tabIndex = 0;
  row.setAttribute('role', 'button');
  row.setAttribute('aria-label', `${item.name}, ${getDisplayPrice(item)}. Open tasting details.`);

  const main = node('div', 'ledger-main');
  const titleLine = node('div', 'ledger-title-line');
  titleLine.append(node('span', 'ledger-title', item.name), createDietBadge(item.diet));
  if (item.featured) {
    titleLine.append(node('span', 'featured-tag', 'House Pick'));
  }
  main.append(titleLine, node('p', 'ledger-desc', item.description));

  const addBtn = node('button', 'add-btn', item.variants?.length ? 'Choose' : '+ Add');
  addBtn.type = 'button';
  addBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    if (item.variants?.length) {
      openDishModal(item);
    } else {
      addToTray(item, null);
    }
  });

  row.append(main, node('span', 'ledger-price', getDisplayPrice(item)), addBtn);
  row.addEventListener('click', () => openDishModal(item));
  row.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openDishModal(item);
    }
  });
  return row;
}

function setupScrollReveal() {
  if (revealObserver) revealObserver.disconnect();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
    return;
  }

  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.remove('reveal-pending');
          entry.target.classList.add('is-revealed');
          revealObserver.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.08, rootMargin: '0px 0px 40px 0px' },
  );

  const cards = Array.from(el.menuCanvas.querySelectorAll('.menu-card'));
  cards.forEach((card, index) => {
    // Keep the initial visible cards instant and animate lower cards smoothly as you scroll.
    if (index >= 9) {
      card.classList.add('reveal-pending');
      revealObserver.observe(card);
    }
  });
}

function renderMenu() {
  const items = getFilteredItems();
  el.resultsSummary.textContent = `Showing ${items.length} of ${MENU_ITEMS.length} items`;

  el.menuCanvas.replaceChildren();
  if (items.length === 0) {
    el.emptyState.hidden = false;
    return;
  }
  el.emptyState.hidden = true;

  if (state.sort === 'curated' && state.category === 'all') {
    for (const cat of CATEGORIES) {
      const catItems = items.filter((item) => item.category === cat.id);
      if (catItems.length === 0) continue;

      const section = node('section', 'chapter');
      section.id = `chapter-${cat.id}`;

      const header = node('div', 'chapter-header');
      const titleRow = node('div', 'chapter-title-row');
      titleRow.append(node('h3', 'chapter-title', cat.name));
      if (cat.subtitle) {
        titleRow.append(node('span', 'chapter-meta', cat.subtitle));
      }
      header.append(titleRow, node('span', 'chapter-meta', `${catItems.length} ${catItems.length === 1 ? 'item' : 'items'}`));
      section.append(header, node('p', 'chapter-epigraph', cat.epigraph));

      const container = node('div', state.view === 'cards' ? 'cards-grid' : 'ledger-list');
      for (const item of catItems) {
        container.append(state.view === 'cards' ? buildMenuCard(item) : buildLedgerRow(item));
      }
      section.append(container);
      el.menuCanvas.append(section);
    }
  } else {
    const activeCat = CATEGORIES.find((c) => c.id === state.category);
    if (activeCat) {
      const header = node('div', 'chapter-header');
      const titleRow = node('div', 'chapter-title-row');
      titleRow.append(node('h3', 'chapter-title', activeCat.name));
      if (activeCat.subtitle) {
        titleRow.append(node('span', 'chapter-meta', activeCat.subtitle));
      }
      header.append(titleRow, node('span', 'chapter-meta', `${items.length} ${items.length === 1 ? 'item' : 'items'}`));
      el.menuCanvas.append(header, node('p', 'chapter-epigraph', activeCat.epigraph));
    }

    const container = node('div', state.view === 'cards' ? 'cards-grid' : 'ledger-list');
    for (const item of items) {
      container.append(state.view === 'cards' ? buildMenuCard(item) : buildLedgerRow(item));
    }
    el.menuCanvas.append(container);
  }

  setupScrollReveal();
}

/* ==================== MODAL ==================== */
function openDishModal(item) {
  state.activeDish = item;
  state.selectedVariantIndex = 0;

  el.modalMeta.replaceChildren(createDietBadge(item.diet));
  if (item.featured) {
    el.modalMeta.append(node('span', 'featured-tag', 'House Pick'));
  }
  const cat = CATEGORIES.find((c) => c.id === item.category);
  if (cat) {
    el.modalMeta.append(node('span', 'chapter-meta', cat.name));
  }

  el.modalTitle.textContent = item.name;
  const portionParts = [item.portion, item.subtitle, item.addon].filter(Boolean);
  if (portionParts.length) {
    el.modalPortion.textContent = portionParts.join(' · ');
    el.modalPortion.hidden = false;
  } else {
    el.modalPortion.hidden = true;
  }

  el.modalDesc.textContent = item.description;
  el.modalNotes.replaceChildren(...(item.notes ?? []).map((n) => node('span', 'note-chip', n)));
  el.modalPairingValue.textContent = item.pairing;

  if (Array.isArray(item.variants) && item.variants.length > 0) {
    el.modalVariants.replaceChildren();
    el.modalVariants.append(node('span', 'variants-label', 'Choose your preference'));
    const row = node('div', 'variants-row');
    item.variants.forEach((variant, idx) => {
      const btn = node(
        'button',
        `variant-choice${idx === 0 ? ' is-selected' : ''}`,
        `${variant.label} · ${formatPriceValue(variant.price)}`,
      );
      btn.type = 'button';
      btn.addEventListener('click', () => {
        state.selectedVariantIndex = idx;
        for (const other of row.querySelectorAll('.variant-choice')) {
          other.classList.remove('is-selected');
        }
        btn.classList.add('is-selected');
        el.modalPrice.textContent = formatPriceValue(variant.price);
      });
      row.append(btn);
    });
    el.modalVariants.append(row);
    el.modalVariants.hidden = false;
    el.modalPrice.textContent = formatPriceValue(item.variants[0].price);
  } else {
    el.modalVariants.hidden = true;
    el.modalPrice.textContent = item.price === null ? item.priceLabel || 'MRP' : formatPriceValue(item.price);
  }

  el.dishModal.hidden = false;
  document.body.style.overflow = 'hidden';
  el.modalClose.focus();
}

function closeDishModal() {
  el.dishModal.hidden = true;
  state.activeDish = null;
  document.body.style.overflow = '';
}

/* ==================== TABLE TRAY ==================== */
function getTrayTotals() {
  let count = 0;
  let subtotal = 0;
  for (const entry of state.tray) {
    count += entry.qty;
    if (typeof entry.price === 'number') {
      subtotal += entry.price * entry.qty;
    }
  }
  return { count, subtotal };
}

function addToTray(item, variant = null, silent = false) {
  const key = variant ? `${item.id}::${variant.label}` : item.id;
  const existing = state.tray.find((entry) => entry.key === key);
  if (existing) {
    existing.qty += 1;
  } else {
    state.tray.push({
      key,
      id: item.id,
      name: item.name,
      variant: variant?.label ?? null,
      price: variant ? variant.price : item.price,
      qty: 1,
    });
  }
  saveTray();
  updateTrayUi();
  if (!silent) {
    const label = variant ? `${item.name} (${variant.label})` : item.name;
    showToast(`Added ${label} to your table tray.`);
  }
}

function changeTrayQty(key, delta) {
  const entry = state.tray.find((item) => item.key === key);
  if (!entry) return;
  entry.qty += delta;
  if (entry.qty <= 0) {
    state.tray = state.tray.filter((item) => item.key !== key);
  }
  saveTray();
  updateTrayUi();
}

function updateTrayUi() {
  const { count, subtotal } = getTrayTotals();
  el.trayCount.textContent = String(count);
  el.trayCount.hidden = count === 0;

  el.floatingCount.textContent = `${count} ${count === 1 ? 'item' : 'items'}`;
  el.floatingTotal.textContent = `₹${subtotal}`;
  el.floatingTray.hidden = count === 0;
  el.traySubtotal.textContent = `₹${subtotal}`;

  el.trayBody.replaceChildren();
  if (state.tray.length === 0) {
    const empty = node('div', 'tray-empty');
    empty.append(
      node('p', '', 'Your table tray is empty.'),
      node('p', '', 'Tap "+ Add" on any plate or pour to prepare your order summary.'),
    );
    el.trayBody.append(empty);
    el.copyTrayBtn.disabled = true;
    el.clearTrayBtn.disabled = true;
    return;
  }

  el.copyTrayBtn.disabled = false;
  el.clearTrayBtn.disabled = false;

  for (const entry of state.tray) {
    const row = node('div', 'tray-item');
    const info = node('div', 'tray-item-info');
    const title = entry.variant ? `${entry.name} (${entry.variant})` : entry.name;
    info.append(
      node('p', 'tray-item-name', title),
      node('p', 'tray-item-meta', typeof entry.price === 'number' ? `₹${entry.price} each` : 'MRP at counter'),
    );

    const qty = node('div', 'qty-controls');
    const minus = node('button', 'qty-btn', '−');
    minus.type = 'button';
    minus.setAttribute('aria-label', `Decrease quantity of ${title}`);
    minus.addEventListener('click', () => changeTrayQty(entry.key, -1));

    const val = node('span', 'qty-val', String(entry.qty));

    const plus = node('button', 'qty-btn', '+');
    plus.type = 'button';
    plus.setAttribute('aria-label', `Increase quantity of ${title}`);
    plus.addEventListener('click', () => changeTrayQty(entry.key, 1));

    qty.append(minus, val, plus);
    row.append(info, qty);
    el.trayBody.append(row);
  }
}

function openTrayDrawer() {
  updateTrayUi();
  el.trayDrawer.hidden = false;
  document.body.style.overflow = 'hidden';
  el.trayClose.focus();
}

function closeTrayDrawer() {
  el.trayDrawer.hidden = true;
  document.body.style.overflow = '';
}

async function copyTraySummary() {
  if (state.tray.length === 0) return;
  const { subtotal } = getTrayTotals();
  const lines = [
    `${CAFE_INFO.name} — Table Order`,
    '--------------------------------',
    ...state.tray.map((entry) => {
      const label = entry.variant ? `${entry.name} (${entry.variant})` : entry.name;
      const linePrice = typeof entry.price === 'number' ? `₹${entry.price * entry.qty}` : 'MRP';
      return `${entry.qty}× ${label} — ${linePrice}`;
    }),
    '--------------------------------',
    `Estimated Subtotal: ₹${subtotal} (taxes & MRP items extra)`,
  ];
  const text = lines.join('\n');
  try {
    await navigator.clipboard.writeText(text);
    showToast('Order summary copied! Ready to share with your barista.');
  } catch {
    showToast('Could not copy automatically. Please screenshot your tray.');
  }
}

/* ==================== EVENTS ==================== */
el.searchInput.addEventListener('input', () => {
  state.search = el.searchInput.value;
  renderMenu();
});

for (const pill of el.dietPills) {
  pill.addEventListener('click', () => {
    state.diet = pill.dataset.diet;
    for (const other of el.dietPills) {
      const active = other === pill;
      other.classList.toggle('is-active', active);
      other.setAttribute('aria-pressed', String(active));
    }
    renderMenu();
  });
}

el.sortSelect.addEventListener('change', () => {
  state.sort = el.sortSelect.value;
  renderMenu();
});

for (const btn of el.viewBtns) {
  btn.addEventListener('click', () => {
    state.view = btn.dataset.view;
    for (const other of el.viewBtns) {
      const active = other === btn;
      other.classList.toggle('is-active', active);
      other.setAttribute('aria-pressed', String(active));
    }
    renderMenu();
  });
}

el.resetFiltersBtn.addEventListener('click', () => {
  state.search = '';
  state.diet = 'all';
  state.category = 'all';
  state.sort = 'curated';
  el.searchInput.value = '';
  el.sortSelect.value = 'curated';
  for (const pill of el.dietPills) {
    const active = pill.dataset.diet === 'all';
    pill.classList.toggle('is-active', active);
    pill.setAttribute('aria-pressed', String(active));
  }
  renderCategoryRail();
  renderMenu();
});

el.modalClose.addEventListener('click', closeDishModal);
el.dishModal.addEventListener('click', (event) => {
  if (event.target === el.dishModal) closeDishModal();
});
el.modalAddBtn.addEventListener('click', () => {
  if (!state.activeDish) return;
  const variant = state.activeDish.variants?.[state.selectedVariantIndex] ?? null;
  addToTray(state.activeDish, variant);
  closeDishModal();
});

el.trayTrigger.addEventListener('click', openTrayDrawer);
el.floatingTray.addEventListener('click', openTrayDrawer);
el.trayClose.addEventListener('click', closeTrayDrawer);
el.trayDrawer.addEventListener('click', (event) => {
  if (event.target === el.trayDrawer) closeTrayDrawer();
});
el.copyTrayBtn.addEventListener('click', copyTraySummary);
el.clearTrayBtn.addEventListener('click', () => {
  state.tray = [];
  saveTray();
  updateTrayUi();
  showToast('Table tray cleared.');
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (!el.dishModal.hidden) closeDishModal();
    else if (!el.trayDrawer.hidden) closeTrayDrawer();
  }
});

window.addEventListener('resize', () => {
  positionCategoryIndicator();
});

window.addEventListener(
  'scroll',
  () => {
    el.topbar.classList.toggle('is-scrolled', window.scrollY > 12);
  },
  { passive: true },
);

/* ==================== INIT ==================== */
updateStats();
renderRituals();
renderCategoryRail();
renderMenu();
updateTrayUi();
