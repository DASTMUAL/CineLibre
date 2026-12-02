(function () {
    const cfg = window.CINELIBRE_SUPABASE_CONFIG || {};
    const url = typeof cfg.url === 'string' ? cfg.url.trim() : '';
    const key = typeof cfg.publishableKey === 'string' ? cfg.publishableKey.trim() : '';

    const client = (url && key && window.supabase && typeof window.supabase.createClient === 'function')
        ? window.supabase.createClient(url, key)
        : null;

    const ALLOWED_POSTER_TYPES = new Set([
        'image/jpeg',
        'image/png',
        'image/webp'
    ]);
    const MAX_POSTER_BYTES = 10 * 1024 * 1024;
    const POSTERS_BUCKET = 'posters';

    function isConfigured() {
        return Boolean(client);
    }

    function getClient() {
        if (!client) {
            throw new Error('Supabase no está configurado. Completa assets/js/supabase-config.js.');
        }
        return client;
    }

    function mapMovieRow(row) {
        if (!row) return null;
        const poster = row.poster_path || row.poster || '';
        return {
            id: row.id,
            title: row.title,
            year: row.year,
            director: row.director,
            genre: row.genre,
            description: row.description,
            poster,
            posterPath: poster,
            poster_path: poster,
            playbackType: row.playback_type,
            playbackUrl: row.playback_url,
            sourceName: row.source_name,
            sourceUrl: row.source_url,
            contentType: row.content_type || 'movie',
            rightsStatus: row.rights_status,
            rightsEvidence: row.rights_evidence,
            rightsCheckedAt: row.rights_checked_at,
            published: row.published,
            createdAt: row.created_at
        };
    }

    function mapSeasonRow(row) {
        if (!row) return null;
        return {
            id: row.id,
            seriesId: row.series_id,
            seasonNumber: row.season_number,
            title: row.title || '',
            createdAt: row.created_at
        };
    }

    function mapEpisodeRow(row) {
        if (!row) return null;
        return {
            id: row.id,
            seasonId: row.season_id,
            episodeNumber: row.episode_number,
            title: row.title,
            description: row.description || '',
            playbackType: row.playback_type,
            playbackUrl: row.playback_url,
            sourceName: row.source_name || '',
            sourceUrl: row.source_url || '',
            createdAt: row.created_at
        };
    }

    function randomHex(byteCount) {
        const bytes = new Uint8Array(byteCount);
        window.crypto.getRandomValues(bytes);
        return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }

    function extensionForMime(mime) {
        if (mime === 'image/png') return '.png';
        if (mime === 'image/webp') return '.webp';
        return '.jpg';
    }

    async function uploadPosterFile(file) {
        if (!file) return null;
        if (!ALLOWED_POSTER_TYPES.has(file.type)) {
            throw new Error('Formato de póster inválido. Usa JPG, PNG o WebP.');
        }
        if (file.size > MAX_POSTER_BYTES) {
            throw new Error('El póster supera el límite de 10 MB.');
        }

        const sb = getClient();
        const fileName = `${Date.now()}-${randomHex(8)}${extensionForMime(file.type)}`;
        const { error: uploadError } = await sb.storage
            .from(POSTERS_BUCKET)
            .upload(fileName, file, {
                cacheControl: '3600',
                contentType: file.type,
                upsert: false
            });

        if (uploadError) {
            throw new Error(uploadError.message || 'No se pudo subir el póster.');
        }

        const { data } = sb.storage.from(POSTERS_BUCKET).getPublicUrl(fileName);
        return {
            storagePath: fileName,
            publicUrl: data.publicUrl
        };
    }

    function extractPosterStoragePath(posterUrl) {
        if (!posterUrl || typeof posterUrl !== 'string') return null;
        const marker = `/storage/v1/object/public/${POSTERS_BUCKET}/`;
        const idx = posterUrl.indexOf(marker);
        if (idx === -1) return null;
        return decodeURIComponent(posterUrl.slice(idx + marker.length).split('?')[0]);
    }

    async function deletePosterByUrl(posterUrl) {
        const objectPath = extractPosterStoragePath(posterUrl);
        if (!objectPath || !client) return;
        await client.storage.from(POSTERS_BUCKET).remove([objectPath]);
    }

    async function isAdminSession() {
        if (!client) return false;
        const { data, error } = await client.auth.getSession();
        if (error || !data?.session?.user) return false;
        return data.session.user.app_metadata?.role === 'admin';
    }

    window.CineLibreSupabase = {
        isConfigured,
        getClient,
        isAdminSession,
        mapMovieRow,
        mapSeasonRow,
        mapEpisodeRow,
        uploadPosterFile,
        deletePosterByUrl
    };
})();
