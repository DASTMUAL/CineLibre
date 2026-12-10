const SEARCH_GENRE_LABELS = {
    accion: 'Acción',
    animacion: 'Animación',
    aventura: 'Aventura',
    biografico: 'Biográfico',
    'ciencia-ficcion': 'Ciencia ficción',
    comedia: 'Comedia',
    crimen: 'Crimen Policial',
    deportes: 'Deportes',
    documental: 'Documental',
    drama: 'Drama',
    familiar: 'Familiar Infantil',
    fantasia: 'Fantasía',
    guerra: 'Guerra Bélico',
    historico: 'Histórico',
    misterio: 'Misterio',
    musical: 'Musical',
    romance: 'Romance',
    suspenso: 'Suspenso Thriller',
    terror: 'Terror',
    western: 'Western',
    otro: 'Otro'
};

function normalizeSearchText(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('es')
        .trim();
}

function searchMatchScore(movie, normalizedQuery, tokens) {
    if (!normalizedQuery) return 0;

    const title = normalizeSearchText(movie.title);
    if (title.startsWith(normalizedQuery)) return 4;
    if (title.includes(normalizedQuery)) return 3;
    if (tokens.every(token => title.includes(token))) return 2;

    const genre = normalizeSearchText(movie.genre);
    const genreLabel = normalizeSearchText(SEARCH_GENRE_LABELS[movie.genre] || '');
    if (genre.includes(normalizedQuery) || genreLabel.includes(normalizedQuery)) return 1;

    return 0;
}

function filterMovies(movies, query, genre, sort, favoritesOnly = false, favorites = []) {
    const normalizedQuery = normalizeSearchText(query);
    const tokens = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];

    const result = movies.filter(movie => {
        if (genre !== 'all' && movie.genre !== genre) return false;
        if (favoritesOnly && !favorites.includes(movie.id)) return false;
        if (!tokens.length) return true;

        const contentType = (movie.contentType || movie.content_type || 'movie') === 'series'
            ? 'serie series'
            : 'pelicula pelicula';
        const genreLabel = SEARCH_GENRE_LABELS[movie.genre] || '';

        const haystack = normalizeSearchText([
            movie.title,
            movie.genre,
            genreLabel,
            contentType,
            movie.director,
            movie.year,
            movie.description
        ].join(' '));

        return tokens.every(token => haystack.includes(token));
    });

    if (sort === 'oldest') {
        result.sort((a, b) => (Number(a.year) || 9999) - (Number(b.year) || 9999));
    } else if (sort === 'newest') {
        result.sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0));
    } else if (sort === 'az') {
        result.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'es'));
    } else if (normalizedQuery) {
        result.sort((a, b) =>
            searchMatchScore(b, normalizedQuery, tokens) - searchMatchScore(a, normalizedQuery, tokens)
        );
    }

    return result;
}
