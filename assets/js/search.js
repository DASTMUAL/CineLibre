function filterMovies(movies, query, genre, sort, favoritesOnly=false, favorites=[]) {
  const q=query.trim().toLocaleLowerCase('es');
  let result=movies.filter(movie=>{
    const text=[movie.title,movie.director,String(movie.year),movie.description].join(' ').toLocaleLowerCase('es');
    return (!q||text.includes(q))&&(genre==='all'||movie.genre===genre)&&(!favoritesOnly||favorites.includes(movie.id));
  });
  if(sort==='oldest') result.sort((a,b)=>a.year-b.year);
  if(sort==='newest') result.sort((a,b)=>b.year-a.year);
  if(sort==='az') result.sort((a,b)=>a.title.localeCompare(b.title,'es'));
  return result;
}
