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
// CREAR / EDITAR SERIE
// ==================================================

seriesForm.addEventListener('submit', async event => {
    event.preventDefault();

    const formData = new FormData(seriesForm);

    seriesMessage.textContent = editingSeriesId
        ? 'Actualizando serie...'
        : 'Creando serie...';

    seriesMessage.className = 'form-message';

    try {
        const sb = window.CineLibreSupabase.getClient();
        const posterFile = formData.get('poster');
        const yearRaw = String(formData.get('year') || '').trim();

        const payload = {
            title: String(formData.get('title') || '').trim(),
            year: yearRaw ? Number(yearRaw) : null,
            director: String(formData.get('director') || '').trim() || null,
            genre: String(formData.get('genre') || '').trim() || null,
            description: String(formData.get('description') || '').trim() || null,
            playback_type: 'external',
            playback_url: null,
            source_name: String(formData.get('sourceName') || '').trim() || null,
            source_url: String(formData.get('sourceUrl') || '').trim() || null,
            content_type: 'series',
            published: 1
        };

        let oldPosterToDelete = null;

        if (posterFile && posterFile.size > 0) {
            const uploaded = await window.CineLibreSupabase.uploadPosterFile(posterFile);
            payload.poster_path = uploaded.publicUrl;

            if (editingSeriesId) {
                const { data: existing } = await sb
                    .from('movies')
                    .select('poster_path')
                    .eq('id', editingSeriesId)
                    .maybeSingle();
                oldPosterToDelete = existing?.poster_path || null;
            }
        }

        let savedId = editingSeriesId;
        const isCreate = !editingSeriesId;

        if (isCreate) {
            const { data, error } = await sb
                .from('movies')
                .insert({
                    id: window.crypto.randomUUID(),
                    rights_status: '',
                    created_at: new Date().toISOString(),
                    ...payload
                })
                .select('id')
                .single();
            if (error) throw new Error(error.message || 'No se pudo crear la serie.');
            savedId = data?.id;
        } else {
            const { error } = await sb
                .from('movies')
                .update(payload)
                .eq('id', editingSeriesId);
            if (error) throw new Error(error.message || 'No se pudo actualizar la serie.');

            if (oldPosterToDelete) {
                await window.CineLibreSupabase.deletePosterByUrl(oldPosterToDelete);
            }
        }

        cancelSeriesEdit();

        seriesMessage.textContent = isCreate
            ? 'Serie creada correctamente.'
            : 'Serie actualizada correctamente.';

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
        const sb = window.CineLibreSupabase.getClient();
        const { data, error } = await sb
            .from('movies')
            .select('*')
            .eq('content_type', 'series')
            .order('created_at', { ascending: false });

        if (error) {
            throw new Error(error.message || 'No se pudieron cargar las series.');
        }

        cachedAdminSeries = data || [];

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
                const sb = window.CineLibreSupabase.getClient();
                const { data: existing } = await sb
                    .from('movies')
                    .select('poster_path')
                    .eq('id', seriesId)
                    .maybeSingle();

                const { error } = await sb
                    .from('movies')
                    .delete()
                    .eq('id', seriesId);

                if (error) throw new Error(error.message || 'No se pudo eliminar la serie.');

                if (existing?.poster_path) {
                    await window.CineLibreSupabase.deletePosterByUrl(existing.poster_path);
                }

                seriesManageMessage.textContent = 'Serie eliminada correctamente.';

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
        const sb = window.CineLibreSupabase.getClient();
        const { data, error } = await sb
            .from('seasons')
            .select('id, series_id, season_number, title, created_at')
            .eq('series_id', seriesId)
            .order('season_number', { ascending: true });

        if (error) {
            throw new Error(error.message || 'No se pudieron cargar las temporadas.');
        }

        const seasons = (data || []).map(window.CineLibreSupabase.mapSeasonRow);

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
        const sb = window.CineLibreSupabase.getClient();
        const { error } = await sb
            .from('seasons')
            .insert({
                series_id: seriesId,
                season_number: seasonNumber,
                title: title || null
            });

        if (error) {
            if (error.code === '23505') {
                throw new Error('Esa temporada ya existe para esta serie.');
            }
            throw new Error(error.message || 'No se pudo crear la temporada.');
        }

        seasonForm.reset();

        seriesManageMessage.textContent = 'Temporada creada correctamente.';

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
        const sb = window.CineLibreSupabase.getClient();
        const episodePayload = {
            episode_number: episodeData.episodeNumber,
            title: episodeData.title,
            description: episodeData.description || null,
            playback_type: episodeData.playbackType || 'external',
            playback_url: episodeData.playbackUrl,
            source_name: episodeData.sourceName || null,
            source_url: episodeData.sourceUrl || null
        };

        if (editingEpisodeId) {
            const { error } = await sb
                .from('episodes')
                .update(episodePayload)
                .eq('id', editingEpisodeId);
            if (error) {
                if (error.code === '23505') {
                    throw new Error('Ese número de episodio ya existe en la temporada.');
                }
                throw new Error(error.message || 'No se pudo actualizar el episodio.');
            }
        } else {
            const { error } = await sb
                .from('episodes')
                .insert({
                    id: window.crypto.randomUUID(),
                    season_id: Number(seasonId),
                    ...episodePayload
                });
            if (error) {
                if (error.code === '23505') {
                    throw new Error('Ese número de episodio ya existe en la temporada.');
                }
                throw new Error(error.message || 'No se pudo crear el episodio.');
            }
        }

        cancelEpisodeEdit();
        episodeForm.reset();

        episodeMessage.textContent = 'Episodio guardado correctamente.';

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


async function fetchAdminEpisodes(seasonId) {
    const sb = window.CineLibreSupabase.getClient();
    const { data, error } = await sb
        .from('episodes')
        .select('id, season_id, episode_number, title, description, playback_type, playback_url, source_name, source_url, created_at')
        .eq('season_id', Number(seasonId))
        .order('episode_number', { ascending: true });

    if (error) {
        throw new Error(error.message || 'No se pudieron cargar los episodios.');
    }

    return (data || []).map(window.CineLibreSupabase.mapEpisodeRow);
}

async function loadAdminEpisodes(seasonId) {
    adminEpisodes.innerHTML = `
        <p class="empty-admin">Cargando episodios...</p>
    `;

    try {
        const episodes = await fetchAdminEpisodes(seasonId);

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
            const episodes = await fetchAdminEpisodes(seasonId);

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
            const sb = window.CineLibreSupabase.getClient();
            const { error } = await sb
                .from('episodes')
                .delete()
                .eq('id', episodeId);

            if (error) throw new Error(error.message || 'No se pudo eliminar el episodio.');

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

    window.CineLibreAdminUI?.setPosterPreview(
        'seriesPosterPreview',
        series.poster_path || series.posterPath || ''
    );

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
    window.CineLibreAdminUI?.setPosterPreview('seriesPosterPreview', '');

    const submitButton = seriesForm.querySelector('[type="submit"]');
    submitButton.textContent = 'Crear serie';

    const cancelButton = document.getElementById('cancelSeriesEdit');
    if (cancelButton) cancelButton.remove();
}

window.CineLibreAdminUI?.bindPosterPreview(seriesForm, 'seriesPosterPreview');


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
                const sb = window.CineLibreSupabase.getClient();
                const { error } = await sb
                    .from('movies')
                    .delete()
                    .eq('id', seriesId);

                if (error) throw new Error(error.message || 'No se pudo eliminar la serie.');

                if (series?.poster_path) {
                    await window.CineLibreSupabase.deletePosterByUrl(series.poster_path);
                }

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
        const authenticated = await window.CineLibreSupabase.isAdminSession();

        if (authenticated) {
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