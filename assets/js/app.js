
const FAVORITES_STORAGE_KEY = 'cinelibre.favorites.v1';

function loadFavorites() {
    try {
        const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return [...new Set(parsed.map(id => String(id)).filter(Boolean))];
    } catch {
        return [];
    }
}

function saveFavorites(favorites) {
    try {
        window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
        // Ignore storage errors (e.g. private browsing quota)
    }
}

const state = {
    query: '',
    genre: 'all',
    sort: 'featured',
    favorites: loadFavorites(),
    favoritesOnly: false,
    loading: Boolean(window.CineLibreSupabase?.isConfigured())
};

const grid = document.getElementById('movieGrid');
const empty = document.getElementById('emptyState');

function heartIconSVG(filled) {
    return `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 20.5s-7-4.5-9-9.2C1.4 7.7 3.7 4.5 7.2 4.5c2 0 3.7 1 4.8 2.6 1.1-1.6 2.8-2.6 4.8-2.6 3.5 0 5.8 3.2 4.2 6.8-2 4.7-9 9.2-9 9.2z"></path>
        </svg>
    `;
}

function renderFilterChips() {
    const chipsContainer = document.getElementById('filterChips');
    const genreSelect = document.getElementById('genreFilter');
    if (!chipsContainer || !genreSelect) return;

    const availableGenres = new Set(
        MOVIES.map(m => m.genre).filter(Boolean)
    );

    const options = Array.from(genreSelect.options).filter(
        opt => opt.value === 'all' || availableGenres.has(opt.value)
    );

    chipsContainer.innerHTML = options.map(opt => {
        const label = opt.value === 'all' ? 'Todo' : opt.textContent.trim();
        const selected = state.genre === opt.value ? 'selected' : '';
        return `<button class="chip ${selected}" type="button" data-genre="${escapeHTML(opt.value)}">${escapeHTML(label)}</button>`;
    }).join('');
}

function renderMovies() {
    const countEl = document.getElementById('catalogCount');

    if (state.loading) {
        if (countEl) {
            countEl.innerHTML = 'Cargando <span>catálogo...</span>';
        }
        grid.innerHTML = Array.from({ length: 6 }, () => `
            <div class="movie-card movie-skeleton" aria-hidden="true">
                <div class="poster skeleton-box"></div>
                <div class="movie-meta">
                    <div class="skeleton-line"></div>
                </div>
            </div>
        `).join('');
        empty.hidden = true;
        grid.hidden = false;
        return;
    }

    const movies = filterMovies(
        MOVIES,
        state.query,
        state.genre,
        state.sort,
        state.favoritesOnly,
        state.favorites
    );

    if (countEl) {
        countEl.innerHTML =
            `${movies.length} <span>${movies.length === 1 ? 'título' : 'títulos'} en esta vista</span>`;
    }

    grid.innerHTML = movies.map((movie, index) => {
        const isFavorite = state.favorites.includes(movie.id);

        const contentType =
            movie.contentType ||
            movie.content_type ||
            'movie';

        const isSeries = contentType === 'series';
        const fetchPriority = index < 4 ? 'high' : 'low';

        return `
            <article
                class="movie-card"
                data-id="${escapeHTML(movie.id)}"
                tabindex="0"
                aria-label="Ver detalles de ${escapeHTML(movie.title)}">

                <div
                    class="poster"
                    style="background:radial-gradient(circle at 50% 35%,${posterTone(movie.genre)},#141311 76%)">

                    <span class="poster-art" aria-hidden="true">
                        ${escapeHTML(movie.symbol)}
                    </span>

                    ${
                        movie.poster
                            ? `
                                <img
                                    class="poster-image"
                                    src="${escapeHTML(movie.poster)}"
                                    alt=""
                                    width="300"
                                    height="450"
                                    loading="lazy"
                                    decoding="async"
                                    fetchpriority="${fetchPriority}">
                            `
                            : ''
                    }

                    <span class="poster-label">
                        ${escapeHTML(movie.title)}
                    </span>

                    <span class="content-type-label">
                        ${isSeries ? 'SERIE' : 'PELÍCULA'}
                    </span>

                    <button
                        class="favorite-button ${isFavorite ? 'is-favorite' : ''}"
                        type="button"
                        data-favorite="${escapeHTML(movie.id)}"
                        aria-label="${isFavorite ? 'Quitar de' : 'Añadir a'} favoritos">
                        ${heartIconSVG(isFavorite)}
                    </button>
                </div>

                <div class="movie-meta">
                    <div>
                        <h3 class="movie-title">
                            ${escapeHTML(movie.title)}
                        </h3>

                        <span class="movie-year">
                            ${movie.year || 'Año desconocido'}
                            · ${escapeHTML(movie.director || 'Sin director')}
                        </span>
                    </div>

                    <span class="movie-genre">
                        ${escapeHTML(movie.genre)}
                    </span>
                </div>
            </article>
        `;
    }).join('');

    empty.hidden = movies.length !== 0;
    grid.hidden = movies.length === 0;

    const emptySuggestBtn = document.getElementById('emptySuggestButton');
    if (emptySuggestBtn) {
        const trimmed = state.query.trim();
        emptySuggestBtn.textContent = trimmed
            ? `Sugerir "${trimmed.slice(0, 28)}${trimmed.length > 28 ? '…' : ''}"`
            : 'Sugerir título';
    }
}

grid.addEventListener('error', e => {
    if (e.target && e.target.matches('img.poster-image')) {
        e.target.remove();
    }
}, true);


// ==================================================
// COLORES DE PÓSTER
// ==================================================

function posterTone(genre) {
    return ({
        terror: '#4a2824',
        drama: '#303a42',
        comedia: '#55452c',
        documental: '#34433a',
        animacion: '#46364c'
    })[genre] || '#38352e';
}


// ==================================================
// BÚSQUEDA Y FILTROS
// ==================================================

let searchDebounceTimer = null;
const searchInputEl = document.getElementById('searchInput');
const searchShortcutEl = document.getElementById('searchShortcut');

if (searchShortcutEl) {
    const isApple = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
    searchShortcutEl.textContent = isApple ? '⌘ K' : 'Ctrl K';
}

searchInputEl.addEventListener('input', e => {
    const value = e.target.value;
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
        state.query = value;
        renderMovies();
    }, 120);
});

searchInputEl.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        if (searchInputEl.value) {
            searchInputEl.value = '';
            state.query = '';
            renderMovies();
        } else {
            searchInputEl.blur();
        }
    }
});

document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputEl.focus();
        searchInputEl.select();
    }
});

document.getElementById('genreFilter').addEventListener('change', e => {
    state.genre = e.target.value;
    syncChips();
    renderMovies();
});

document.getElementById('sortSelect').addEventListener('change', e => {
    state.sort = e.target.value;
    renderMovies();
});

document.getElementById('filterChips').addEventListener('click', e => {
    const chip = e.target.closest('[data-genre]');

    if (!chip) return;

    state.genre = chip.dataset.genre;

    document.getElementById('genreFilter').value = state.genre;

    syncChips();
    renderMovies();
});

function syncChips() {
    document.querySelectorAll('.chip').forEach(chip => {
        chip.classList.toggle(
            'selected',
            chip.dataset.genre === state.genre
        );
    });
}


// ==================================================
// TARJETAS Y FAVORITOS
// ==================================================

grid.addEventListener('click', e => {
    const fav = e.target.closest('[data-favorite]');

    if (fav) {
        e.stopPropagation();

        const id = fav.dataset.favorite;

        state.favorites = state.favorites.includes(id)
            ? state.favorites.filter(x => x !== id)
            : [...state.favorites, id];

        saveFavorites(state.favorites);
        renderMovies();
        return;
    }

    const card = e.target.closest('[data-id]');

    if (card) {
        const movie = MOVIES.find(m => String(m.id) === card.dataset.id);

        if (movie) {
            openMovieDetails(movie);
        }
    }
});

grid.addEventListener('keydown', e => {
    if (e.target.closest('[data-favorite]')) {
        e.stopPropagation();
        return;
    }

    if (
        (e.key === 'Enter' || e.key === ' ') &&
        e.target.matches('.movie-card')
    ) {
        e.preventDefault();

        const movie = MOVIES.find(
            m => String(m.id) === e.target.dataset.id
        );

        if (movie) {
            openMovieDetails(movie);
        }
    }
});


// ==================================================
// MOSTRAR FAVORITOS
// ==================================================

function syncFavoritesToggleButton() {
    const button = document.getElementById('favoritesToggle');
    if (!button) return;

    button.classList.toggle('is-active', state.favoritesOnly);
    button.setAttribute('aria-pressed', state.favoritesOnly ? 'true' : 'false');
    button.title = state.favoritesOnly
        ? 'Volver al catálogo'
        : 'Ver favoritos';
}

document.getElementById('favoritesToggle').addEventListener('click', () => {
    state.favoritesOnly = !state.favoritesOnly;

    state.query = '';

    document.getElementById('searchInput').value = '';

    syncFavoritesToggleButton();

    renderMovies();

    document.getElementById('catalogo').scrollIntoView({
        behavior: 'smooth'
    });
});


// ==================================================
// LIMPIAR FILTROS
// ==================================================

document.getElementById('clearFilters').addEventListener('click', () => {
    state.query = '';
    state.genre = 'all';
    state.favoritesOnly = false;

    document.getElementById('searchInput').value = '';
    document.getElementById('genreFilter').value = 'all';

    syncFavoritesToggleButton();

    syncChips();
    renderMovies();
});


// ==================================================
// SUGERENCIAS DE TÍTULOS (TARJETA PERSISTENTE + ANTI-SPAM)
// ==================================================

const SUGGESTION_MINIMIZED_KEY = 'cinelibre.suggestionMinimized.v1';
const SUGGESTION_LAST_SENT_KEY = 'cinelibre.suggestionLastSent.v1';
const SUGGESTION_COOLDOWN_MS = 60 * 1000;

const suggestionPanel = document.getElementById('suggestionPanel');
const suggestionForm = document.getElementById('suggestionForm');
const suggestionTitleInput = document.getElementById('suggestionTitle');
const suggestionFeedback = document.getElementById('suggestionFeedback');
const openSuggestionButton = document.getElementById('openSuggestionButton');

function setSuggestionPanelOpen(open, prefillTitle = '', persist = true) {
    if (!suggestionPanel) return;

    suggestionPanel.hidden = !open;
    if (openSuggestionButton) {
        openSuggestionButton.hidden = open;
        openSuggestionButton.setAttribute('aria-expanded', String(open));
    }

    if (persist) {
        try {
            window.localStorage.setItem(SUGGESTION_MINIMIZED_KEY, open ? '0' : '1');
        } catch {
            // Ignore storage errors
        }
    }

    if (open) {
        if (suggestionTitleInput && prefillTitle && !suggestionTitleInput.value.trim()) {
            suggestionTitleInput.value = prefillTitle.trim();
        }
        if (suggestionFeedback) {
            suggestionFeedback.hidden = true;
            suggestionFeedback.className = 'suggestion-feedback';
            suggestionFeedback.textContent = '';
        }
    }
}

(function initSuggestionWidget() {
    let minimized = window.innerWidth <= 700;
    try {
        const saved = window.localStorage.getItem(SUGGESTION_MINIMIZED_KEY);
        if (saved === '1') minimized = true;
        else if (saved === '0') minimized = false;
    } catch {
        // Keep viewport default
    }
    setSuggestionPanelOpen(!minimized, '', false);
})();

document.getElementById('emptySuggestButton')?.addEventListener('click', () => {
    setSuggestionPanelOpen(true, state.query);
    suggestionTitleInput?.focus();
});

openSuggestionButton?.addEventListener('click', () => {
    setSuggestionPanelOpen(true, state.query);
    suggestionTitleInput?.focus();
});

document.getElementById('closeSuggestionButton')?.addEventListener('click', () => {
    setSuggestionPanelOpen(false);
});

suggestionForm?.addEventListener('submit', async e => {
    e.preventDefault();

    const submitButton = document.getElementById('suggestionSubmitButton');
    const formData = new FormData(suggestionForm);
    const honeypot = String(formData.get('website') || '').trim();
    const title = String(formData.get('title') || '').trim();
    const contentType = String(formData.get('content_type') || 'movie');
    const rawYear = String(formData.get('release_year') || '').trim();
    const releaseYear = rawYear ? Number.parseInt(rawYear, 10) : null;
    const notes = String(formData.get('notes') || '').trim();

    if (honeypot) {
        suggestionForm.reset();
        if (suggestionFeedback) {
            suggestionFeedback.textContent = '¡Gracias! Tu sugerencia quedó registrada.';
            suggestionFeedback.className = 'suggestion-feedback is-success';
            suggestionFeedback.hidden = false;
        }
        return;
    }

    if (title.length < 2) {
        if (suggestionFeedback) {
            suggestionFeedback.textContent = 'Escribe al menos 2 caracteres para el título.';
            suggestionFeedback.className = 'suggestion-feedback is-error';
            suggestionFeedback.hidden = false;
        }
        return;
    }

    try {
        const lastSent = Number(window.localStorage.getItem(SUGGESTION_LAST_SENT_KEY) || 0);
        const remainingSec = Math.ceil((SUGGESTION_COOLDOWN_MS - (Date.now() - lastSent)) / 1000);
        if (remainingSec > 0) {
            if (suggestionFeedback) {
                suggestionFeedback.textContent = `Espera ${remainingSec}s antes de enviar otra sugerencia.`;
                suggestionFeedback.className = 'suggestion-feedback is-error';
                suggestionFeedback.hidden = false;
            }
            return;
        }
    } catch {
        // Ignore storage errors
    }

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'Enviando...';
    }

    if (suggestionFeedback) {
        suggestionFeedback.hidden = true;
        suggestionFeedback.className = 'suggestion-feedback';
    }

    try {
        const sb = window.CineLibreSupabase?.getClient();
        const { error } = await sb
            .from('suggestions')
            .insert({
                title,
                content_type: contentType === 'series' ? 'series' : 'movie',
                release_year: Number.isInteger(releaseYear) ? releaseYear : null,
                notes
            });

        if (error) {
            const msg = String(error.message || '');
            if (error.code === 'PGRST205') {
                throw new Error('Las sugerencias aún no están habilitadas en la base de datos.');
            }
            if (msg.includes('already suggested')) {
                throw new Error('Ese título ya fue sugerido recientemente.');
            }
            if (msg.includes('Too many suggestions')) {
                throw new Error('Se alcanzó el límite temporal de sugerencias. Intenta en unos minutos.');
            }
            throw new Error(msg || 'No se pudo enviar la sugerencia.');
        }

        try {
            window.localStorage.setItem(SUGGESTION_LAST_SENT_KEY, String(Date.now()));
        } catch {
            // Ignore storage errors
        }

        suggestionForm.reset();
        if (suggestionFeedback) {
            suggestionFeedback.textContent = '¡Gracias! Tu sugerencia quedó registrada para revisión.';
            suggestionFeedback.className = 'suggestion-feedback is-success';
            suggestionFeedback.hidden = false;
        }
    } catch (error) {
        if (suggestionFeedback) {
            suggestionFeedback.textContent = error.message || 'No se pudo enviar la sugerencia.';
            suggestionFeedback.className = 'suggestion-feedback is-error';
            suggestionFeedback.hidden = false;
        }
    } finally {
        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = 'Enviar sugerencia';
        }
    }
});


// ==================================================
// CERRAR DIÁLOGO
// ==================================================

document.getElementById('dialogClose').addEventListener('click', () => {
    document.getElementById('movieDialog').close();
});

document.getElementById('movieDialog').addEventListener('click', e => {
    if (e.target === e.currentTarget) {
        e.currentTarget.close();
    }
});


// ==================================================
// MENÚ RESPONSIVE
// ==================================================

document.getElementById('menuButton').addEventListener('click', () => {
    const nav = document.querySelector('.main-nav');
    const open = nav.classList.toggle('open');

    document.getElementById('menuButton').setAttribute(
        'aria-expanded',
        String(open)
    );
});


// ==================================================
// CARGAR CATÁLOGO DESDE EL SERVIDOR
// ==================================================

async function loadMovies() {
    try {
        if (!window.CineLibreSupabase?.isConfigured()) {
            return;
        }

        const sb = window.CineLibreSupabase.getClient();
        const { data, error } = await sb
            .from('movies')
            .select('id, title, year, director, genre, description, poster_path, playback_type, playback_url, source_name, source_url, content_type, rights_status, rights_evidence, rights_checked_at, published, created_at')
            .eq('published', 1)
            .order('created_at', { ascending: false });

        if (error) {
            throw new Error(error.message || 'No se pudo cargar el catálogo.');
        }

        if (Array.isArray(data)) {
            MOVIES = data.map(row => {
                const movie = window.CineLibreSupabase.mapMovieRow(row);
                return {
                    ...movie,
                    symbol: (movie.title || 'C').charAt(0).toUpperCase()
                };
            });
        }
    } catch (error) {
        console.error('Error cargando catálogo:', error);
        // Si falla Supabase, se conserva el catálogo de demostración.
    } finally {
        state.loading = false;
        renderFilterChips();
        renderMovies();
    }
}


function renderHomeSponsorSlots() {
    const adsCfg = window.CINELIBRE_ADS_CONFIG || {};
    const slots = [
        { id: 'homeSponsorTop', config: adsCfg.homeTopBanner },
        { id: 'homeSponsorBottom', config: adsCfg.homeBottomBanner }
    ];

    for (const slot of slots) {
        const el = document.getElementById(slot.id);
        if (!el) continue;

        if (!slot.config?.enabled || !slot.config.html) {
            el.hidden = true;
            el.innerHTML = '';
            continue;
        }

        const label = slot.config.label || 'Espacio patrocinado';
        el.innerHTML = `
            <div class="home-sponsor-card">
                <span class="player-sponsor-label">${escapeHTML(label)}</span>
                <div class="player-sponsor-body">${slot.config.html}</div>
            </div>
        `;
        el.hidden = false;
    }
}

// ==================================================
// INICIALIZAR
// ==================================================

renderHomeSponsorSlots();
renderFilterChips();
renderMovies();
loadMovies();
