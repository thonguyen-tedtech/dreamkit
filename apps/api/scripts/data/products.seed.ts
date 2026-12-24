import { ProductType } from '../../src/common/enums/product-type.enum';

export interface ProductSeedRecord {
  /** Stable uuid so re-running the seed upserts instead of duplicating. */
  id: string;
  name: string;
  price: number;
  colors: string[];
  primaryColor: string;
  imagePath: string;
  type: ProductType;
  isNew: boolean;
  stock?: number;
}

/** Catalog seed data from `product.example.js` (image paths relative to UPLOADS_BASE_URL). */
export const PRODUCT_SEED_DATA: ProductSeedRecord[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Set quần áo bóng đá Concept Da Nang Storm Green',
    price: 210_000,
    colors: ['green', 'black'],
    primaryColor: 'green',
    imagePath: '/2025/11/STORM-GREEN-300x300.jpg',
    type: ProductType.Set,
    isNew: true,
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'Set quần áo bóng đá Concept Da Nang Storm Black',
    price: 210_000,
    colors: ['black', 'red', 'purple', 'yellow', 'blue'],
    primaryColor: 'black',
    imagePath: '/2025/11/STORM-GREEN-BLACK-300x300.jpg',
    type: ProductType.Set,
    isNew: true,
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    name: 'Set quần áo bóng đá Concept Da Nang Storm White',
    price: 220_000,
    colors: ['white', 'orange', 'gray', 'blue', 'green'],
    primaryColor: 'white',
    imagePath: '/2025/11/STORM-WHITE-BLUE-300x300.jpg',
    type: ProductType.Set,
    isNew: true,
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    name: 'Set quần áo bóng đá Concept Da Nang Storm Orange',
    price: 210_000,
    colors: ['orange', 'red', 'purple', 'blue'],
    primaryColor: 'orange',
    imagePath: '/2025/11/STORM-ORANGE-GREEN-300x300.jpg',
    type: ProductType.Set,
    isNew: true,
  },
  {
    id: '00000000-0000-4000-8000-000000000005',
    name: 'Set quần áo bóng đá Concept Da Nang Storm blue',
    price: 210_000,
    colors: ['blue'],
    primaryColor: 'blue',
    imagePath: '/2025/11/STORM-BLUE-300x300.jpg',
    type: ProductType.Set,
    isNew: true,
  },
  {
    id: '00000000-0000-4000-8000-000000000006',
    name: 'Set quần áo bóng đá Concept Danang Away',
    price: 210_000,
    colors: ['black', 'red', 'white', 'yellow', 'blue'],
    primaryColor: 'red',
    imagePath: '/2025/10/DANANG-AWAY3-768x768.jpg',
    type: ProductType.Set,
    isNew: false,
  },
  {
    id: '00000000-0000-4000-8000-000000000007',
    name: 'Set quần áo bóng đá Concept GOAT 1',
    price: 220_000,
    colors: ['blue'],
    primaryColor: 'blue',
    imagePath: '/2025/10/GOAT-HOME-WHITE-280x280.jpg',
    type: ProductType.Set,
    isNew: false,
  },
  {
    id: '00000000-0000-4000-8000-000000000008',
    name: 'Set quần áo bóng đá Concept Thailand',
    price: 210_000,
    colors: ['red', 'blue', 'white'],
    primaryColor: 'red',
    imagePath: '/2025/10/THAILAND-AVA-800x800.jpg',
    type: ProductType.Set,
    isNew: false,
  },
  {
    id: '00000000-0000-4000-8000-000000000009',
    name: 'Vietnam Jersey – Sắp xếp lại giang sơn',
    price: 365_000,
    colors: ['red', 'white', 'yellow'],
    primaryColor: 'red',
    imagePath:
      '/2024/11/z6482215021927_1e7853efb62ce916be716393253d1a0f-300x300.jpg',
    type: ProductType.Jersey,
    isNew: true,
  },
  {
    id: '00000000-0000-4000-8000-00000000000a',
    name: 'Set quần áo bóng đá – Concept An Giang',
    price: 220_000,
    colors: ['cream'],
    primaryColor: 'cream',
    imagePath: '/2025/03/AN-GIANG-AVARTAR-300x300.jpg',
    type: ProductType.Set,
    isNew: false,
  },
  {
    id: '00000000-0000-4000-8000-00000000000b',
    name: 'Set quần áo bóng đá Concept England',
    price: 210_000,
    colors: ['white'],
    primaryColor: 'white',
    imagePath: '/2024/11/ENG-1-FRONT-300x300.jpg',
    type: ProductType.Set,
    isNew: false,
  },
  {
    id: '00000000-0000-4000-8000-00000000000c',
    name: 'Set quần áo bóng đá – Việt Nam Rừng Vàng Biển Bạc',
    price: 210_000,
    colors: ['black', 'red', 'gray', 'blue', 'green'],
    primaryColor: 'green',
    imagePath: '/2024/11/VN-RVBB-AWAY-RED-300x300.jpg',
    type: ProductType.Set,
    isNew: false,
  },
  {
    id: '00000000-0000-4000-8000-00000000000d',
    name: 'Set quần áo bóng đá Concept Brazil',
    price: 210_000,
    colors: ['orange', 'purple', 'white', 'yellow'],
    primaryColor: 'yellow',
    imagePath: '/2024/11/gen-h-tong-300x300.jpg',
    type: ProductType.Set,
    isNew: false,
  },
  {
    id: '00000000-0000-4000-8000-00000000000e',
    name: 'Set quần áo bóng đá Concept Tây Ban Nha',
    price: 210_000,
    colors: ['red'],
    primaryColor: 'red',
    imagePath: '/2024/11/SPAIN-1-FRONT2-300x300.jpg',
    type: ProductType.Set,
    isNew: false,
  },
  {
    id: '00000000-0000-4000-8000-00000000000f',
    name: 'Set quần áo bóng đá Concept GOAT',
    price: 210_000,
    colors: ['white'],
    primaryColor: 'white',
    imagePath: '/2025/10/GOAT-HOME-1-GOLD-scaled-300x300.jpg',
    type: ProductType.Polo,
    isNew: false,
  },
  {
    id: '00000000-0000-4000-8000-000000000010',
    name: 'Set quần áo bóng đá Concept Argentina',
    price: 220_000,
    colors: ['blue'],
    primaryColor: 'blue',
    imagePath:
      '/2024/11/gen-h-z7195942007819_db522f4d24bf24bd339b4166925a0983-300x300.jpg',
    type: ProductType.Set,
    isNew: false,
  },
];
