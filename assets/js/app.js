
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
    favoritesOnly: false
};

const grid = document.getElementById('movieGrid');
const empty = document.getElementById('emptyState');

function renderMovies() {
    const movies = filterMovies(
        MOVIES,
        state.query,
        state.genre,
        state.sort,
        state.favoritesOnly,
        state.favorites
    );

    document.getElementById('catalogCount').innerHTML =
        `${movies.length} <span>${movies.length === 1 ? 'título' : 'títulos'} en esta vista</span>`;

    grid.innerHTML = movies.map(movie => {
        const isFavorite = state.favorites.includes(movie.id);

        const contentType =
            movie.contentType ||
            movie.content_type ||
            'movie';

        const isSeries = contentType === 'series';

        return `
            <article
                class="movie-card"
                data-id="${escapeHTML(movie.id)}"
                tabindex="0"
                aria-label="Ver detalles de ${escapeHTML(movie.title)}">

                <div
                    class="poster"
                    style="background:radial-gradient(circle at 50% 35%,${posterTone(movie.genre)},#141311 76%)">

                    ${
                        movie.poster
                            ? `
                                <img
                                    class="poster-image"
                                    src="${escapeHTML(movie.poster)}"
                                    alt=""
                                    loading="lazy">
                            `
                            : `
                                <span class="poster-art">
                                    ${escapeHTML(movie.symbol)}
                                </span>
                            `
                    }

                    <span class="poster-label">
                        ${escapeHTML(movie.title)}
                    </span>

                    <span class="content-type-label">
                        ${isSeries ? 'SERIE' : 'PELÍCULA'}
                    </span>

                    <button
                        class="favorite-button ${isFavorite ? 'is-favorite' : ''}"
                        data-favorite="${escapeHTML(movie.id)}"
                        aria-label="${isFavorite ? 'Quitar de' : 'Añadir a'} favoritos">

                        ${isFavorite ? '♥' : '♡'}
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
}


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

document.getElementById('searchInput').addEventListener('input', e => {
    state.query = e.target.value;
    renderMovies();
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

            renderMovies();
        }
    } catch (error) {
        console.error('Error cargando catálogo:', error);
        // Si falla Supabase, se conserva el catálogo de demostración.
    }
}


// ==================================================
// INICIALIZAR
// ==================================================

renderMovies();
loadMovies();
