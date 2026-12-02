// ==================================================
// CONTEXTO DEL CONTENIDO PARA REPORTES
// ==================================================

let currentSeriesIdForReport = null;
let currentSeasonIdForReport = null;
let currentReportContent = null;


// ==================================================
// BOTÓN DE REPORTE
// ==================================================

function reportButtonHTML() {
    return `
        <div class="report-container">
            <button
                type="button"
                class="report-button"
                data-report-content>
                ⚠️ Reportar problema
            </button>
        </div>
    `;
}





// ==================================================
// NORMALIZAR URL DE REPRODUCCIÓN
// ==================================================

function normalizePlaybackUrl(url) {
    const value = String(url || '').trim();

    if (!value) {
        throw new Error('No se ha registrado una URL de reproducción.');
    }

    const parsed = new URL(value, window.location.origin);

    if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error('URL no permitida. Usa un enlace HTTP o HTTPS');
    }

    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();

    // ==================================================
    // YOUTUBE
    // ==================================================

    if (host === 'youtube.com' || host === 'm.youtube.com') {
        const videoId = parsed.searchParams.get('v');

        const pathMatch = parsed.pathname.match(
            /^\/(?:embed|shorts|live)\/([^/]+)/
        );

        const id = videoId || (pathMatch ? pathMatch[1] : null);

        if (id) {
            return {
                type: 'iframe',
                url: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`
            };
        }
    }

    // YouTube corto: youtu.be/ID

    if (host === 'youtu.be') {
        const id = parsed.pathname.split('/').filter(Boolean)[0];

        if (id) {
            return {
                type: 'iframe',
                url: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`
            };
        }
    }

    // ==================================================
    // OK.RU
    // ==================================================

    if (host === 'ok.ru') {
        const match = parsed.pathname.match(
            /^\/video(?:embed)?\/(\d+)/
        );

        if (match) {
            return {
                type: 'iframe',
                url: `https://ok.ru/videoembed/${match[1]}`
            };
        }
    }

    // ==================================================
    // VIMEO
    // ==================================================

    if (host === 'vimeo.com') {
        const match = parsed.pathname.match(
            /^\/(?:video\/)?(\d+)/
        );

        if (match) {
            return {
                type: 'iframe',
                url: `https://player.vimeo.com/video/${match[1]}`
            };
        }
    }

    // ==================================================
    // VIDEO DIRECTO
    // ==================================================

    const isVideoFile = /\.(mp4|webm|ogg)$/i.test(parsed.pathname);

    if (isVideoFile) {
        return {
            type: 'direct',
            url: parsed.href
        };
    }

    // ==================================================
    // OTROS REPRODUCTORES EXTERNOS
    // ==================================================

    return {
        type: 'iframe',
        url: parsed.href
    };
}


// ==================================================
// CREAR REPRODUCTOR
// ==================================================

function createPlayer(playbackUrl, title = 'contenido') {
    if (!String(playbackUrl || '').trim()) {
        return `
            <div class="disabled-player">
                <strong>Reproducción no disponible</strong>
                Este contenido todavía no tiene una URL registrada.
            </div>
        `;
    }

    try {
        const playback = normalizePlaybackUrl(playbackUrl);

        // Video directo MP4, WEBM u OGG

        if (playback.type === 'direct') {
            return `
                <div class="external-player">
                    <video
                        class="movie-video"
                        controls
                        playsinline
                        preload="metadata"
                        src="${escapeHTML(playback.url)}">
                        Tu navegador no puede reproducir este video.
                    </video>
                </div>
            `;
        }

        // Reproductor externo mediante iframe

        return `
            <div class="external-player">
                <iframe
                    class="movie-video"
                    src="${escapeHTML(playback.url)}"
                    title="Reproductor de ${escapeHTML(title)}"
                    allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                    allowfullscreen
                    referrerpolicy="strict-origin-when-cross-origin">
                </iframe>
            </div>
        `;

    } catch (error) {
        return `
            <div class="disabled-player">
                <strong>Error en el reproductor</strong>
                ${escapeHTML(error.message)}
            </div>
        `;
    }
}


// ==================================================
// DETALLES DE PELÍCULA O SERIE
// ==================================================

async function openMovieDetails(movie) {
    const dialog = document.getElementById('movieDialog');
    const content = document.getElementById('dialogContent');

    if (!dialog || !content || !movie) {
        console.error('No se encontró el diálogo o la película.');
        return;
    }

    const contentType =
        movie.contentType ||
        movie.content_type ||
        'movie';

    const isSeries = contentType === 'series';
    // Identificar automáticamente el contenido actual

    currentSeriesIdForReport = isSeries
        ? movie.id
        : null;

    currentSeasonIdForReport = null;

    currentReportContent = isSeries
        ? null
        : {
            contentType: 'movie',
            contentId: movie.id,
            title: movie.title
        };

    const playbackUrl =
        movie.playbackUrl ||
        movie.playback_url ||
        '';

    const posterUrl =
        movie.poster ||
        movie.posterPath ||
        movie.poster_path ||
        '';

    const poster = posterUrl
        ? `
            <img
                class="dialog-poster"
                src="${escapeHTML(posterUrl)}"
                alt="Póster de ${escapeHTML(movie.title || '')}">
        `
        : '';

    const sourceUrl =
        movie.sourceUrl ||
        movie.source_url ||
        '';

    const sourceName =
        movie.sourceName ||
        movie.source_name ||
        'Fuente';

    content.innerHTML = `
        ${poster}

        <p class="dialog-kicker">
            ${isSeries ? 'SERIE' : 'PELÍCULA'}
            · ${movie.year || 'Año desconocido'}
            · ${escapeHTML(movie.genre || '').toUpperCase()}
        </p>

        <h2 class="dialog-title">
            ${escapeHTML(movie.title || 'Sin título')}
        </h2>

        <p class="dialog-description">
            ${escapeHTML(movie.description || '')}
        </p>

        <p class="dialog-description">
            <strong>Dirección:</strong>
            ${escapeHTML(movie.director || 'No especificado')}
        </p>

        ${
            sourceUrl
                ? `
                    <a
                        class="dialog-source"
                        href="${escapeHTML(sourceUrl)}"
                        target="_blank"
                        rel="noopener noreferrer">
                        Consultar fuente
                        ${escapeHTML(sourceName)} ↗
                    </a>
                `
                : ''
        }

        <div id="seriesContent"></div>

        <div id="moviePlayer">
            ${
                isSeries
                    ? ''
                    : createPlayer(playbackUrl, movie.title) +
                    reportButtonHTML()
            }
        </div>
    `;

    if (!dialog.open) {
        dialog.showModal();
    }

    // Si es una serie, cargar sus temporadas

    if (isSeries) {
        await loadSeasons(movie.id);
    }
}


async function fetchSeasonEpisodes(seasonId) {
    const sb = window.CineLibreSupabase.getClient();
    const { data, error } = await sb
        .from('episodes')
        .select('id, season_id, episode_number, title, description, playback_type, playback_url, source_name, source_url, created_at')
        .eq('season_id', Number(seasonId))
        .order('episode_number', { ascending: true });

    if (error) {
        throw new Error(error.message || "No se pudieron cargar los episodios.");
    }

    return (data || []).map(window.CineLibreSupabase.mapEpisodeRow);
}

async function loadSeasons(seriesId) {
    const container = document.getElementById("seriesContent");
    const playerContainer = document.getElementById("moviePlayer");

    container.innerHTML = `
        <h3>Temporadas</h3>
        <p>Cargando temporadas...</p>
    `;

    if (playerContainer) {
        playerContainer.innerHTML = "";
    }

    try {
        const sb = window.CineLibreSupabase.getClient();
        const { data, error } = await sb
            .from('seasons')
            .select('id, series_id, season_number, title, created_at')
            .eq('series_id', seriesId)
            .order('season_number', { ascending: true });

        if (error) {
            throw new Error(error.message || "No se pudieron cargar las temporadas.");
        }

        const seasons = (data || []).map(window.CineLibreSupabase.mapSeasonRow);

        if (!Array.isArray(seasons) || seasons.length === 0) {
            container.innerHTML = `
                <h3>Temporadas</h3>
                <p>Esta serie todavía no tiene temporadas registradas.</p>
            `;
            return;
        }

        seasons.sort((a, b) =>
            Number(a.seasonNumber ?? a.season_number) -
            Number(b.seasonNumber ?? b.season_number)
        );

        container.innerHTML = `
            <h3>Temporadas</h3>

            <div class="series-selects">
                <label>
                    Temporada
                    <select id="seasonDropdown">
                        ${seasons.map(season => {
                            const number =
                                season.seasonNumber ??
                                season.season_number;

                            const title =
                                season.title ||
                                `Temporada ${number}`;

                            return `
                                <option value="${escapeHTML(season.id)}">
                                    ${escapeHTML(title)}
                                </option>
                            `;
                        }).join("")}
                    </select>
                </label>

                <label>
                    Episodio
                    <select id="episodeDropdown" disabled>
                        <option value="">Selecciona un episodio</option>
                    </select>
                </label>
            </div>
        `;

        const seasonDropdown =
            document.getElementById("seasonDropdown");

        const episodeDropdown =
            document.getElementById("episodeDropdown");

        // Cargar episodios de la primera temporada
        await loadEpisodes(seasonDropdown.value);

        // Cambiar temporada
        seasonDropdown.addEventListener("change", () => {
            loadEpisodes(seasonDropdown.value);
        });

        // Cambiar episodio
        episodeDropdown.addEventListener("change", async () => {
            const seasonId = seasonDropdown.value;
            const episodeId = episodeDropdown.value;

            if (!seasonId || !episodeId) return;

            try {
                const episodes = await fetchSeasonEpisodes(seasonId);

                const episode = episodes.find(
                    item => String(item.id) === String(episodeId)
                );

                if (episode) {
                    playEpisode(episode);
                }

            } catch (error) {
                playerContainer.innerHTML = `
                    <p class="disabled-player">
                        ${escapeHTML(error.message)}
                    </p>
                `;
            }
        });

    } catch (error) {
        container.innerHTML = `
            <p class="disabled-player">
                ${escapeHTML(error.message)}
            </p>
        `;
    }
}


// ================================================
// CARGAR EPISODIOS DE UNA TEMPORADA 26366666666666666666666666666666
// ================================================

async function loadEpisodes(seasonId) {
    
    const episodeDropdown =
        document.getElementById("episodeDropdown");

    const playerContainer =
        document.getElementById("moviePlayer");

    currentSeasonIdForReport = seasonId;
    if (!episodeDropdown || !playerContainer) return;

    episodeDropdown.disabled = true;

    episodeDropdown.innerHTML = `
        <option value="">Cargando episodios...</option>
    `;

    playerContainer.innerHTML = "";

    try {
        const episodes = await fetchSeasonEpisodes(seasonId);

        if (!Array.isArray(episodes) || episodes.length === 0) {
            episodeDropdown.innerHTML = `
                <option value="">Sin episodios registrados</option>
            `;

            playerContainer.innerHTML = `
                <p class="disabled-player">
                    Esta temporada todavía no tiene episodios.
                </p>
            `;

            return;
        }

        episodes.sort((a, b) =>
            Number(a.episodeNumber ?? a.episode_number) -
            Number(b.episodeNumber ?? b.episode_number)
        );

        episodeDropdown.innerHTML = episodes.map(episode => {
            const number =
                episode.episodeNumber ??
                episode.episode_number;

            return `
                <option value="${escapeHTML(episode.id)}">
                    Episodio ${escapeHTML(number)} - ${escapeHTML(episode.title)}
                </option>
            `;
        }).join("");

        episodeDropdown.disabled = false;

        // Reproducir el primer episodio seleccionado
        playEpisode(episodes[0]);

    } catch (error) {
        episodeDropdown.innerHTML = `
            <option value="">Error al cargar episodios</option>
        `;

        playerContainer.innerHTML = `
            <p class="disabled-player">
                ${escapeHTML(error.message)}
            </p>
        `;
    }
}


// ================================================
// REPRODUCIR EPISODIO SELECCIONADO
// ================================================

function playEpisode(episode) {
    const playerContainer =
        document.getElementById("moviePlayer");

    if (!playerContainer || !episode) return;

    // GUARDAR EL EPISODIO ACTUAL PARA EL REPORTE
    currentReportContent = {
        contentType: 'episode',
        contentId: episode.id,
        seriesId: currentSeriesIdForReport,
        seasonId: currentSeasonIdForReport,
        title: episode.title
    };

    const playbackUrl =
        episode.playbackUrl ||
        episode.playback_url ||
        "";

    const episodeNumber =
        episode.episodeNumber ??
        episode.episode_number ??
        "";

    playerContainer.innerHTML = `
        <h3>
            Episodio ${escapeHTML(episodeNumber)}:
            ${escapeHTML(episode.title)}
        </h3>

        <p class="dialog-description">
            ${escapeHTML(episode.description || "")}
        </p>

        ${createPlayer(playbackUrl, episode.title)}

        ${reportButtonHTML()}
    `;
}


// ==================================================
// ESCAPAR HTML
// ==================================================

function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[char]));
}


// ==================================================
// DETENER REPRODUCCIÓN AL CERRAR EL DIÁLOGO
// ==================================================

const movieDialog = document.getElementById('movieDialog');

if (movieDialog) {
    movieDialog.addEventListener('close', () => {
        const video = movieDialog.querySelector('video');

        if (video) {
            video.pause();
            video.removeAttribute('src');
            video.load();
        }

        const iframe = movieDialog.querySelector('iframe');

        if (iframe) {
            iframe.src = 'about:blank';
            iframe.remove();
        }

        // Limpiar el contenido para que no quede un episodio anterior

        const content = document.getElementById('dialogContent');

        if (content) {
            content.innerHTML = '';
        }
    });
}

// ==================================================
// ENVIAR REPORTE DE PELÍCULA O EPISODIO
// ==================================================

if (movieDialog) {
    movieDialog.addEventListener('click', async (event) => {
        const button = event.target.closest(
            '[data-report-content]'
        );

        if (!button) return;

        if (!currentReportContent) {
            alert('No se pudo identificar el contenido.');
            return;
        }

        const problemTypes = {
            1: 'video_not_loading',
            2: 'buffering',
            3: 'no_audio',
            4: 'wrong_content',
            5: 'link_unavailable',
            6: 'other'
        };

        const choice = prompt(
            `Reportar problema de:\n\n` +
            `${currentReportContent.title}\n\n` +
            `Escribe el número del problema:\n\n` +
            `1. El video no carga\n` +
            `2. Se queda cargando\n` +
            `3. No tiene sonido\n` +
            `4. El contenido no corresponde\n` +
            `5. El enlace dejó de funcionar\n` +
            `6. Otro problema`
        );

        if (choice === null) return;

        const problemType = problemTypes[
            String(choice).trim()
        ];

        if (!problemType) {
            alert('Selecciona un número válido del 1 al 6.');
            return;
        }

        const description = prompt(
            'Si quieres, agrega más detalles sobre el problema:'
        );

        if (description === null) return;

        button.disabled = true;
        button.textContent = 'Enviando reporte...';

        try {
            const sb = window.CineLibreSupabase.getClient();
            const { error } = await sb
                .from('reports')
                .insert({
                    content_type: currentReportContent.contentType,
                    content_id: currentReportContent.contentId,
                    series_id: currentReportContent.seriesId || null,
                    season_id: currentReportContent.seasonId ? Number(currentReportContent.seasonId) : null,
                    problem_type: problemType,
                    description: description.trim()
                });

            if (error) {
                throw new Error(error.message || 'No se pudo enviar el reporte.');
            }

            alert('Reporte enviado. Gracias por avisarnos.');

            button.textContent = '✓ Reporte enviado';

        } catch (error) {
            alert(error.message);

            button.disabled = false;
            button.textContent = '⚠️ Reportar problema';
        }
    });
}