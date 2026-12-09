export function decouperEnPages<T>(elements: T[], taillePage: number): T[][] {
  const pages: T[][] = [];

  for (let debut = 0; debut < elements.length; debut += taillePage) {
    pages.push(elements.slice(debut, debut + taillePage));
  }

  return pages;
}

export function extrairePage<T>(
  elements: T[],
  page: number,
  taillePage: number,
) {
  const nombreDePages = Math.max(1, Math.ceil(elements.length / taillePage));
  const pageCourante = Math.min(page, nombreDePages);

  return {
    lignes: elements.slice(
      (pageCourante - 1) * taillePage,
      pageCourante * taillePage,
    ),
    pageCourante,
    nombreDePages,
  };
}
