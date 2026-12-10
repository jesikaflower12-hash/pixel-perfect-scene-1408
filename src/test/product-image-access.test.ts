import { describe, expect, it } from 'vitest';
import { getPublicCatalogImagePath } from '@/lib/product-images';

describe('public catalog image access', () => {
  it('only returns image paths for active products that have an image', () => {
    expect(getPublicCatalogImagePath({ active: true, image_path: 'products/red-rose.jpg' })).toBe('products/red-rose.jpg');
    expect(getPublicCatalogImagePath({ active: false, image_path: 'products/red-rose.jpg' })).toBeNull();
    expect(getPublicCatalogImagePath({ active: true, image_path: null })).toBeNull();
  });
});