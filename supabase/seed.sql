-- Optional seed converted from local MySQL dev dump (cinelibre_dev).
-- Note: poster_path entries still reference local /uploads/posters/... paths;
-- upload those images to the Supabase `posters` bucket and update the URLs.

begin;

insert into public.movies (
    id, title, year, director, genre, description, poster_path, video_path,
    playback_type, playback_url, source_name, source_url,
    rights_status, rights_evidence, rights_checked_at, published, created_at, content_type
) values
    ('0563ec57-7004-4e2b-b907-bf54f7691ef7', 'Resident Evil: El capítulo final', 2016, '', 'accion', '', '/uploads/posters/1796087011453-f26111533b28c9e3.jpg', null, 'external', 'https://lkhjerbhye3wikhoduh5xiczuvd.lol/v/olffxsi4krng', '', '', '', null, null, true, '2026-12-01T01:03:31.454Z', 'movie'),
    ('12e2014e-c106-4df7-96d7-aa397f927c2c', 'Resident Evil 2: Apocalipsis', 2004, '', 'accion', '', '/uploads/posters/1796086512465-23307031e1b5f746.jpg', null, 'external', 'https://lkhjerbhye3wikhoduh5xiczuvd.lol/v/zts2jie4rfuf', '', '', '', null, null, true, '2026-12-01T00:55:12.466Z', 'movie'),
    ('17b99c7a-37e7-4456-b884-d07bf0d81f2a', 'Harry Potter y las Reliquias de la Muerte - Parte 2', 2004, '', 'fantasia', 'El tercer año de estudios de Harry en Hogwarts se ve amenazado por la fuga de Sirius Black de la prisión de Azkaban. Al parecer, se trata de un peligroso mago que fue cómplice de Lord Voldemort y que intenta vengarse de Harry Potter.', '/uploads/posters/1795411329111-1e47532b2c5a767c.png', null, 'external', 'https://lkhjerbhye3wikhoduh5xiczuvd.lol/v/m2gu8w278vre', '', '', 'verified', 'Este productor puede tener anuncios.', '2026-11-23T05:22:09.112Z', true, '2026-11-23T05:18:01Z', 'movie'),
    ('18349c32-9a76-45ac-909d-e5a1a75e9b0f', 'Dragon Ball Super: Beerus', 2026, '', 'accion', 'Mira episodios completos de Dragon Ball Super: Beerus', '/uploads/posters/1795745412566-dc6a92cb50ee899e.jpg', null, 'external', null, '', '', '', null, null, true, '2026-11-27T02:10:12.568Z', 'series'),
    ('1f62b15c-4113-4351-8dda-9ff8f99b425a', 'Resident Evil 5: La venganza', 2012, '', 'accion', '', '/uploads/posters/1796086875775-7e8125068ef106ce.jpg', null, 'external', 'https://lkhjerbhye3wikhoduh5xiczuvd.lol/v/owqic16xrk45', '', '', '', null, null, true, '2026-12-01T01:01:15.784Z', 'movie'),
    ('2012435b-3915-4a51-b17e-244de4f09038', 'Harry Potter y la Orden del Fénix', 2007, '', 'fantasia', 'Una nueva profesora impide que los estudiantes de Hogwarts se preparen de forma adecuada para enfrentarse contra Voldemort. Por lo tanto, Harry resuelve enseñarles a luchar contra las artes oscuras, pese a la oposición de la nueva directora.', '/uploads/posters/1795411883723-d8ed45c1b30c783e.jpg', null, 'external', 'https://lkhjerbhye3wikhoduh5xiczuvd.lol/v/n21rw5dq2w3v', '', '', 'verified', 'Este productor puede tener anuncios.', '2026-11-23T05:31:23.723Z', true, '2026-11-23T05:31:23Z', 'movie'),
    ('2427e722-a7cc-41d2-881d-374e08d39aa5', 'Resident Evil 4: La resurrección', 2010, '', 'accion', '', '/uploads/posters/1796086752832-14ef8e341b5ff6f0.jpg', null, 'external', 'https://lkhjerbhye3wikhoduh5xiczuvd.lol/v/rsxpb3lx25dn', '', '', '', null, null, true, '2026-12-01T00:59:12.833Z', 'movie'),
    ('30e48dde-39a4-4534-8f1a-eeebe7e1d09f', 'Harry Potter y las Reliquias de la Muerte - Parte 1', 2010, '', 'fantasia', 'Harry, Ron y Hermione se marchan de Hogwarts para iniciar su misión más importante: tienen que destruir los horrocruxes, el secreto del poder y la inmortalidad de Voldemort, en los que el temido mago oscuro guarda los fragmentos de su alma.', '/uploads/posters/1795411510115-eb5c9c6e1e9f61cb.jpg', null, 'external', 'https://lkhjerbhye3wikhoduh5xiczuvd.lol/v/n9vso6zlnpg6', '', '', 'verified', 'Este productor puede tener anuncios.', '2026-11-23T05:25:10.115Z', true, '2026-11-23T05:25:10Z', 'movie'),
    ('584f7194-22c9-4ffe-9a04-63ec4f4f5d1d', 'Harry Potter y el misterio del príncipe', 2009, '', 'fantasia', 'Harry descubre un poderoso libro y, mientras trata de descubrir sus orígenes, colabora con Dumbledore en la búsqueda de una serie de objetos mágicos que ayudarán en la destrucción de Lord Voldemort.', '/uploads/posters/1795411741854-2202b11e3d70776d.jfif', null, 'external', 'https://lkhjerbhye3wikhoduh5xiczuvd.lol/v/srkquclevvsc', '', '', 'verified', 'Este productor puede tener anuncios.', '2026-11-23T05:29:01.854Z', true, '2026-11-23T05:29:01Z', 'movie'),
    ('63199f0e-a7a8-4371-b128-4ac1c1cfc1f3', 'Resident Evil', 2002, '', 'accion', '', '/uploads/posters/1796086354537-35c62213c489a06d.jpg', null, 'external', 'https://lkhjerbhye3wikhoduh5xiczuvd.lol/v/p4bh3auwczht', '', '', '', null, null, true, '2026-12-01T00:52:34.538Z', 'movie'),
    ('71138ba4-83a5-40e4-88b7-edda761c62c9', 'SONIC 3', 2023, 'XXXXX', 'fantasia', 'XXXXXXXXXXXXXXXXXXXX', '/uploads/posters/1795403058764-49b91072d6c89f53.jfif', null, 'external', 'https://ok.ru/video/9357016304368', 'OKRU', 'https://ok.ru/video/9357016304368', 'verified', 'Este productor puede tener anuncios.', '2026-11-23T05:23:01.147Z', true, '2026-11-23T03:04:18Z', 'movie'),
    ('a7231a96-15d0-4294-8e74-d8817e7aa077', 'EL DESCUBRIMIENTO', 2026, '', 'ciencia-ficcion', '', '/uploads/posters/1796085695984-36f5848ed3a1b7ce.jfif', null, 'external', 'https://ok.ru/video/595817073343', '', '', '', null, null, true, '2026-12-01T00:41:35.985Z', 'movie'),
    ('a9511196-23f6-4da0-abf6-9f6514694f95', 'Harry Potter y el prisionero de Azkaban', 2004, '', 'fantasia', 'El tercer año de estudios de Harry en Hogwarts se ve amenazado por la fuga de Sirius Black de la prisión de Azkaban. Al parecer, se trata de un peligroso mago que fue cómplice de Lord Voldemort y que intenta vengarse de Harry Potter.', '/uploads/posters/1795403763725-e738142272b0a2c9.jpg', null, 'external', 'https://lkhjerbhye3wikhoduh5xiczuvd.lol/v/v47e7kf63iwj', '', 'https://lkhjerbhye3wikhoduh5xiczuvd.lol/v/v47e7kf63iwj', 'verified', 'Este productor puede tener anuncios.', '2026-11-23T05:23:49.346Z', true, '2026-11-23T03:16:03Z', 'movie'),
    ('cddd447e-9107-4d29-83da-312df2e949c3', 'Resident Evil 3: Extinción', 2007, '', 'accion', '', '/uploads/posters/1796086639038-4e82bd7f3a540026.jpg', null, 'external', 'https://lkhjerbhye3wikhoduh5xiczuvd.lol/v/2m2gsf5gc3vf', '', '', '', null, null, true, '2026-12-01T00:57:19.038Z', 'movie'),
    ('d7ead932-2001-489f-bd34-d271089f3180', 'Batman- La Pelicula 1966', 1996, 'adsasd', 'accion', '', '/uploads/posters/1795403304994-f16794272e4e0875.jfif', null, 'external', 'https://ok.ru/video/3166557244101', 'OKRU', 'https://ok.ru/video/3166557244101', 'verified', 'Este productor puede tener anuncios.', '2026-11-23T05:23:05.192Z', true, '2026-11-23T03:08:24Z', 'movie'),
    ('f1e9307d-7306-420f-8364-e200f3f0deae', 'RETO TOKYO', 2002, 'Justin Lin', 'accion', '', '/uploads/posters/1795337309025-6c182519d72fbc36.jfif', null, 'direct', 'https://ok.ru/video/12612207577782', 'ASD', 'https://ok.ru/video/12612207577782', 'verified', 'Este productor puede tener anuncios.', '2026-11-23T05:22:49.612Z', true, '2026-11-22T08:48:29Z', 'movie'),
    ('f2e1dd90-6064-4ded-bbb9-2123163954be', 'Resident Evil: Noche cero', 2026, '', 'suspenso', 'Bryan, un repartidor de medicamentos, se dirige al Hospital General de Raccoon City para entregar un pedido. Sin embargo, lo que debería ser solo otra entrega más en una noche nevada se convierte en una carrera desesperada por la supervivencia cuando unas extrañas criaturas aparecen en la ciudad.', '/uploads/posters/1795403522508-428ecf024896d001.jpg', null, 'external', 'https://lkhjerbhye3wikhoduh5xiczuvd.lol/v/mr5mv2fdcf1u', '', '', 'verified', 'Este productor puede tener anuncios.', '2026-11-23T05:23:10.224Z', true, '2026-11-23T03:12:02Z', 'movie'),
    ('f4723fd3-2120-4a92-be06-21df5c2a677b', 'Asesino Ninja', 2009, '', 'accion', '', '/uploads/posters/1795919390463-8e76d2025668eba4.jfif', null, 'external', 'https://ok.ru/video/10005973043763', '', '', '', null, null, true, '2026-11-29T02:29:50.465Z', 'movie')
on conflict (id) do nothing;

insert into public.seasons (id, series_id, season_number, title, created_at) values
    (3, '18349c32-9a76-45ac-909d-e5a1a75e9b0f', 1, 'Dragon Ball Super: Beerus', '2026-11-27T02:10:22Z')
on conflict (id) do nothing;

insert into public.episodes (
    id, season_id, episode_number, title, description, playback_type, playback_url, source_name, source_url, created_at
) values
    ('355c29d9-2aaa-4024-ad92-86491b0f99c4', 3, 1, 'Dragon Ball Super: Beerus Episodio 1 Sub Español', '', 'external', 'https://www.mp4upload.com/embed-5qw68kbm6v8m.html', '', '', '2026-11-27T02:12:27Z'),
    ('5cb3e7b4-995f-4871-8189-1b422adcbe30', 3, 2, 'Dragon Ball Super: Beerus Episodio 2 Sub Español', '', 'external', 'https://www.mp4upload.com/embed-zsfqhi8uh2n8.html', '', '', '2026-11-27T02:13:30Z'),
    ('f652cb7f-b313-4a20-8ba9-148dd52fc380', 3, 3, 'Dragon Ball Super: Beerus Episodio 3 Sub Español', '', 'external', 'https://www.mp4upload.com/embed-znd9u99pnybq.html', '', '', '2026-11-27T02:14:27Z'),
    ('1e1ccdcf-a211-4f61-966c-1ae43812cde1', 3, 4, 'Dragon Ball Super: Beerus Episodio 4 Sub Español', '', 'external', 'https://voe.sx/e/iecs1dhu930t', '', '', '2026-11-27T02:15:13Z'),
    ('79b7eb0a-cddb-4f28-8574-fbb7a20e3430', 3, 5, 'Dragon Ball Super: Beerus Episodio 5 Sub Español', '', 'external', 'https://voe.sx/e/tzcfrjjnwf7l', '', '', '2026-11-27T02:17:07Z'),
    ('293b5fe8-147a-4bc6-82a0-0501263671b9', 3, 6, 'Dragon Ball Super: Beerus Episodio 6 Sub Español', '', 'external', 'https://voe.sx/e/n6h5dc6wvnig', '', '', '2026-11-27T02:17:54Z'),
    ('e716b298-8d13-484e-84e1-0c2f0e91c8b0', 3, 7, 'Dragon Ball Super: Beerus Episodio 7 Sub Español', '', 'external', 'https://www.mp4upload.com/embed-muqpyqjxkrnp.html', '', '', '2026-11-27T02:18:45Z'),
    ('dc2e1866-1084-4499-ac96-fa3e43d6c87c', 3, 8, 'Dragon Ball Super: Beerus Episodio 8 Sub Español', '', 'external', 'https://www.mp4upload.com/embed-f6ece8qeai5b.html', '', '', '2026-12-01T00:49:08Z')
on conflict (id) do nothing;

insert into public.reports (id, content_type, content_id, series_id, season_id, problem_type, description, status, created_at) values
    (1, 'episode', '355c29d9-2aaa-4024-ad92-86491b0f99c4', '18349c32-9a76-45ac-909d-e5a1a75e9b0f', 3, 'other', '', 'resolved', '2026-11-27T03:02:04Z'),
    (2, 'movie', '584f7194-22c9-4ffe-9a04-63ec4f4f5d1d', null, null, 'video_not_loading', '', 'resolved', '2026-11-27T04:18:08Z')
on conflict (id) do nothing;

select setval(pg_get_serial_sequence('public.seasons', 'id'), coalesce((select max(id) from public.seasons), 1), true);
select setval(pg_get_serial_sequence('public.reports', 'id'), coalesce((select max(id) from public.reports), 1), true);

commit;
