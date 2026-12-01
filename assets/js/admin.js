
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

const adminCatalogView = document.getElementById('adminCatalogView');
const adminReportsView = document.getElementById('adminReportsView');

let editingMovieId = null;
let reportsCache = [];

// --------------------------------------------------
// API
// --------------------------------------------------

async function api(url, options = {}) {
    const response = await fetch(url, {
        credentials: 'same-origin',
        ...options
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.error || 'Ocurrió un error.');
    }

    return data;
}

// --------------------------------------------------
// SESIÓN
// --------------------------------------------------

function showDashboard(authenticated) {
    loginPanel.hidden = authenticated;
    dashboard.hidden = !authenticated;

    if (authenticated) {
        loadMovies();
        loadReports();
    }
}

async function checkSession() {
    try {
        const session = await api('/api/session');
        showDashboard(session.authenticated);
    } catch {
        showDashboard(false);
    }
}

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    loginError.textContent = '';
    loginError.className = 'form-message';

    try {
        await api('/api/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(
                Object.fromEntries(new FormData(loginForm))
            )
        });

        loginForm.reset();
        showDashboard(true);

    } catch (err) {
        loginError.textContent = err.message;
        loginError.className = 'form-message error';
    }
});

document.getElementById('logoutButton').addEventListener('click', async () => {
    try {
        await api('/api/logout', {
            method: 'POST'
        });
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
        const form = new FormData(movieForm);

        form.delete('rightsStatus');
        form.delete('rightsEvidence');
        form.delete('published');

        const url = editingMovieId
            ? `/api/admin/movies/${editingMovieId}`
            : '/api/admin/movies';

        const method = editingMovieId ? 'PUT' : 'POST';

        const result = await api(url, {
            method,
            body: form
        });

        cancelEdit();

        saveMessage.textContent = result.message ||
            (method === 'POST'
                ? 'Película registrada correctamente.'
                : 'Película actualizada correctamente.');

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
        const movies = (await api('/api/admin/movies')).filter(movie =>
            (movie.content_type || movie.contentType || 'movie') !== 'series'
        );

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
        if (editButton) {
            const movies = await api('/api/admin/movies');

            const movie = movies.find(item =>
                String(item.id) === editButton.dataset.edit
            );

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

            await api(
                `/api/admin/movies/${deleteButton.dataset.delete}`,
                {
                    method: 'DELETE'
                }
            );

            if (
                editingMovieId !== null &&
                String(editingMovieId) === deleteButton.dataset.delete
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

                    <strong>${escapeHTML(reportTitle(report))}</strong>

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
// CONSULTAR REPORTES EN MYSQL
// --------------------------------------------------

async function loadReports() {
    if (!adminReports) return;

    adminReports.innerHTML =
        '<p class="empty-admin">Cargando reportes...</p>';

    try {
        const reports = await api('/api/admin/reports');

        reportsCache = Array.isArray(reports)
            ? reports
            : [];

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

        if (adminCatalogView) {
            adminCatalogView.hidden = view !== 'catalog';
        }

        if (adminReportsView) {
            adminReportsView.hidden = view !== 'reports';
        }

        document.querySelectorAll('[data-admin-view]').forEach(navButton => {
            navButton.classList.toggle(
                'button-primary',
                navButton === button
            );

            navButton.classList.toggle(
                'button-secondary',
                navButton !== button
            );
        });

        if (view === 'reports') {
            loadReports();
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
        const result = await api(
            `/api/admin/reports/${encodeURIComponent(reportId)}/status`,
            {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    status: newStatus
                })
            }
        );

        const report = reportsCache.find(item =>
            String(item.id) === String(reportId)
        );

        if (report) {
            report.status = newStatus;
        }

        renderReports();

        if (result.message) {
            console.info(result.message);
        }

    } catch (err) {
        alert(err.message);
        await loadReports();

    } finally {
        select.disabled = false;
    }
});

// --------------------------------------------------
// INICIAR
// --------------------------------------------------

checkSession();
