
const loginPanel = document.getElementById('loginPanel');
const dashboard = document.getElementById('dashboard');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');
const saveMessage = document.getElementById('saveMessage');

const movieForm = document.getElementById('movieForm');
const adminMovies = document.getElementById('adminMovies');
const formTitle = document.getElementById('formTitle');
const saveMovieButton = document.getElementById('saveMovieButton');
const cancelEditButton = document.getElementById('cancelEditButton');

const adminReports = document.getElementById('adminReports');
const reportsPendingBadge = document.getElementById('reportsPendingBadge');
const reportStatusFilter = document.getElementById('reportStatusFilter');
const refreshReportsButton = document.getElementById('refreshReportsButton');

const adminSuggestions = document.getElementById('adminSuggestions');
const suggestionsPendingBadge = document.getElementById('suggestionsPendingBadge');
const suggestionStatusFilter = document.getElementById('suggestionStatusFilter');
const refreshSuggestionsButton = document.getElementById('refreshSuggestionsButton');

const adminMoviesView = document.getElementById('adminMoviesView');
const adminSeriesView = document.getElementById('adminSeriesView');
const adminReportsView = document.getElementById('adminReportsView');
const adminSuggestionsView = document.getElementById('adminSuggestionsView');

let editingMovieId = null;
let reportsCache = [];
let suggestionsCache = [];

function setPosterPreview(previewId, src) {
    const container = document.getElementById(previewId);
    if (!container) return;

    if (src) {
        let img = container.querySelector('img');
        if (!img) {
            img = document.createElement('img');
            img.alt = 'Vista previa del póster';
            container.appendChild(img);
        }
        img.src = src;
        container.hidden = false;
    } else {
        container.innerHTML = '';
        container.hidden = true;
    }
}

function bindPosterPreview(form, previewId) {
    const fileInput = form?.elements?.namedItem('poster');
    if (!fileInput) return;

    let activeObjectUrl = null;

    fileInput.addEventListener('change', () => {
        if (activeObjectUrl) {
            URL.revokeObjectURL(activeObjectUrl);
            activeObjectUrl = null;
        }

        const file = fileInput.files?.[0];
        if (!file) {
            setPosterPreview(previewId, '');
            return;
        }

        activeObjectUrl = URL.createObjectURL(file);
        setPosterPreview(previewId, activeObjectUrl);
    });
}

window.CineLibreAdminUI = {
    setPosterPreview,
    bindPosterPreview
};

bindPosterPreview(movieForm, 'moviePosterPreview');

// --------------------------------------------------
// SESIÓN (SUPABASE AUTH)
// --------------------------------------------------

function showDashboard(authenticated) {
    loginPanel.hidden = authenticated;
    dashboard.hidden = !authenticated;

    if (authenticated) {
        loadMovies();
        loadReports();
        loadSuggestions();
    }
}

async function checkSession() {
    try {
        const authenticated = await window.CineLibreSupabase.isAdminSession();
        showDashboard(authenticated);
    } catch {
        showDashboard(false);
    }
}

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    loginError.textContent = '';
    loginError.className = 'form-message';

    try {
        const sb = window.CineLibreSupabase.getClient();
        const formData = new FormData(loginForm);
        const email = String(formData.get('email') || '').trim();
        const password = String(formData.get('password') || '');

        const { data, error } = await sb.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            throw new Error(error.message || 'Credenciales inválidas.');
        }

        if (data?.user?.app_metadata?.role !== 'admin') {
            await sb.auth.signOut();
            throw new Error('Esta cuenta no tiene permisos de administrador.');
        }

        loginForm.reset();
        showDashboard(true);

    } catch (err) {
        loginError.textContent = err.message;
        loginError.className = 'form-message error';
    }
});

document.getElementById('logoutButton').addEventListener('click', async () => {
    try {
        if (window.CineLibreSupabase?.isConfigured()) {
            await window.CineLibreSupabase.getClient().auth.signOut();
        }
    } finally {
        cancelEdit();
        showDashboard(false);
    }
});

// --------------------------------------------------
// CANCELAR EDICIÓN
// --------------------------------------------------

function cancelEdit() {
    editingMovieId = null;

    movieForm.reset();
    setPosterPreview('moviePosterPreview', '');

    formTitle.textContent = 'Registrar película';
    saveMovieButton.textContent = 'Guardar película';
    cancelEditButton.hidden = true;

    saveMessage.textContent = '';
    saveMessage.className = 'form-message';
}

cancelEditButton.addEventListener('click', cancelEdit);

// --------------------------------------------------
// REGISTRAR Y EDITAR PELÍCULAS
// --------------------------------------------------

movieForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    saveMessage.textContent = 'Guardando...';
    saveMessage.className = 'form-message';

    try {
        const sb = window.CineLibreSupabase.getClient();
        const form = new FormData(movieForm);
        const posterFile = form.get('poster');
        const yearRaw = String(form.get('year') || '').trim();

        const payload = {
            title: String(form.get('title') || '').trim(),
            year: yearRaw ? Number(yearRaw) : null,
            director: String(form.get('director') || '').trim() || null,
            genre: String(form.get('genre') || '').trim() || null,
            description: String(form.get('description') || '').trim() || null,
            playback_type: String(form.get('playbackType') || 'external'),
            playback_url: String(form.get('playbackUrl') || '').trim() || null,
            source_name: String(form.get('sourceName') || '').trim() || null,
            source_url: String(form.get('sourceUrl') || '').trim() || null,
            content_type: 'movie',
            published: 1
        };

        let oldPosterToDelete = null;

        if (posterFile && posterFile.size > 0) {
            const uploaded = await window.CineLibreSupabase.uploadPosterFile(posterFile);
            payload.poster_path = uploaded.publicUrl;

            if (editingMovieId) {
                const { data: existing } = await sb
                    .from('movies')
                    .select('poster_path')
                    .eq('id', editingMovieId)
                    .maybeSingle();
                oldPosterToDelete = existing?.poster_path || null;
            }
        }

        const isCreate = !editingMovieId;

        if (isCreate) {
            const { error } = await sb.from('movies').insert({
                id: window.crypto.randomUUID(),
                rights_status: '',
                created_at: new Date().toISOString(),
                ...payload
            });
            if (error) throw new Error(error.message || 'No se pudo registrar la película.');
        } else {
            const { error } = await sb
                .from('movies')
                .update(payload)
                .eq('id', editingMovieId);
            if (error) throw new Error(error.message || 'No se pudo actualizar la película.');

            if (oldPosterToDelete) {
                await window.CineLibreSupabase.deletePosterByUrl(oldPosterToDelete);
            }
        }

        cancelEdit();

        saveMessage.textContent = isCreate
            ? 'Película registrada correctamente.'
            : 'Película actualizada correctamente.';

        saveMessage.className = 'form-message success';

        await loadMovies();

    } catch (err) {
        saveMessage.textContent = err.message;
        saveMessage.className = 'form-message error';
    }
});

// --------------------------------------------------
// CARGAR PELÍCULA PARA EDITAR
// --------------------------------------------------

function editMovie(movie) {
    editingMovieId = movie.id;

    movieForm.elements.namedItem('title').value =
        movie.title || '';

    movieForm.elements.namedItem('year').value =
        movie.year || '';

    movieForm.elements.namedItem('director').value =
        movie.director || '';

    movieForm.elements.namedItem('genre').value =
        movie.genre || '';

    movieForm.elements.namedItem('description').value =
        movie.description || '';

    movieForm.elements.namedItem('playbackType').value =
        movie.playback_type || 'external';

    movieForm.elements.namedItem('playbackUrl').value =
        movie.playback_url || '';

    movieForm.elements.namedItem('sourceName').value =
        movie.source_name || '';

    movieForm.elements.namedItem('sourceUrl').value =
        movie.source_url || '';

    setPosterPreview('moviePosterPreview', movie.poster_path || '');

    movieForm.elements.namedItem('poster').value = '';

    formTitle.textContent = 'Editar película';
    saveMovieButton.textContent = 'Guardar cambios';
    cancelEditButton.hidden = false;

    saveMessage.textContent = 'Editando: ' + movie.title;
    saveMessage.className = 'form-message';

    movieForm.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}

// --------------------------------------------------
// LISTADO DE PELÍCULAS
// --------------------------------------------------

async function loadMovies() {
    adminMovies.innerHTML =
        '<p class="empty-admin">Cargando...</p>';

    try {
        const sb = window.CineLibreSupabase.getClient();
        const { data, error } = await sb
            .from('movies')
            .select('*')
            .eq('content_type', 'movie')
            .order('created_at', { ascending: false });

        if (error) {
            throw new Error(error.message || 'No se pudieron cargar las películas.');
        }

        const movies = data || [];

        if (!movies.length) {
            adminMovies.innerHTML =
                '<p class="empty-admin">Aún no has registrado películas.</p>';
            return;
        }

        adminMovies.innerHTML = movies.map(movie => `
            <article class="admin-movie">

                <strong>${escapeHTML(movie.title)}</strong>

                <small>
                    ${movie.year || 'Año desconocido'}
                    · ${escapeHTML(movie.genre || '')}
                </small>

                <div class="movie-actions">

                    <button type="button" data-edit="${escapeHTML(movie.id)}">
                        Editar
                    </button>

                    <button
                        type="button"
                        class="danger"
                        data-delete="${escapeHTML(movie.id)}"
                    >
                        Eliminar
                    </button>

                </div>

            </article>
        `).join('');

    } catch (err) {
        adminMovies.innerHTML =
            `<p class="empty-admin">${escapeHTML(err.message)}</p>`;
    }
}

// --------------------------------------------------
// ACCIONES DEL LISTADO DE PELÍCULAS
// --------------------------------------------------

adminMovies.addEventListener('click', async (e) => {
    const editButton = e.target.closest('[data-edit]');
    const deleteButton = e.target.closest('[data-delete]');

    try {
        const sb = window.CineLibreSupabase.getClient();

        if (editButton) {
            const { data: movie, error } = await sb
                .from('movies')
                .select('*')
                .eq('id', editButton.dataset.edit)
                .maybeSingle();

            if (error) throw new Error(error.message || 'No se pudo cargar la película.');

            if (movie) {
                editMovie(movie);
            }

            return;
        }

        if (deleteButton) {
            const confirmed = confirm(
                '¿Eliminar esta película y sus archivos?'
            );

            if (!confirmed) return;

            const movieId = deleteButton.dataset.delete;
            const { data: existing } = await sb
                .from('movies')
                .select('poster_path')
                .eq('id', movieId)
                .maybeSingle();

            const { error } = await sb
                .from('movies')
                .delete()
                .eq('id', movieId);

            if (error) throw new Error(error.message || 'No se pudo eliminar la película.');

            if (existing?.poster_path) {
                await window.CineLibreSupabase.deletePosterByUrl(existing.poster_path);
            }

            if (
                editingMovieId !== null &&
                String(editingMovieId) === movieId
            ) {
                cancelEdit();
            }

            await loadMovies();
        }

    } catch (err) {
        alert(err.message);
    }
});

// --------------------------------------------------
// UTILIDAD: ESCAPAR HTML
// --------------------------------------------------

function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}

// --------------------------------------------------
// ACTUALIZAR PELÍCULAS
// --------------------------------------------------

document.getElementById('refreshButton')
    .addEventListener('click', loadMovies);

// --------------------------------------------------
// BUSCADOR DE PELÍCULAS
// --------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('movieSearch');
    const movieList = document.getElementById('adminMovies');

    if (!searchInput || !movieList) return;

    function filterMovies() {
        const search = searchInput.value
            .trim()
            .toLowerCase();

        const movies = movieList.querySelectorAll('.admin-movie');

        movies.forEach(movie => {
            const title = movie.textContent.toLowerCase();

            movie.style.display = title.includes(search)
                ? ''
                : 'none';
        });
    }

    searchInput.addEventListener('input', filterMovies);

    const observer = new MutationObserver(filterMovies);

    observer.observe(movieList, {
        childList: true,
        subtree: true
    });
});

// --------------------------------------------------
// REPORTES DE USUARIOS
// --------------------------------------------------

const reportStatusLabels = {
    pending: 'Pendiente',
    reviewing: 'En revisión',
    resolved: 'Resuelto'
};

// Estos valores coinciden con los problem_type del backend.
const reportProblemLabels = {
    video_not_loading: 'El video no carga',
    buffering: 'El video se queda cargando',
    no_audio: 'No tiene audio',
    wrong_content: 'Contenido incorrecto',
    link_unavailable: 'Enlace no disponible',
    other: 'Otro problema'
};

// --------------------------------------------------
// INFORMACIÓN DEL REPORTE
// --------------------------------------------------

function reportContentLabel(report) {
    const type = String(report.content_type || '').toLowerCase();

    if (type === 'episode') {
        const series = report.series_title || 'Serie';

        const season = report.season_number
            ? ` · Temporada ${report.season_number}`
            : '';

        return `Episodio de ${series}${season}`;
    }

    return 'Película';
}

function reportTitle(report) {
    if (report.content_title) {
        return report.content_title;
    }

    if (report.series_title) {
        return report.series_title;
    }

    return `Contenido #${report.content_id || 'desconocido'}`;
}

function formatReportDate(value) {
    if (!value) {
        return 'Fecha no disponible';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleString('es-CO', {
        dateStyle: 'medium',
        timeStyle: 'short'
    });
}

// --------------------------------------------------
// MOSTRAR REPORTES
// --------------------------------------------------

function renderReports() {
    if (!adminReports) return;

    const filter = reportStatusFilter?.value || 'all';

    const filteredReports = reportsCache.filter(report =>
        filter === 'all' || report.status === filter
    );

    const pendingCount = reportsCache.filter(report =>
        report.status === 'pending'
    ).length;

    if (reportsPendingBadge) {
        reportsPendingBadge.textContent = pendingCount
            ? `(${pendingCount})`
            : '';
    }

    if (!filteredReports.length) {
        adminReports.innerHTML = `
            <p class="empty-admin">
                ${filter === 'all'
                    ? 'No hay reportes recibidos.'
                    : 'No hay reportes con este estado.'}
            </p>
        `;
        return;
    }

    adminReports.innerHTML = filteredReports.map(report => {
        const status = reportStatusLabels[report.status]
            || report.status
            || 'Sin estado';

        const problem = reportProblemLabels[report.problem_type]
            || report.problem_type
            || 'Problema no especificado';

        return `
            <article class="admin-movie admin-report">

                <div class="report-info">

                    <div class="report-header">
                        <strong>${escapeHTML(reportTitle(report))}</strong>
                        <span class="report-status-pill status-${escapeHTML(report.status)}">
                            ${escapeHTML(status)}
                        </span>
                    </div>

                    <small>
                        ${escapeHTML(reportContentLabel(report))}
                        · ${escapeHTML(problem)}
                    </small>

                    <p class="report-description">
                        ${escapeHTML(report.description || 'Sin descripción.')}
                    </p>

                    <small>
                        ${escapeHTML(formatReportDate(report.created_at))}
                    </small>

                </div>

                <div class="movie-actions report-actions">

                    <label>
                        Estado

                        <select
                            class="report-status-select"
                            data-report-status="${escapeHTML(report.id)}"
                            aria-label="Estado del reporte"
                        >

                            <option
                                value="pending"
                                ${report.status === 'pending' ? 'selected' : ''}
                            >
                                Pendiente
                            </option>

                            <option
                                value="reviewing"
                                ${report.status === 'reviewing' ? 'selected' : ''}
                            >
                                En revisión
                            </option>

                            <option
                                value="resolved"
                                ${report.status === 'resolved' ? 'selected' : ''}
                            >
                                Resuelto
                            </option>

                        </select>
                    </label>

                </div>

            </article>
        `;
    }).join('');
}

// --------------------------------------------------
// CONSULTAR REPORTES EN SUPABASE
// --------------------------------------------------

async function loadReports() {
    if (!adminReports) return;

    adminReports.innerHTML =
        '<p class="empty-admin">Cargando reportes...</p>';

    try {
        const sb = window.CineLibreSupabase.getClient();
        const { data: reports, error } = await sb
            .from('reports')
            .select('id, content_type, content_id, series_id, season_id, problem_type, description, status, created_at')
            .order('created_at', { ascending: false });

        if (error) {
            throw new Error(error.message || 'No se pudieron cargar los reportes.');
        }

        const rawReports = Array.isArray(reports) ? reports : [];

        const movieIds = [...new Set(
            rawReports
                .flatMap(r => [r.content_type === 'movie' ? r.content_id : null, r.series_id])
                .filter(Boolean)
        )];
        const episodeIds = [...new Set(
            rawReports
                .filter(r => r.content_type === 'episode' && r.content_id)
                .map(r => r.content_id)
        )];
        const seasonIds = [...new Set(
            rawReports.map(r => r.season_id).filter(Boolean)
        )];

        const [moviesRes, episodesRes, seasonsRes] = await Promise.all([
            movieIds.length
                ? sb.from('movies').select('id, title').in('id', movieIds)
                : { data: [] },
            episodeIds.length
                ? sb.from('episodes').select('id, title, episode_number').in('id', episodeIds)
                : { data: [] },
            seasonIds.length
                ? sb.from('seasons').select('id, season_number').in('id', seasonIds)
                : { data: [] }
        ]);

        const movieTitleById = new Map((moviesRes.data || []).map(m => [String(m.id), m.title]));
        const episodeById = new Map((episodesRes.data || []).map(e => [String(e.id), e]));
        const seasonById = new Map((seasonsRes.data || []).map(s => [String(s.id), s]));

        const statusOrder = { pending: 0, reviewing: 1, resolved: 2 };

        reportsCache = rawReports
            .map(r => {
                const ep = episodeById.get(String(r.content_id));
                const season = seasonById.get(String(r.season_id));
                return {
                    ...r,
                    content_title: r.content_type === 'movie'
                        ? movieTitleById.get(String(r.content_id)) || null
                        : ep?.title || null,
                    series_title: movieTitleById.get(String(r.series_id)) || null,
                    season_number: season?.season_number ?? null,
                    episode_number: ep?.episode_number ?? null
                };
            })
            .sort((a, b) => {
                const sa = statusOrder[a.status] ?? 99;
                const sbOrder = statusOrder[b.status] ?? 99;
                if (sa !== sbOrder) return sa - sbOrder;
                return new Date(b.created_at) - new Date(a.created_at);
            });

        renderReports();

    } catch (err) {
        adminReports.innerHTML = `
            <p class="empty-admin">
                ${escapeHTML(err.message)}
            </p>
        `;

        if (reportsPendingBadge) {
            reportsPendingBadge.textContent = '';
        }
    }
}

// --------------------------------------------------
// CAMBIAR ENTRE CATÁLOGO Y REPORTES
// --------------------------------------------------

document.querySelectorAll('[data-admin-view]').forEach(button => {
    button.addEventListener('click', () => {
        const view = button.dataset.adminView;

        if (adminMoviesView) {
            adminMoviesView.hidden = view !== 'movies';
        }

        if (adminSeriesView) {
            adminSeriesView.hidden = view !== 'series';
        }

        if (adminReportsView) {
            adminReportsView.hidden = view !== 'reports';
        }

        if (adminSuggestionsView) {
            adminSuggestionsView.hidden = view !== 'suggestions';
        }

        document.querySelectorAll('[data-admin-view]').forEach(navButton => {
            const isActive = navButton === button;
            navButton.classList.toggle('button-primary', isActive);
            navButton.classList.toggle('button-secondary', !isActive);
            navButton.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });

        if (view === 'series' && typeof loadAdminSeries === 'function') {
            loadAdminSeries();
        }

        if (view === 'reports') {
            loadReports();
        }

        if (view === 'suggestions') {
            loadSuggestions();
        }
    });
});

// --------------------------------------------------
// FILTRAR REPORTES POR ESTADO
// --------------------------------------------------

reportStatusFilter?.addEventListener('change', renderReports);

// --------------------------------------------------
// ACTUALIZAR REPORTES
// --------------------------------------------------

refreshReportsButton?.addEventListener('click', loadReports);

// --------------------------------------------------
// ACTUALIZAR ESTADO DE UN REPORTE
// --------------------------------------------------

adminReports?.addEventListener('change', async event => {
    const select = event.target.closest('[data-report-status]');

    if (!select) return;

    const reportId = select.dataset.reportStatus;
    const newStatus = select.value;

    select.disabled = true;

    try {
        const sb = window.CineLibreSupabase.getClient();
        const { error } = await sb
            .from('reports')
            .update({ status: newStatus })
            .eq('id', Number(reportId));

        if (error) {
            throw new Error(error.message || 'No se pudo actualizar el reporte.');
        }

        const report = reportsCache.find(item =>
            String(item.id) === String(reportId)
        );

        if (report) {
            report.status = newStatus;
        }

        renderReports();

    } catch (err) {
        alert(err.message);
        await loadReports();

    } finally {
        select.disabled = false;
    }
});

// --------------------------------------------------
// SUGERENCIAS DE USUARIOS
// --------------------------------------------------

const suggestionStatusLabels = {
    pending: 'Pendiente',
    reviewed: 'En revisión',
    added: 'Agregada',
    dismissed: 'Descartada'
};

function renderSuggestions() {
    if (!adminSuggestions) return;

    const filter = suggestionStatusFilter?.value || 'all';
    const filtered = suggestionsCache.filter(item =>
        filter === 'all' || item.status === filter
    );

    const pendingCount = suggestionsCache.filter(item =>
        item.status === 'pending'
    ).length;

    if (suggestionsPendingBadge) {
        suggestionsPendingBadge.textContent = pendingCount
            ? `(${pendingCount})`
            : '';
    }

    if (!filtered.length) {
        adminSuggestions.innerHTML = `
            <p class="empty-admin">
                ${filter === 'all'
                    ? 'No hay sugerencias recibidas.'
                    : 'No hay sugerencias con este estado.'}
            </p>
        `;
        return;
    }

    adminSuggestions.innerHTML = filtered.map(item => {
        const statusLabel = suggestionStatusLabels[item.status] || item.status;
        const typeLabel = item.content_type === 'series' ? 'Serie' : 'Película';
        const yearLabel = item.release_year ? ` · ${item.release_year}` : '';

        return `
            <article class="admin-movie admin-report">
                <div class="report-info">
                    <div class="report-header">
                        <strong>${escapeHTML(item.title)}</strong>
                        <span class="report-status-pill status-${escapeHTML(item.status)}">
                            ${escapeHTML(statusLabel)}
                        </span>
                    </div>

                    <small>${escapeHTML(typeLabel + yearLabel)}</small>

                    <p class="report-description">
                        ${escapeHTML(item.notes || 'Sin notas adicionales.')}
                    </p>

                    <small>${escapeHTML(formatReportDate(item.created_at))}</small>
                </div>

                <div class="movie-actions report-actions">
                    <label>
                        Estado
                        <select
                            class="report-status-select"
                            data-suggestion-status="${escapeHTML(item.id)}"
                            aria-label="Estado de la sugerencia"
                        >
                            <option value="pending" ${item.status === 'pending' ? 'selected' : ''}>Pendiente</option>
                            <option value="reviewed" ${item.status === 'reviewed' ? 'selected' : ''}>En revisión</option>
                            <option value="added" ${item.status === 'added' ? 'selected' : ''}>Agregada</option>
                            <option value="dismissed" ${item.status === 'dismissed' ? 'selected' : ''}>Descartada</option>
                        </select>
                    </label>
                </div>
            </article>
        `;
    }).join('');
}

async function loadSuggestions() {
    if (!adminSuggestions) return;

    adminSuggestions.innerHTML = '<p class="empty-admin">Cargando sugerencias...</p>';

    try {
        const sb = window.CineLibreSupabase.getClient();
        const { data, error } = await sb
            .from('suggestions')
            .select('id, title, content_type, release_year, notes, status, created_at')
            .order('created_at', { ascending: false });

        if (error) {
            if (error.code === 'PGRST205') {
                throw new Error('La tabla public.suggestions aún no existe en Supabase. Ejecuta la migración SQL primero.');
            }
            throw new Error(error.message || 'No se pudieron cargar las sugerencias.');
        }

        const statusOrder = { pending: 0, reviewed: 1, added: 2, dismissed: 3 };
        suggestionsCache = (Array.isArray(data) ? data : []).sort((a, b) => {
            const sa = statusOrder[a.status] ?? 99;
            const sbOrder = statusOrder[b.status] ?? 99;
            if (sa !== sbOrder) return sa - sbOrder;
            return new Date(b.created_at) - new Date(a.created_at);
        });

        renderSuggestions();
    } catch (err) {
        adminSuggestions.innerHTML = `<p class="empty-admin">${escapeHTML(err.message)}</p>`;
        if (suggestionsPendingBadge) {
            suggestionsPendingBadge.textContent = '';
        }
    }
}

suggestionStatusFilter?.addEventListener('change', renderSuggestions);
refreshSuggestionsButton?.addEventListener('click', loadSuggestions);

adminSuggestions?.addEventListener('change', async event => {
    const select = event.target.closest('[data-suggestion-status]');
    if (!select) return;

    const suggestionId = select.dataset.suggestionStatus;
    const newStatus = select.value;
    select.disabled = true;

    try {
        const sb = window.CineLibreSupabase.getClient();
        const { error } = await sb
            .from('suggestions')
            .update({ status: newStatus })
            .eq('id', Number(suggestionId));

        if (error) {
            throw new Error(error.message || 'No se pudo actualizar la sugerencia.');
        }

        const item = suggestionsCache.find(entry => String(entry.id) === String(suggestionId));
        if (item) {
            item.status = newStatus;
        }
        renderSuggestions();
    } catch (err) {
        alert(err.message);
        await loadSuggestions();
    } finally {
        select.disabled = false;
    }
});

// --------------------------------------------------
// INICIAR
// --------------------------------------------------

checkSession();
