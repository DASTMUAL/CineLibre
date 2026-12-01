// ==================================================
// ADMINISTRACIÓN DE SERIES
// CineLibre
// ==================================================

const seriesForm = document.getElementById('seriesForm');
const seriesSelect = document.getElementById('seriesSelect');
const seasonForm = document.getElementById('seasonForm');
const seasonSelect = document.getElementById('seasonSelect');
const seasonSelectorArea = document.getElementById('seasonSelectorArea');
const episodeForm = document.getElementById('episodeForm');
const adminEpisodes = document.getElementById('adminEpisodes');

const seriesMessage = document.getElementById('seriesMessage');
const seriesManageMessage = document.getElementById('seriesManageMessage');
const episodeMessage = document.getElementById('episodeMessage');

const adminSeriesList = document.getElementById('adminSeriesList');
const seriesSearch = document.getElementById('seriesSearch');


let allAdminSeries = [];
let editingSeriesId = null;
let editingEpisodeId = null;
let cachedAdminSeries = [];


// ==================================================
// API
// ==================================================

async function seriesApi(url, options = {}) {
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


// ==================================================
// CREAR SERIE
// ==================================================


seriesForm.addEventListener('submit', async event => {
    event.preventDefault();

    const formData = new FormData(seriesForm);

    seriesMessage.textContent = editingSeriesId
        ? 'Actualizando serie...'
        : 'Creando serie...';

    seriesMessage.className = 'form-message';

    try {
        const url = editingSeriesId
            ? `/api/admin/series/${encodeURIComponent(editingSeriesId)}`
            : '/api/admin/series';

        const result = await seriesApi(url, {
            method: editingSeriesId ? 'PUT' : 'POST',
            body: formData
        });

        const savedId = editingSeriesId || result.id;

        cancelSeriesEdit();

        seriesMessage.textContent =
            result.message || 'Serie guardada correctamente.';

        seriesMessage.className = 'form-message success';

        await loadAdminSeries();

        if (savedId) {
            seriesSelect.value = String(savedId);
            await selectSeries();
        }

    } catch (error) {
        seriesMessage.textContent = error.message;
        seriesMessage.className = 'form-message error';
    }
});


// ==================================================
// CARGAR SERIES
// ==================================================




async function loadAdminSeries() {
    const previousSelection = seriesSelect.value;

    seriesSelect.innerHTML = `
        <option value="">Cargando series...</option>
    `;

    if (adminSeriesList) {
        adminSeriesList.innerHTML = `
            <p class="empty-admin">Cargando series...</p>
        `;
    }

    try {
        const movies = await seriesApi('/api/admin/movies');

        cachedAdminSeries = movies.filter(item =>
            item.content_type === 'series' ||
            item.contentType === 'series'
        );

        renderAdminSeries();

        if (!cachedAdminSeries.length) {
            seriesSelect.innerHTML = `
                <option value="">No hay series registradas</option>
            `;

            hideSeriesManagement();
            return;
        }

        seriesSelect.innerHTML = `
            <option value="">Selecciona una serie</option>

            ${cachedAdminSeries.map(item => `
                <option value="${escapeSeriesHTML(item.id)}">
                    ${escapeSeriesHTML(item.title)}
                </option>
            `).join('')}
        `;

        if (
            cachedAdminSeries.some(
                item => String(item.id) === previousSelection
            )
        ) {
            seriesSelect.value = previousSelection;
        }

        seriesManageMessage.textContent = '';

    } catch (error) {
        seriesSelect.innerHTML = `
            <option value="">Error al cargar las series</option>
        `;

        if (adminSeriesList) {
            adminSeriesList.innerHTML = `
                <p class="empty-admin">
                    ${escapeSeriesHTML(error.message)}
                </p>
            `;
        }

        seriesManageMessage.textContent = error.message;
        seriesManageMessage.className = 'form-message error';
    }
}

//--------------------------------------------------------------------

// Mostrar tarjetas de series

/* ==================================================
   MOSTRAR SERIES REGISTRADAS
================================================== */

function renderAdminSeries() {
    if (!adminSeriesList) return;

    const search = String(seriesSearch?.value || '')
        .trim()
        .toLowerCase();

    const filteredSeries = cachedAdminSeries.filter(series =>
        String(series.title || '')
            .toLowerCase()
            .includes(search)
    );

    if (!filteredSeries.length) {
        adminSeriesList.innerHTML = `
            <p class="empty-admin">
                No se encontraron series.
            </p>
        `;
        return;
    }

    adminSeriesList.innerHTML = filteredSeries.map(series => `
        <article class="admin-movie">

            <strong>
                ${escapeSeriesHTML(series.title)}
            </strong>

            <small>
                ${series.year || 'Año desconocido'}
                · ${escapeSeriesHTML(series.genre || 'Sin género')}
            </small>

            <div class="movie-actions">

                <button
                    type="button"
                    data-series-manage="${escapeSeriesHTML(series.id)}"
                >
                    Administrar
                </button>

                <button
                    type="button"
                    class="danger"
                    data-series-delete="${escapeSeriesHTML(series.id)}"
                >
                    Eliminar
                </button>

            </div>

        </article>
    `).join('');
}


/* ==================================================
   BUSCADOR DE SERIES
================================================== */

if (seriesSearch) {
    seriesSearch.addEventListener('input', renderAdminSeries);
}


/* ==================================================
   BOTONES DE LA LISTA DE SERIES
================================================== */

if (adminSeriesList) {
    adminSeriesList.addEventListener('click', async event => {
        const manageButton = event.target.closest(
            '[data-series-manage]'
        );

        const deleteButton = event.target.closest(
            '[data-series-delete]'
        );

        // Administrar una serie
        if (manageButton) {
            const seriesId = manageButton.dataset.seriesManage;

            seriesSelect.value = seriesId;

            await selectSeries();

            document.getElementById('seriesSelect')
                .scrollIntoView({
                    behavior: 'smooth',
                    block: 'center'
                });

            return;
        }

        // Eliminar una serie
        if (deleteButton) {
            const seriesId = deleteButton.dataset.seriesDelete;

            const series = cachedAdminSeries.find(
                item => String(item.id) === String(seriesId)
            );

            if (!series) return;

            const confirmed = confirm(
                `¿Eliminar la serie "${series.title}"?\n\n` +
                'También se eliminarán todas sus temporadas y episodios.'
            );

            if (!confirmed) return;

            deleteButton.disabled = true;
            deleteButton.textContent = 'Eliminando...';

            try {
                const result = await seriesApi(
                    `/api/admin/series/${encodeURIComponent(seriesId)}`,
                    {
                        method: 'DELETE'
                    }
                );

                seriesManageMessage.textContent =
                    result.message || 'Serie eliminada correctamente.';

                seriesManageMessage.className =
                    'form-message success';

                // Si era la serie seleccionada, limpiar el contenido
                if (seriesSelect.value === String(seriesId)) {
                    seriesSelect.value = '';
                    hideSeriesManagement();
                }

                await loadAdminSeries();

            } catch (error) {
                seriesManageMessage.textContent = error.message;
                seriesManageMessage.className = 'form-message error';

                deleteButton.disabled = false;
                deleteButton.textContent = 'Eliminar';
            }
        }
    });
}


// ==================================================
// SELECCIONAR SERIE
// ==================================================

seriesSelect.addEventListener('change', selectSeries);

async function selectSeries() {
    const seriesId = seriesSelect.value;

    hideSeriesManagement();

    if (!seriesId) return;

    seasonForm.hidden = false;

    await loadAdminSeasons(seriesId);
}


// ==================================================
// CARGAR TEMPORADAS
// ==================================================

async function loadAdminSeasons(seriesId) {
    seasonSelect.innerHTML = `
        <option value="">Cargando temporadas...</option>
    `;

    try {
        const seasons = await seriesApi(
            `/api/movies/${encodeURIComponent(seriesId)}/seasons`
        );

        if (!Array.isArray(seasons) || seasons.length === 0) {
            seasonSelect.innerHTML = `
                <option value="">Todavía no hay temporadas</option>
            `;

            seasonSelectorArea.hidden = true;
            episodeForm.hidden = true;
            adminEpisodes.innerHTML = '';

            return;
        }

        seasonSelect.innerHTML = `
            <option value="">Selecciona una temporada</option>
            ${seasons.map(season => `
                <option value="${escapeSeriesHTML(season.id)}">
                    ${escapeSeriesHTML(
                        season.title ||
                        `Temporada ${season.seasonNumber}`
                    )}
                </option>
            `).join('')}
        `;

        seasonSelectorArea.hidden = false;

        // Seleccionar automáticamente la primera temporada
        seasonSelect.value = String(seasons[0].id);

        await selectSeason();

    } catch (error) {
        seriesManageMessage.textContent = error.message;
        seriesManageMessage.className = 'form-message error';
    }
}


// ==================================================
// SELECCIONAR TEMPORADA
// ==================================================

seasonSelect.addEventListener('change', selectSeason);

async function selectSeason() {
    const seasonId = seasonSelect.value;

    episodeForm.hidden = !seasonId;
    adminEpisodes.innerHTML = '';

    if (!seasonId) return;

    await loadAdminEpisodes(seasonId);
}


// ==================================================
// CREAR TEMPORADA
// ==================================================

seasonForm.addEventListener('submit', async event => {
    event.preventDefault();

    const seriesId = seriesSelect.value;

    if (!seriesId) {
        seriesManageMessage.textContent = 'Selecciona una serie primero.';
        seriesManageMessage.className = 'form-message error';
        return;
    }

    const formData = new FormData(seasonForm);

    const seasonNumber = Number(formData.get('seasonNumber'));
    const title = String(formData.get('title') || '').trim();

    seriesManageMessage.textContent = 'Creando temporada...';
    seriesManageMessage.className = 'form-message';

    try {
        const result = await seriesApi(
            `/api/admin/series/${encodeURIComponent(seriesId)}/seasons`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    seasonNumber,
                    title
                })
            }
        );

        seasonForm.reset();

        seriesManageMessage.textContent =
            result.message || 'Temporada creada correctamente.';

        seriesManageMessage.className = 'form-message success';

        await loadAdminSeasons(seriesId);

    } catch (error) {
        seriesManageMessage.textContent = error.message;
        seriesManageMessage.className = 'form-message error';
    }
});


// ==================================================
// CREAR EPISODIO
// ==================================================

episodeForm.addEventListener('submit', async event => {
    event.preventDefault();

    const seasonId = seasonSelect.value;

    if (!seasonId) {
        episodeMessage.textContent = 'Selecciona una temporada.';
        episodeMessage.className = 'form-message error';
        return;
    }

    const formData = new FormData(episodeForm);

    const episodeData = {
        episodeNumber: Number(formData.get('episodeNumber')),
        title: String(formData.get('title') || '').trim(),
        description: String(formData.get('description') || '').trim(),
        playbackType: formData.get('playbackType'),
        playbackUrl: String(formData.get('playbackUrl') || '').trim(),
        sourceName: String(formData.get('sourceName') || '').trim(),
        sourceUrl: String(formData.get('sourceUrl') || '').trim()
    };

    episodeMessage.textContent = 'Guardando episodio...';
    episodeMessage.className = 'form-message';

    try {
        const url = editingEpisodeId
    ? `/api/admin/episodes/${encodeURIComponent(editingEpisodeId)}`
    : `/api/admin/seasons/${encodeURIComponent(seasonId)}/episodes`;

        const result = await seriesApi(url, {
            method: editingEpisodeId ? 'PUT' : 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(episodeData)
        });

        cancelEpisodeEdit();

        episodeMessage.textContent =
            result.message || 'Episodio guardado correctamente.';

        episodeMessage.className = 'form-message success';

        await loadAdminEpisodes(seasonId);

        episodeForm.reset();

        episodeMessage.textContent =
            result.message || 'Episodio guardado correctamente.';

        episodeMessage.className = 'form-message success';

        await loadAdminEpisodes(seasonId);

    } catch (error) {
        episodeMessage.textContent = error.message;
        episodeMessage.className = 'form-message error';
    }
});


// ==================================================
// LISTAR EPISODIOS
// ==================================================


async function loadAdminEpisodes(seasonId) {
    adminEpisodes.innerHTML = `
        <p class="empty-admin">Cargando episodios...</p>
    `;

    try {
        const episodes = await seriesApi(
            `/api/seasons/${encodeURIComponent(seasonId)}/episodes`
        );

        if (!Array.isArray(episodes) || episodes.length === 0) {
            adminEpisodes.innerHTML = `
                <p class="empty-admin">
                    Esta temporada todavía no tiene episodios.
                </p>
            `;
            return;
        }

        adminEpisodes.innerHTML = episodes.map(episode => `
            <article class="admin-movie">
                <strong>
                    Episodio ${escapeSeriesHTML(
                        episode.episodeNumber ?? episode.episode_number
                    )}
                    · ${escapeSeriesHTML(episode.title)}
                </strong>

                <small>
                    ${escapeSeriesHTML(
                        episode.playbackType ||
                        episode.playback_type ||
                        'external'
                    )}
                </small>

                <div class="movie-actions">
                    <button
                        type="button"
                        data-action="edit-episode"
                        data-id="${escapeSeriesHTML(episode.id)}"
                    >
                        Editar
                    </button>

                    <button
                        type="button"
                        class="danger"
                        data-action="delete-episode"
                        data-id="${escapeSeriesHTML(episode.id)}"
                    >
                        Eliminar
                    </button>
                </div>
            </article>
        `).join('');

    } catch (error) {
        adminEpisodes.innerHTML = `
            <p class="empty-admin">
                ${escapeSeriesHTML(error.message)}
            </p>
        `;
    }
}


// Acciones de episodios
adminEpisodes.addEventListener('click', async event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const episodeId = button.dataset.id;
    const action = button.dataset.action;
    const seasonId = seasonSelect.value;

    if (action === 'edit-episode') {
        try {
            const episodes = await seriesApi(
                `/api/seasons/${encodeURIComponent(seasonId)}/episodes`
            );

            const episode = episodes.find(
                item => String(item.id) === String(episodeId)
            );

            if (!episode) return;

            editingEpisodeId = episode.id;

            episodeForm.elements.namedItem('episodeNumber').value =
                episode.episodeNumber ?? episode.episode_number ?? '';

            episodeForm.elements.namedItem('title').value =
                episode.title || '';

            episodeForm.elements.namedItem('description').value =
                episode.description || '';

            episodeForm.elements.namedItem('playbackType').value =
                episode.playbackType || episode.playback_type || 'external';

            episodeForm.elements.namedItem('playbackUrl').value =
                episode.playbackUrl || episode.playback_url || '';

            episodeForm.elements.namedItem('sourceName').value =
                episode.sourceName || episode.source_name || '';

            episodeForm.elements.namedItem('sourceUrl').value =
                episode.sourceUrl || episode.source_url || '';

            episodeMessage.textContent =
                `Editando episodio: ${episode.title}`;

            episodeMessage.className = 'form-message';

            episodeForm.querySelector('[type="submit"]').textContent =
                'Guardar cambios';

            addEpisodeCancelButton();

            episodeForm.scrollIntoView({
                behavior: 'smooth',
                block: 'center'
            });

        } catch (error) {
            episodeMessage.textContent = error.message;
            episodeMessage.className = 'form-message error';
        }

        return;
    }

    if (action === 'delete-episode') {
        if (!confirm('¿Eliminar este episodio?')) return;

        try {
            await seriesApi(
                `/api/admin/episodes/${encodeURIComponent(episodeId)}`,
                { method: 'DELETE' }
            );

            await loadAdminEpisodes(seasonId);

            episodeMessage.textContent =
                'Episodio eliminado correctamente.';
            episodeMessage.className = 'form-message success';

        } catch (error) {
            episodeMessage.textContent = error.message;
            episodeMessage.className = 'form-message error';
        }
    }
});


function cancelEpisodeEdit() {
    editingEpisodeId = null;
    episodeForm.reset();

    episodeForm.querySelector('[type="submit"]').textContent =
        'Guardar episodio';

    const cancelButton = document.getElementById('cancelEpisodeEdit');
    if (cancelButton) cancelButton.remove();
}


function addEpisodeCancelButton() {
    if (document.getElementById('cancelEpisodeEdit')) return;

    const button = document.createElement('button');
    button.id = 'cancelEpisodeEdit';
    button.type = 'button';
    button.className = 'button button-secondary';
    button.textContent = 'Cancelar edición';

    button.addEventListener('click', cancelEpisodeEdit);

    episodeForm.querySelector('[type="submit"]').after(button);
}


// ==================================================
// ACTUALIZAR SERIES
// ==================================================

document.getElementById('refreshSeriesButton')
    .addEventListener('click', loadAdminSeries);


// ==================================================
// OCULTAR ADMINISTRACIÓN DE TEMPORADAS
// ==================================================

function hideSeriesManagement() {
    seasonForm.hidden = true;
    seasonSelectorArea.hidden = true;
    episodeForm.hidden = true;

    seasonSelect.innerHTML = '';
    adminEpisodes.innerHTML = '';
}


// ==================================================
// ESCAPAR HTML
// ==================================================

function escapeSeriesHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}







function editSeries(seriesId) {
    const series = allAdminSeries.find(
        item => String(item.id) === String(seriesId)
    );

    if (!series) return;

    editingSeriesId = series.id;

    seriesForm.elements.namedItem('title').value = series.title || '';
    seriesForm.elements.namedItem('year').value = series.year || '';
    seriesForm.elements.namedItem('director').value = series.director || '';
    seriesForm.elements.namedItem('genre').value = series.genre || '';
    seriesForm.elements.namedItem('description').value =
        series.description || '';
    seriesForm.elements.namedItem('sourceName').value =
        series.source_name || series.sourceName || '';
    seriesForm.elements.namedItem('sourceUrl').value =
        series.source_url || series.sourceUrl || '';

    seriesMessage.textContent =
        `Editando serie: ${series.title}`;

    seriesMessage.className = 'form-message';

    const submitButton = seriesForm.querySelector('[type="submit"]');
    submitButton.textContent = 'Guardar cambios';

    addSeriesCancelButton();

    seriesForm.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}


function cancelSeriesEdit() {
    editingSeriesId = null;
    seriesForm.reset();

    const submitButton = seriesForm.querySelector('[type="submit"]');
    submitButton.textContent = 'Crear serie ＋';

    const cancelButton = document.getElementById('cancelSeriesEdit');
    if (cancelButton) cancelButton.remove();
}


function addSeriesCancelButton() {
    if (document.getElementById('cancelSeriesEdit')) return;

    const button = document.createElement('button');
    button.id = 'cancelSeriesEdit';
    button.type = 'button';
    button.className = 'button button-secondary';
    button.textContent = 'Cancelar edición';

    button.addEventListener('click', cancelSeriesEdit);

    seriesForm.querySelector('[type="submit"]').after(button);
}


// Acciones de las tarjetas de series
if (adminSeriesList) {
    adminSeriesList.addEventListener('click', async event => {
        const button = event.target.closest('button[data-action]');
        if (!button) return;

        const seriesId = button.dataset.id;
        const action = button.dataset.action;

        if (action === 'edit-series') {
            editSeries(seriesId);
            return;
        }

        if (action === 'delete-series') {
            const series = allAdminSeries.find(
                item => String(item.id) === String(seriesId)
            );

            if (!confirm(
                `¿Eliminar la serie "${series?.title || ''}" y sus temporadas y episodios?`
            )) {
                return;
            }

            try {
                await seriesApi(
                    `/api/admin/series/${encodeURIComponent(seriesId)}`,
                    { method: 'DELETE' }
                );

                await loadAdminSeries();
                hideSeriesManagement();

                seriesManageMessage.textContent =
                    'Serie eliminada correctamente.';
                seriesManageMessage.className = 'form-message success';

            } catch (error) {
                seriesManageMessage.textContent = error.message;
                seriesManageMessage.className = 'form-message error';
            }
        }
    });
}





// ==================================================
// CARGAR AUTOMÁTICAMENTE AL INICIAR SESIÓN
// ==================================================

async function initSeriesAdmin() {
    try {
        const session = await seriesApi('/api/session');

        if (session.authenticated) {
            await loadAdminSeries();
        }
    } catch (error) {
        console.error('No se pudo iniciar la administración de series:', error);
    }
}

const dashboardElement = document.getElementById('dashboard');

if (dashboardElement) {
    const dashboardObserver = new MutationObserver(() => {
        if (!dashboardElement.hidden) {
            loadAdminSeries();
        }
    });

    dashboardObserver.observe(dashboardElement, {
        attributes: true,
        attributeFilter: ['hidden']
    });
}

initSeriesAdmin();