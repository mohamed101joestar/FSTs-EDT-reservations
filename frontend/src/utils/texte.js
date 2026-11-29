export const normaliser = (texte) =>
  String(texte ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

export const libelleOption = (source, element) =>
  typeof source.libelle === 'function' ? source.libelle(element) : element[source.libelle]