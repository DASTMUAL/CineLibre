require('dotenv').config();

const express = require('express');
const session = require('express-session');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const UPLOAD_DIR = path.join(ROOT, 'uploads');

fs.mkdirSync(path.join(UPLOAD_DIR, 'posters'), { recursive: true });
fs.mkdirSync(path.join(UPLOAD_DIR, 'movies'), { recursive: true });

if (!process.env.SESSION_SECRET) {
    console.error('Configura SESSION_SECRET en .env antes de iniciar CineLibre.');
    process.exit(1);
}

// ==================================================
// CONEXIÓN SUPABASE (POSTGRESQL)
// ==================================================

if (!process.env.PGHOST || !process.env.PGUSER || !process.env.PGPASSWORD) {
    console.error('Configura PGHOST, PGUSER y PGPASSWORD en .env.');
    process.exit(1);
}

const pgPool = new Pool({
    host: process.env.PGHOST,
    port: Number(process.env.PGPORT || 5432),
    database: process.env.PGDATABASE || 'postgres',
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    ssl: { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 15000
});

// Adaptador para conservar la estructura de respuestas
// que ya utiliza el servidor original de CineLibre.
function toPostgresParams(sql) {
    let index = 0;
    return sql.replace(/\?/g, () => `$${++index}`);
}

function normalizePgError(error) {
    if (error && error.code === '23505') {
        error.code = 'ER_DUP_ENTRY';
    }

    return error;
}

function createDbAdapter(client) {
    return {
        async execute(sql, params = []) {
            try {
                let query = sql;

                // Devolver el ID generado al crear una temporada.
                if (
                    /^\s*INSERT\s+INTO\s+seasons\b/i.test(query) &&
                    !/\bRETURNING\b/i.test(query)
                ) {
                    query = query.replace(/;?\s*$/, ' RETURNING id');
                }

                const result = await client.query(
                    toPostgresParams(query),
                    params
                );

                const command = result.command;

                if (
                    command === 'SELECT' ||
                    command === 'SHOW' ||
                    command === 'WITH'
                ) {
                    return [result.rows];
                }

                return [{
                    affectedRows: result.rowCount || 0,
                    insertId: result.rows?.[0]?.id ?? null,
                    rows: result.rows
                }];

            } catch (error) {
                throw normalizePgError(error);
            }
        },

        async query(sql, params = []) {
            try {
                return await client.query(
                    toPostgresParams(sql),
                    params
                );
            } catch (error) {
                throw normalizePgError(error);
            }
        }
    };
}

const pool = {
    ...createDbAdapter(pgPool),

    async getConnection() {
        const client = await pgPool.connect();
        const adapter = createDbAdapter(client);

        return {
            ...adapter,
            beginTransaction: () => client.query('BEGIN'),
            commit: () => client.query('COMMIT'),
            rollback: () => client.query('ROLLBACK'),
            release: () => client.release()
        };
    },

    end: () => pgPool.end()
};

// ==================================================
// ALMACÉN DE SESIONES POSTGRESQL
// ==================================================

class PostgreSQLSessionStore extends session.Store {
    constructor(connectionPool) {
        super();
        this.pool = connectionPool;
    }

    get(sid, callback) {
        this.pool.execute(
            'SELECT sess, expires_at FROM sessions WHERE sid = ? LIMIT 1',
            [sid]
        ).then(async ([rows]) => {
            if (!rows.length) {
                return callback(null, null);
            }

            const row = rows[0];

            if (Number(row.expires_at) <= Date.now()) {
                await this.pool.execute(
                    'DELETE FROM sessions WHERE sid = ?',
                    [sid]
                );

                return callback(null, null);
            }

            const data = typeof row.sess === 'string'
                ? JSON.parse(row.sess)
                : row.sess;

            callback(null, data);

        }).catch(callback);
    }

    set(sid, sess, callback = () => {}) {
        const expires = sess.cookie?.expires
            ? new Date(sess.cookie.expires).getTime()
            : Date.now() + 8 * 60 * 60 * 1000;

        this.pool.execute(
            `INSERT INTO sessions (sid, sess, expires_at)
             VALUES (?, ?, ?)
             ON CONFLICT (sid) DO UPDATE SET
                sess = EXCLUDED.sess,
                expires_at = EXCLUDED.expires_at`,
            [sid, JSON.stringify(sess), expires]
        ).then(() => callback(null)).catch(callback);
    }

    destroy(sid, callback = () => {}) {
        this.pool.execute(
            'DELETE FROM sessions WHERE sid = ?',
            [sid]
        ).then(() => callback(null)).catch(callback);
    }

    touch(sid, sess, callback = () => {}) {
        const expires = sess.cookie?.expires
            ? new Date(sess.cookie.expires).getTime()
            : Date.now() + 8 * 60 * 60 * 1000;

        this.pool.execute(
            'UPDATE sessions SET expires_at = ? WHERE sid = ?',
            [expires, sid]
        ).then(() => callback(null)).catch(callback);
    }
}

// ==================================================
// MIDDLEWARE
// ==================================================

app.use(helmet({
    contentSecurityPolicy: false
}));

app.use(express.json({
    limit: '1mb'
}));

app.use(session({
    store: new PostgreSQLSessionStore(pool),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'strict',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 8 * 60 * 60 * 1000
    }
}));

app.use('/assets', express.static(path.join(ROOT, 'assets')));

app.get('/', (req, res) => {
    res.sendFile(path.join(ROOT, 'index.html'));
});

app.use('/uploads', express.static(UPLOAD_DIR, {
    fallthrough: false
}));

// ==================================================
// AUTENTICACIÓN ADMINISTRADOR
// ==================================================

const requireAdmin = (req, res, next) => {
    if (req.session.adminId === 1) {
        return next();
    }

    return res.status(401).json({
        error: 'Debes iniciar sesión como administrador.'
    });
};

// ==================================================
// ADMINISTRAR REPORTES
// ==================================================

app.get('/api/admin/reports', requireAdmin, async (req, res, next) => {
    try {
        const [rows] = await pool.execute(
            `SELECT
                r.id,
                r.content_type,
                r.content_id,
                r.series_id,
                r.season_id,
                r.problem_type,
                r.description,
                r.status,
                r.created_at,
                COALESCE(m.title, e.title) AS content_title,
                series.title AS series_title,
                seasons.season_number
             FROM reports r
             LEFT JOIN movies m
                ON r.content_type = 'movie'
               AND m.id = r.content_id
             LEFT JOIN episodes e
                ON r.content_type = 'episode'
               AND e.id = r.content_id
             LEFT JOIN movies series
                ON series.id = r.series_id
             LEFT JOIN seasons
                ON seasons.id::text = r.season_id
             ORDER BY
                CASE r.status
                    WHEN 'pending' THEN 1
                    WHEN 'reviewing' THEN 2
                    WHEN 'resolved' THEN 3
                    ELSE 4
                END,
                r.created_at DESC`
        );

        res.json(rows);

    } catch (error) {
        next(error);
    }
});

app.patch('/api/admin/reports/:id/status', requireAdmin, async (req, res, next) => {
    try {
        const allowedStatuses = [
            'pending',
            'reviewing',
            'resolved'
        ];

        const status = req.body?.status;

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                error: 'El estado del reporte no es válido.'
            });
        }

        const [result] = await pool.execute(
            'UPDATE reports SET status = ? WHERE id = ?',
            [status, req.params.id]
        );

        if (!result.affectedRows) {
            return res.status(404).json({
                error: 'El reporte no existe.'
            });
        }

        res.json({
            ok: true,
            message: 'Estado del reporte actualizado.'
        });

    } catch (error) {
        next(error);
    }
});

// ==================================================
// CARGA DE ARCHIVOS
// ==================================================

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(
            null,
            file.fieldname === 'poster'
                ? path.join(UPLOAD_DIR, 'posters')
                : path.join(UPLOAD_DIR, 'movies')
        );
    },

    filename: (req, file, cb) => {
        cb(
            null,
            `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${path.extname(file.originalname).toLowerCase()}`
        );
    }
});

const upload = multer({
    storage,
    limits: {
        fileSize: 10 * 1024 * 1024,
        files: 1
    },
    fileFilter: (req, file, cb) => {
        const allowed =
            file.fieldname === 'poster' &&
            ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype);

        cb(
            allowed
                ? null
                : new Error('Solo se permiten pósteres JPG, PNG o WEBP de hasta 10 MB.'),
            allowed
        );
    }
});

// ==================================================
// VALIDAR URL DE REPRODUCCIÓN
// ==================================================

function validatePlaybackUrl(value) {
    const url = new URL(String(value || ''));

    if (!['http:', 'https:'].includes(url.protocol)) {
        throw new Error(
            'Introduce una URL válida del reproductor externo o del vídeo autorizado.'
        );
    }

    return url;
}

// ==================================================
// DATOS DE PELÍCULA
// ==================================================

function getMovieValues(body, poster) {
    const contentType = body.contentType === 'series'
        ? 'series'
        : 'movie';

    const playbackType = body.playbackType === 'direct'
        ? 'direct'
        : 'external';

    const playbackUrl = contentType === 'movie'
        ? validatePlaybackUrl(body.playbackUrl).href
        : null;

    return {
        contentType,
        title: String(body.title || '').trim(),
        year: body.year ? Number(body.year) : null,
        director: body.director || '',
        genre: body.genre,
        description: body.description || '',
        poster,
        playbackType,
        playbackUrl,
        sourceName: body.sourceName || '',
        sourceUrl: body.sourceUrl || ''
    };
}

// ==================================================
// SESIÓN
// ==================================================

app.get('/api/session', (req, res) => {
    res.json({
        authenticated: req.session.adminId === 1
    });
});

// ==================================================
// LOGIN
// ==================================================

app.post('/api/login', async (req, res, next) => {
    try {
        const { username, password } = req.body || {};

        const [rows] = await pool.execute(
            'SELECT id, username, password_hash FROM admins WHERE id = 1 LIMIT 1'
        );

        const admin = rows[0];

        if (
            !admin ||
            username !== admin.username ||
            !bcrypt.compareSync(
                String(password || ''),
                admin.password_hash
            )
        ) {
            return res.status(401).json({
                error: 'Usuario o contraseña incorrectos.'
            });
        }

        req.session.regenerate(err => {
            if (err) {
                console.error('Error al regenerar sesión:', err);

                return res.status(500).json({
                    error: 'No se pudo iniciar sesión.'
                });
            }

            req.session.adminId = 1;

            req.session.save(saveError => {
                if (saveError) {
                    console.error('Error al guardar sesión:', saveError);

                    return res.status(500).json({
                        error: 'No se pudo guardar la sesión.'
                    });
                }

                res.json({
                    ok: true
                });
            });
        });

    } catch (error) {
        next(error);
    }
});

// ==================================================
// LOGOUT
// ==================================================

app.post('/api/logout', requireAdmin, (req, res) => {
    req.session.destroy(err => {
        if (err) {
            return res.status(500).json({
                error: 'No se pudo cerrar la sesión.'
            });
        }

        res.clearCookie('connect.sid');

        res.json({
            ok: true
        });
    });
});

// ==================================================
// CATÁLOGO PÚBLICO
// ==================================================

app.get('/api/movies', async (req, res, next) => {
    try {
        const [rows] = await pool.execute(
            `SELECT
                id,
                title,
                year,
                director,
                genre,
                description,
                poster_path AS poster,
                playback_type AS playbackType,
                playback_url AS playbackUrl,
                source_name AS sourceName,
                source_url AS sourceUrl,
                content_type AS contentType
             FROM movies
             ORDER BY created_at DESC`
        );

        res.json(rows);

    } catch (error) {
        next(error);
    }
});

// ==================================================
// REPORTAR PROBLEMAS DE PELÍCULAS Y EPISODIOS
// ==================================================

app.post('/api/reports', async (req, res, next) => {
    try {
        const {
            contentType,
            contentId,
            problemType,
            description
        } = req.body || {};

        const allowedTypes = [
            'movie',
            'episode'
        ];

        const allowedProblems = [
            'video_not_loading',
            'buffering',
            'no_audio',
            'wrong_content',
            'link_unavailable',
            'other'
        ];

        if (
            !allowedTypes.includes(contentType) ||
            !String(contentId || '').trim() ||
            !allowedProblems.includes(problemType)
        ) {
            return res.status(400).json({
                error: 'Los datos del reporte no son válidos.'
            });
        }

        let seriesId = null;
        let seasonId = null;

        // ==========================================
        // VERIFICAR PELÍCULA
        // ==========================================

        if (contentType === 'movie') {
            const [movies] = await pool.execute(
                `SELECT id
                 FROM movies
                 WHERE id = ?
                   AND content_type = 'movie'
                 LIMIT 1`,
                [contentId]
            );

            if (!movies.length) {
                return res.status(404).json({
                    error: 'La película no existe.'
                });
            }
        }

        // ==========================================
        // VERIFICAR EPISODIO Y OBTENER SERIE/TEMPORADA
        // ==========================================

        if (contentType === 'episode') {
            const [episodes] = await pool.execute(
                `SELECT
                    e.id,
                    e.season_id,
                    s.series_id
                 FROM episodes e
                 INNER JOIN seasons s
                    ON s.id = e.season_id
                 WHERE e.id = ?
                 LIMIT 1`,
                [contentId]
            );

            if (!episodes.length) {
                return res.status(404).json({
                    error: 'El episodio no existe.'
                });
            }

            // Se obtienen directamente de PostgreSQL.
            // No confiamos en los IDs enviados por el navegador.

            seasonId = episodes[0].season_id;
            seriesId = episodes[0].series_id;
        }

        // ==========================================
        // GUARDAR REPORTE
        // ==========================================

        await pool.execute(
            `INSERT INTO reports (
                content_type,
                content_id,
                series_id,
                season_id,
                problem_type,
                description
            )
            VALUES (?, ?, ?, ?, ?, ?)`,
            [
                contentType,
                contentId,
                seriesId,
                seasonId,
                problemType,
                String(description || '').trim().slice(0, 1000)
            ]
        );

        res.status(201).json({
            ok: true,
            message: 'Reporte enviado correctamente. Gracias por avisarnos.'
        });

    } catch (error) {
        next(error);
    }
});
// ==================================================
// SERIES, TEMPORADAS Y EPISODIOS
// ==================================================

// Crear una serie (la ficha general se guarda en movies).
app.post('/api/admin/series', requireAdmin, upload.single('poster'), async (req, res, next) => {
    try {
        const b = req.body || {};

        if (!String(b.title || '').trim() || !b.genre) {
            return res.status(400).json({
                error: 'Título y género son obligatorios.'
            });
        }

        const poster = req.file
            ? `/uploads/posters/${req.file.filename}`
            : null;

        const values = getMovieValues({
            ...b,
            contentType: 'series'
        }, poster);

        const id = crypto.randomUUID();

        await pool.execute(
            `INSERT INTO movies (
                id, title, year, director, genre, description, poster_path,
                playback_type, playback_url, source_name, source_url, content_type,
                rights_status, rights_evidence, rights_checked_at, published, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                id,
                values.title,
                values.year,
                values.director,
                values.genre,
                values.description,
                values.poster,
                values.playbackType,
                null,
                values.sourceName,
                values.sourceUrl,
                'series',
                '',
                null,
                null,
                1,
                new Date().toISOString()
            ]
        );

        res.status(201).json({
            ok: true,
            id,
            message: 'Serie creada correctamente.'
        });

    } catch (error) {
        next(error);
    }
});

// Consultar temporadas de una serie.
app.get('/api/movies/:seriesId/seasons', async (req, res, next) => {
    try {
        const [rows] = await pool.execute(
            `SELECT
                id,
                series_id AS seriesId,
                season_number AS seasonNumber,
                title,
                created_at AS createdAt
             FROM seasons
             WHERE series_id = ?
             ORDER BY season_number`,
            [req.params.seriesId]
        );

        res.json(rows);

    } catch (error) {
        next(error);
    }
});

// Crear temporada para una serie.
app.post('/api/admin/series/:seriesId/seasons', requireAdmin, async (req, res, next) => {
    try {
        const { seasonNumber, title } = req.body || {};
        const number = Number(seasonNumber);

        if (!Number.isInteger(number) || number < 1) {
            return res.status(400).json({
                error: 'El número de temporada debe ser mayor que cero.'
            });
        }

        const [seriesRows] = await pool.execute(
            "SELECT id FROM movies WHERE id = ? AND content_type = 'series' LIMIT 1",
            [req.params.seriesId]
        );

        if (!seriesRows.length) {
            return res.status(404).json({
                error: 'Serie no encontrada.'
            });
        }

        const [result] = await pool.execute(
            'INSERT INTO seasons (series_id, season_number, title) VALUES (?, ?, ?)',
            [
                req.params.seriesId,
                number,
                title || `Temporada ${number}`
            ]
        );

        res.status(201).json({
            ok: true,
            id: result.insertId,
            message: 'Temporada creada correctamente.'
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                error: 'Esa temporada ya existe para esta serie.'
            });
        }

        next(error);
    }
});

// Consultar episodios de una temporada.
app.get('/api/seasons/:seasonId/episodes', async (req, res, next) => {
    try {
        const [rows] = await pool.execute(
            `SELECT
                id,
                season_id AS seasonId,
                episode_number AS episodeNumber,
                title,
                description,
                playback_type AS playbackType,
                playback_url AS playbackUrl,
                source_name AS sourceName,
                source_url AS sourceUrl,
                created_at AS createdAt
             FROM episodes
             WHERE season_id = ?
             ORDER BY episode_number`,
            [req.params.seasonId]
        );

        res.json(rows);

    } catch (error) {
        next(error);
    }
});

// Crear episodio dentro de una temporada.
app.post('/api/admin/seasons/:seasonId/episodes', requireAdmin, async (req, res, next) => {
    try {
        const b = req.body || {};
        const episodeNumber = Number(b.episodeNumber);

        if (
            !Number.isInteger(episodeNumber) ||
            episodeNumber < 1 ||
            !String(b.title || '').trim()
        ) {
            return res.status(400).json({
                error: 'Número y título del episodio son obligatorios.'
            });
        }

        const playbackUrl = validatePlaybackUrl(b.playbackUrl);

        const playbackType = b.playbackType === 'direct'
            ? 'direct'
            : 'external';

        const id = crypto.randomUUID();

        const [seasonRows] = await pool.execute(
            'SELECT id FROM seasons WHERE id = ? LIMIT 1',
            [req.params.seasonId]
        );

        if (!seasonRows.length) {
            return res.status(404).json({
                error: 'Temporada no encontrada.'
            });
        }

        await pool.execute(
            `INSERT INTO episodes (
                id,
                season_id,
                episode_number,
                title,
                description,
                playback_type,
                playback_url,
                source_name,
                source_url
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                id,
                Number(req.params.seasonId),
                episodeNumber,
                String(b.title).trim(),
                b.description || '',
                playbackType,
                playbackUrl.href,
                b.sourceName || '',
                b.sourceUrl || ''
            ]
        );

        res.status(201).json({
            ok: true,
            id,
            message: 'Episodio creado correctamente.'
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                error: 'Ese episodio ya existe en esta temporada.'
            });
        }

        next(error);
    }
});

// ==================================================
// LISTADO ADMINISTRADOR
// ==================================================

app.get('/api/admin/movies', requireAdmin, async (req, res, next) => {
    try {
        const [rows] = await pool.execute(
            'SELECT * FROM movies ORDER BY created_at DESC'
        );

        res.json(rows);

    } catch (error) {
        next(error);
    }
});

// ==================================================
// CREAR PELÍCULA
// ==================================================

app.post(
    '/api/admin/movies',
    requireAdmin,
    upload.single('poster'),
    async (req, res, next) => {
        try {
            const b = req.body;

            if (!b.title?.trim() || !b.genre) {
                return res.status(400).json({
                    error: 'Título y género son obligatorios.'
                });
            }

            const poster = req.file
                ? `/uploads/posters/${req.file.filename}`
                : null;

            const values = getMovieValues(b, poster);
            const id = crypto.randomUUID();

            await pool.execute(
                `INSERT INTO movies (
                    id,
                    title,
                    year,
                    director,
                    genre,
                    description,
                    poster_path,
                    playback_type,
                    playback_url,
                    source_name,
                    source_url,
                    content_type,
                    rights_status,
                    rights_evidence,
                    rights_checked_at,
                    published,
                    created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    id,
                    values.title,
                    values.year,
                    values.director,
                    values.genre,
                    values.description,
                    values.poster,
                    values.playbackType,
                    values.playbackUrl,
                    values.sourceName,
                    values.sourceUrl,
                    values.contentType,
                    '',
                    null,
                    null,
                    1,
                    new Date().toISOString()
                ]
            );

            res.status(201).json({
                ok: true,
                id,
                message: 'Película guardada correctamente.'
            });

        } catch (error) {
            next(error);
        }
    }
);

// ==================================================
// ACTUALIZAR PELÍCULA
// ==================================================

app.put(
    '/api/admin/movies/:id',
    requireAdmin,
    upload.single('poster'),
    async (req, res, next) => {
        try {
            const b = req.body;
            const id = req.params.id;

            // Buscar la película existente.
            const [rows] = await pool.execute(
                `SELECT *
                 FROM movies
                 WHERE id = ?
                   AND content_type = 'movie'
                 LIMIT 1`,
                [id]
            );

            const existing = rows[0];

            if (!existing) {
                return res.status(404).json({
                    error: 'Película no encontrada.'
                });
            }

            // Validar campos obligatorios.
            if (!String(b.title || '').trim() || !b.genre) {
                return res.status(400).json({
                    error: 'El título y el género son obligatorios.'
                });
            }

            // Si no selecciona un póster nuevo,
            // conservar el que ya tiene la película.
            const poster = req.file
                ? `/uploads/posters/${req.file.filename}`
                : existing.poster_path;

            const values = getMovieValues(b, poster);

            // Actualizar película en PostgreSQL.
            await pool.execute(
                `UPDATE movies SET
                    title = ?,
                    year = ?,
                    director = ?,
                    genre = ?,
                    description = ?,
                    poster_path = ?,
                    playback_type = ?,
                    playback_url = ?,
                    source_name = ?,
                    source_url = ?
                 WHERE id = ?
                   AND content_type = 'movie'`,
                [
                    values.title,
                    values.year,
                    values.director,
                    values.genre,
                    values.description,
                    values.poster,
                    values.playbackType,
                    values.playbackUrl,
                    values.sourceName,
                    values.sourceUrl,
                    id
                ]
            );

            res.json({
                ok: true,
                message: 'Película actualizada correctamente.'
            });

        } catch (error) {
            next(error);
        }
    }
);
// ==================================================
// EDITAR EPISODIO
// ==================================================

app.put(
    '/api/admin/episodes/:id',
    requireAdmin,
    async (req, res, next) => {
        try {
            const b = req.body;
            const episodeId = req.params.id;
            const episodeNumber = Number(b.episodeNumber);

            if (
                !Number.isInteger(episodeNumber) ||
                episodeNumber < 1 ||
                !String(b.title || '').trim()
            ) {
                return res.status(400).json({
                    error: 'Número y título del episodio son obligatorios.'
                });
            }

            const playbackUrl = validatePlaybackUrl(b.playbackUrl);
            const playbackType =
                b.playbackType === 'direct' ? 'direct' : 'external';

            const [rows] = await pool.execute(
                'SELECT id FROM episodes WHERE id = ? LIMIT 1',
                [episodeId]
            );

            if (!rows.length) {
                return res.status(404).json({
                    error: 'Episodio no encontrado.'
                });
            }

            await pool.execute(
                `UPDATE episodes SET
                    episode_number = ?,
                    title = ?,
                    description = ?,
                    playback_type = ?,
                    playback_url = ?,
                    source_name = ?,
                    source_url = ?
                 WHERE id = ?`,
                [
                    episodeNumber,
                    String(b.title).trim(),
                    b.description || '',
                    playbackType,
                    playbackUrl.href,
                    b.sourceName || '',
                    b.sourceUrl || '',
                    episodeId
                ]
            );

            res.json({
                ok: true,
                message: 'Episodio actualizado correctamente.'
            });

        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') {
                return res.status(409).json({
                    error: 'Ese número de episodio ya existe en esta temporada.'
                });
            }

            next(error);
        }
    }
);

// ==================================================
// ELIMINAR EPISODIO
// ==================================================

app.delete(
    '/api/admin/episodes/:id',
    requireAdmin,
    async (req, res, next) => {
        try {
            const [result] = await pool.execute(
                'DELETE FROM episodes WHERE id = ?',
                [req.params.id]
            );

            if (!result.affectedRows) {
                return res.status(404).json({
                    error: 'Episodio no encontrado.'
                });
            }

            res.json({
                ok: true,
                message: 'Episodio eliminado correctamente.'
            });

        } catch (error) {
            next(error);
        }
    }
);

// ==================================================
// ELIMINAR SERIE CON SUS TEMPORADAS Y EPISODIOS
// ==================================================

app.delete(
    '/api/admin/series/:id',
    requireAdmin,
    async (req, res, next) => {
        let connection;

        try {
            connection = await pool.getConnection();
            await connection.beginTransaction();

            const seriesId = req.params.id;

            const [seriesRows] = await connection.execute(
                `SELECT id, poster_path
                 FROM movies
                 WHERE id = ?
                   AND content_type = 'series'
                 LIMIT 1`,
                [seriesId]
            );

            const series = seriesRows[0];

            if (!series) {
                await connection.rollback();

                return res.status(404).json({
                    error: 'Serie no encontrada.'
                });
            }

            const [seasons] = await connection.execute(
                'SELECT id FROM seasons WHERE series_id = ?',
                [seriesId]
            );

            if (seasons.length > 0) {
                const seasonIds = seasons.map(season => season.id);
                const placeholders = seasonIds.map(() => '?').join(',');

                await connection.execute(
                    `DELETE FROM episodes
                     WHERE season_id IN (${placeholders})`,
                    seasonIds
                );
            }

            await connection.execute(
                'DELETE FROM seasons WHERE series_id = ?',
                [seriesId]
            );

            await connection.execute(
                `DELETE FROM movies
                 WHERE id = ?
                   AND content_type = 'series'`,
                [seriesId]
            );

            await connection.commit();

            // Eliminar el póster de la serie, si existe.
            if (series.poster_path) {
                const absolutePath = path.resolve(
                    ROOT,
                    series.poster_path.replace(/^[\\/]+/, '')
                );

                const uploadRoot = path.resolve(UPLOAD_DIR) + path.sep;

                if (absolutePath.startsWith(uploadRoot)) {
                    fs.unlink(absolutePath, () => {});
                }
            }

            res.json({
                ok: true,
                message: 'Serie y su contenido eliminados correctamente.'
            });

        } catch (error) {
            if (connection) {
                await connection.rollback();
            }

            next(error);

        } finally {
            if (connection) {
                connection.release();
            }
        }
    }
);

// ==================================================
// ELIMINAR PELÍCULA
// ==================================================

app.delete(
    '/api/admin/movies/:id',
    requireAdmin,
    async (req, res, next) => {
        try {
            const [rows] = await pool.execute(
                `SELECT poster_path, video_path
                 FROM movies
                 WHERE id = ?
                   AND content_type = 'movie'
                 LIMIT 1`,
                [req.params.id]
            );

            const movie = rows[0];

            if (!movie) {
                return res.status(404).json({
                    error: 'Película no encontrada.'
                });
            }

            await pool.execute(
                `DELETE FROM movies
                 WHERE id = ?
                   AND content_type = 'movie'`,
                [req.params.id]
            );

            for (const relativePath of [
                movie.poster_path,
                movie.video_path
            ]) {
                if (!relativePath) continue;

                const absolutePath = path.resolve(
                    ROOT,
                    relativePath.replace(/^[\\/]+/, '')
                );

                const uploadRoot = path.resolve(UPLOAD_DIR) + path.sep;

                if (absolutePath.startsWith(uploadRoot)) {
                    fs.unlink(absolutePath, () => {});
                }
            }

            res.json({
                ok: true,
                message: 'Película eliminada correctamente.'
            });

        } catch (error) {
            next(error);
        }
    }
);
// ==================================================
// PANEL ADMINISTRADOR
// ==================================================

app.get('/admin', (req, res) => {
    res.sendFile(path.join(ROOT, 'admin.html'));
});

// ==================================================
// MANEJO DE ERRORES
// ==================================================

app.use((err, req, res, next) => {
    console.error(err);

    if (res.headersSent) {
        return next(err);
    }

    res.status(400).json({
        error: err.message || 'Error en la solicitud.'
    });
});

// ==================================================
// INICIAR SERVIDOR
// ==================================================

async function startServer() {
    try {
        await pool.query('SELECT 1');

        const [admins] = await pool.execute(
            'SELECT id FROM admins WHERE id = 1 LIMIT 1'
        );

        if (!admins.length) {
            throw new Error(
                'No se encontró el administrador id=1 en Supabase.'
            );
        }

        const [movieCount] = await pool.execute(
            'SELECT COUNT(*) AS total FROM movies'
        );

        console.log(
            `Supabase PostgreSQL conectado. Títulos en la base: ${movieCount[0].total}`
        );

        app.listen(PORT, () => {
            console.log(
                `CineLibre disponible en http://localhost:${PORT}`
            );
        });

    } catch (error) {
        console.error(
            'No se pudo iniciar CineLibre con Supabase PostgreSQL:',
            error.message
        );

        process.exit(1);
    }
}

startServer();