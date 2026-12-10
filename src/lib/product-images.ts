export interface CatalogImageReference {
  active: boolean;
  image_path: string | null;
}

export function getPublicCatalogImagePath(product: CatalogImageReference) {
  if (!product.active || !product.image_path?.trim()) return null;
  return product.image_path;
}