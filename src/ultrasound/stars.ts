/** a view's grade as three stars: stars(2) = '★★☆' */
export const stars = (n: number) => '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n);
