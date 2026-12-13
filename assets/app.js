const params = new URLSearchParams(window.location.search);
let activeCategory = params.get('categoria') || 'todos';
const activePurpose = params.get('finalidade') || '';
const activeRegion = (params.get('regiao') || '').toLowerCase();

function applyFilters() {
  document.querySelectorAll('[data-filter]').forEach((button) => {
    const selected = button.dataset.filter === activeCategory;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });

  document.querySelectorAll('[data-category]').forEach((card) => {
    const categoryMatches = activeCategory === 'todos' || card.dataset.category === activeCategory;
    const purposeMatches = !activePurpose || card.dataset.purpose === activePurpose;
    const regionMatches = !activeRegion || card.dataset.neighborhood === activeRegion;
    card.hidden = !(categoryMatches && purposeMatches && regionMatches);
  });
}

document.querySelectorAll('[data-filter]').forEach((button) => {
  button.addEventListener('click', () => {
    activeCategory = button.dataset.filter;
    applyFilters();
  });
});

applyFilters();

document.querySelectorAll('[data-share]').forEach((button) => {
  button.addEventListener('click', async () => {
    const shareData = {
      title: document.title,
      text: button.dataset.share,
      url: window.location.href,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(window.location.href);
        button.textContent = 'Link copiado';
      }
    } catch (_) {
      // O usuário pode cancelar o compartilhamento; nenhuma ação é necessária.
    }
  });
});
