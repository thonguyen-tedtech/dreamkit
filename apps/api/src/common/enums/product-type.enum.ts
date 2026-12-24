/** Catalogue category of a product; each one is a tab on the catalogue page. */
export enum ProductType {
  Set = 'set',
  Jersey = 'jersey',
  Polo = 'polo',
  Club = 'club',
}

/**
 * Display name stored as the product's `category`, which is always derived
 * from its type. Keep in step with TYPE_LABELS in packages/shared.
 */
export const PRODUCT_TYPE_LABELS: Readonly<Record<ProductType, string>> = {
  [ProductType.Set]: 'Set quần áo bóng đá',
  [ProductType.Jersey]: 'Áo Jersey',
  [ProductType.Polo]: 'Áo polo',
  [ProductType.Club]: 'Áo đấu CLB',
};
