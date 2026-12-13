const normalize = (value = '') => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const onlyDigits = (value = '') => value.replace(/\D/g, '');
const parseCurrency = (value = '') => {
  const cleaned = String(value).replace(/[^\d,]/g, '');
  if (!onlyDigits(cleaned)) return null;
  const [integerPart, decimalPart = ''] = cleaned.split(',');
  const integer = onlyDigits(integerPart).replace(/^0+(?=\d)/, '').slice(0, 12);
  return Number(`${integer || '0'}.${onlyDigits(decimalPart).slice(0, 2).padEnd(2, '0')}`);
};
const formatCurrency = (value = '') => {
  const amount = parseCurrency(value);
  if (amount === null) return '';
  return amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
};
const formatCurrencyWhileTyping = (value = '') => {
  const cleaned = String(value).replace(/[^\d,]/g, '');
  if (!onlyDigits(cleaned)) return '';
  const [integerPart, decimalPart] = cleaned.split(',');
  const integer = onlyDigits(integerPart).replace(/^0+(?=\d)/, '').slice(0, 12) || '0';
  const grouped = Number(integer).toLocaleString('pt-BR');
  if (decimalPart === undefined) return `R$ ${grouped}`;
  return `R$ ${grouped},${onlyDigits(decimalPart).slice(0, 2)}`;
};
const currencyValue = (value = '') => {
  const amount = parseCurrency(value);
  return amount === null ? '' : String(amount);
};
document.querySelectorAll('[data-currency]').forEach((input) => {
  input.addEventListener('input', () => { input.value = formatCurrencyWhileTyping(input.value); });
  input.addEventListener('blur', () => { input.value = formatCurrency(input.value); });
});
document.querySelectorAll('[data-area]').forEach((input) => {
  const formatArea = () => {
    const digits = onlyDigits(input.value).replace(/^0+(?=\d)/, '').slice(0, 9);
    input.value = digits ? `${Number(digits).toLocaleString('pt-BR')} m²` : '';
  };
  input.addEventListener('input', formatArea);
  input.addEventListener('blur', formatArea);
});
const FAVORITES_KEY = 'nexo:favoritos';
const getFavorites = () => {
  try { return new Set(JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]')); }
  catch (_) { return new Set(); }
};
const saveFavorites = (favorites) => {
  try { localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites])); } catch (_) {}
};
let favorites = getFavorites();

function refreshFavorites() {
  document.querySelectorAll('[data-favorites-count]').forEach((el) => { el.textContent = String(favorites.size); });
  document.querySelectorAll('[data-favorite]').forEach((button) => {
    const active = favorites.has(button.dataset.favorite);
    button.classList.toggle('is-favorite', active);
    button.setAttribute('aria-pressed', String(active));
    if (button.classList.contains('icon-button')) button.textContent = active ? '♥' : '♡';
    else button.textContent = active ? '♥ Favoritado' : '♡ Favoritar';
  });
}

document.querySelectorAll('[data-favorite]').forEach((button) => {
  button.addEventListener('click', () => {
    const code = button.dataset.favorite;
    favorites.has(code) ? favorites.delete(code) : favorites.add(code);
    saveFavorites(favorites);
    refreshFavorites();
    if (window.__nexoApplyFilters) window.__nexoApplyFilters();
  });
});
refreshFavorites();

document.querySelectorAll('[data-share]').forEach((button) => {
  button.addEventListener('click', async () => {
    const url = button.dataset.shareUrl ? new URL(button.dataset.shareUrl, window.location.href).href : window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: document.title, text: button.dataset.share, url });
      else {
        await navigator.clipboard.writeText(url);
        const original = button.textContent;
        button.textContent = button.classList.contains('icon-button') ? '✓' : 'Link copiado';
        setTimeout(() => { button.textContent = original; }, 1800);
      }
    } catch (_) { /* cancelado pelo usuário */ }
  });
});

// Catálogo profissional
const grid = document.getElementById('property-grid');
if (grid) {
  const params = new URLSearchParams(window.location.search);
  const state = {
    category: params.get('categoria') || 'todos',
    purpose: params.get('finalidade') || '',
    region: normalize(params.get('regiao') || ''),
    q: params.get('q') || '',
    sort: 'relevancia',
    favoritesOnly: params.get('favoritos') === '1',
    price: '', area: '', bedrooms: '', bathrooms: '', parking: '', features: new Set(),
  };
  const els = {
    q: document.getElementById('filter-q'), purpose: document.getElementById('filter-purpose'),
    region: document.getElementById('filter-region'), sort: document.getElementById('filter-sort'),
    favorites: document.getElementById('filter-favorites'), price: document.getElementById('filter-price'),
    area: document.getElementById('filter-area'), bedrooms: document.getElementById('filter-bedrooms'),
    bathrooms: document.getElementById('filter-bathrooms'), parking: document.getElementById('filter-parking'),
    count: document.getElementById('results-count'), label: document.getElementById('results-label'),
    chips: document.getElementById('active-chips'), empty: document.getElementById('empty-state'),
  };
  els.q.value = state.q; els.purpose.value = state.purpose; els.region.value = state.region;
  const cards = [...grid.querySelectorAll('[data-category]')];
  const labels = { residencial: 'Residencial', comercial: 'Comercial', industrial: 'Industrial', terrenos: 'Terrenos e áreas', venda: 'Comprar', locacao: 'Alugar' };

  function matches(card) {
    const num = (name) => Number(card.dataset[name]) || null;
    if (state.category !== 'todos' && card.dataset.category !== state.category) return false;
    if (state.purpose && card.dataset.purpose !== state.purpose) return false;
    if (state.region && normalize(card.dataset.neighborhood) !== state.region) return false;
    if (state.favoritesOnly && !favorites.has(card.dataset.code)) return false;
    if (state.q) {
      const terms = normalize(state.q).split(/\s+/).filter(Boolean);
      const haystack = normalize(`${card.dataset.code} ${card.dataset.search}`);
      if (!terms.every((term) => haystack.includes(term))) return false;
    }
    if (state.price && (!num('price') || num('price') > Number(state.price))) return false;
    if (state.area && (!num('area') || num('area') < Number(state.area))) return false;
    // Quartos só se aplicam ao residencial; não penaliza galpão/terreno/comercial.
    if (state.bedrooms && card.dataset.category === 'residencial' && (!num('bedrooms') || num('bedrooms') < Number(state.bedrooms))) return false;
    if (state.bathrooms && card.dataset.category !== 'terrenos' && card.dataset.category !== 'industrial' && (!num('bathrooms') || num('bathrooms') < Number(state.bathrooms))) return false;
    if (state.parking && (!num('parking') || num('parking') < Number(state.parking))) return false;
    const cardFeatures = normalize(card.dataset.features || '').split('|');
    for (const feature of state.features) if (!cardFeatures.includes(normalize(feature))) return false;
    return true;
  }

  function chip(label, clear) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'chip'; button.textContent = `${label} ×`;
    button.setAttribute('aria-label', `Remover filtro ${label}`);
    button.addEventListener('click', clear);
    return button;
  }

  function apply() {
    document.querySelectorAll('[data-filter]').forEach((button) => {
      const selected = button.dataset.filter === state.category;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    els.favorites.classList.toggle('active', state.favoritesOnly);
    els.favorites.setAttribute('aria-pressed', String(state.favoritesOnly));

    const visible = cards.filter(matches);
    const sorted = [...cards].sort((a, b) => {
      const priceA = Number(a.dataset.price) || Infinity, priceB = Number(b.dataset.price) || Infinity;
      if (state.sort === 'menor-preco') return priceA - priceB;
      if (state.sort === 'maior-preco') return (Number(b.dataset.price) || -1) - (Number(a.dataset.price) || -1);
      if (state.sort === 'maior-area') return (Number(b.dataset.area) || 0) - (Number(a.dataset.area) || 0);
      return Number(b.dataset.featured === 'true') - Number(a.dataset.featured === 'true');
    });
    sorted.forEach((card) => { card.hidden = !visible.includes(card); grid.appendChild(card); });
    els.count.textContent = String(visible.length);
    els.label.textContent = visible.length === 1 ? 'oportunidade encontrada' : 'oportunidades encontradas';
    els.empty.hidden = visible.length !== 0;
    grid.hidden = visible.length === 0;

    els.chips.replaceChildren();
    const add = (label, clear) => els.chips.appendChild(chip(label, () => { clear(); syncInputs(); apply(); }));
    if (state.q) add(`“${state.q}”`, () => { state.q = ''; });
    if (state.category !== 'todos') add(labels[state.category], () => { state.category = 'todos'; });
    if (state.purpose) add(labels[state.purpose], () => { state.purpose = ''; });
    if (state.region) add(els.region.selectedOptions[0]?.textContent || state.region, () => { state.region = ''; });
    if (state.favoritesOnly) add('Só favoritos', () => { state.favoritesOnly = false; });
    if (state.price) add(`Até R$ ${Number(state.price).toLocaleString('pt-BR')}`, () => { state.price = ''; });
    if (state.area) add(`Desde ${state.area} m²`, () => { state.area = ''; });
    if (state.bedrooms) add(`${state.bedrooms}+ quartos`, () => { state.bedrooms = ''; });
    if (state.bathrooms) add(`${state.bathrooms}+ banheiros`, () => { state.bathrooms = ''; });
    if (state.parking) add(`${state.parking}+ vagas`, () => { state.parking = ''; });
    state.features.forEach((feature) => add(feature, () => state.features.delete(feature)));
  }

  function syncInputs() {
    els.q.value = state.q; els.purpose.value = state.purpose; els.region.value = state.region;
    els.price.value = state.price ? Number(state.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : ''; els.area.value = state.area; els.bedrooms.value = state.bedrooms;
    els.bathrooms.value = state.bathrooms; els.parking.value = state.parking;
    document.querySelectorAll('[data-feature-filter]').forEach((input) => { input.checked = state.features.has(input.value); });
  }
  function clearAll() {
    Object.assign(state, { category: 'todos', purpose: '', region: '', q: '', favoritesOnly: false, price: '', area: '', bedrooms: '', bathrooms: '', parking: '' });
    state.features.clear(); syncInputs(); apply();
  }

  document.querySelectorAll('[data-filter]').forEach((button) => button.addEventListener('click', () => { state.category = button.dataset.filter; apply(); }));
  els.q.addEventListener('input', () => { state.q = els.q.value; apply(); });
  els.purpose.addEventListener('change', () => { state.purpose = els.purpose.value; apply(); });
  els.region.addEventListener('change', () => { state.region = normalize(els.region.value); apply(); });
  els.sort.addEventListener('change', () => { state.sort = els.sort.value; apply(); });
  els.favorites.addEventListener('click', () => { state.favoritesOnly = !state.favoritesOnly; apply(); });
  els.price.addEventListener('input', () => { state.price = currencyValue(els.price.value); apply(); });
  [['area', els.area], ['bedrooms', els.bedrooms], ['bathrooms', els.bathrooms], ['parking', els.parking]]
    .forEach(([key, el]) => el.addEventListener('input', () => { state[key] = el.value; apply(); }));
  document.querySelectorAll('[data-feature-filter]').forEach((input) => input.addEventListener('change', () => {
    input.checked ? state.features.add(input.value) : state.features.delete(input.value);
    apply();
  }));
  document.getElementById('clear-filters').addEventListener('click', clearAll);
  document.querySelectorAll('[data-clear-filters]').forEach((button) => button.addEventListener('click', clearAll));
  window.__nexoApplyFilters = apply;
  apply();
}

// Captação: monta mensagem e abre WhatsApp, sem backend.
document.querySelectorAll('[data-whatsapp-form]').forEach((form) => {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const intent = form.dataset.intent === 'avaliacao' ? 'quero avaliar meu imóvel' : 'quero anunciar meu imóvel';
    const lines = [
      `Olá, Nexo. Sou ${data.get('nome') || ''} e ${intent}.`,
      `Tipo: ${data.get('tipo') || ''}`,
      `Bairro/região: ${data.get('bairro') || ''}`,
    ];
    if (data.get('objetivo')) lines.push(`Objetivo: ${data.get('objetivo')}`);
    if (data.get('valor')) lines.push(`Valor pretendido: ${data.get('valor')}`);
    if (data.get('area')) lines.push(`Área aproximada: ${data.get('area')}`);
    if (data.get('detalhes')) lines.push(`Detalhes: ${data.get('detalhes')}`);
    lines.push('Autorizo o contato da Nexo sobre esta solicitação.');
    window.open(`https://wa.me/5592994451220?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer');
  });
});
