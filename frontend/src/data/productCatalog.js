const PHOTO_CDN = "https://images.unsplash.com";
const PHOTO_PARAMS = "?auto=format&fit=crop&w=640&q=82";

export const PRODUCT_CATALOG = Object.freeze([
  {
    id: "P0001",
    name: "Wireless Headphones",
    image: "/products/P0001.jpg",
    photoSource: `${PHOTO_CDN}/photo-1505740420928-5e560c06d30e${PHOTO_PARAMS}`,
  },
  {
    id: "P0002",
    name: "Smartphone",
    image: "/products/P0002.jpg",
    photoSource: `${PHOTO_CDN}/photo-1511707171634-5f897ff02aa9${PHOTO_PARAMS}`,
  },
  {
    id: "P0003",
    name: "Laptop",
    image: "/products/P0003.jpg",
    photoSource: `${PHOTO_CDN}/photo-1496181133206-80ce9b88a853${PHOTO_PARAMS}`,
  },
  {
    id: "P0004",
    name: "Smartwatch",
    image: "/products/P0004.jpg",
    photoSource: `${PHOTO_CDN}/photo-1579586337278-3befd40fd17a${PHOTO_PARAMS}`,
  },
  {
    id: "P0005",
    name: "Bluetooth Speaker",
    image: "/products/P0005.jpg",
    photoSource: `${PHOTO_CDN}/photo-1608043152269-423dbba4e7e1${PHOTO_PARAMS}`,
  },
  {
    id: "P0008",
    name: "Gaming Mouse",
    image: "/products/P0008.jpg",
    photoSource: `${PHOTO_CDN}/photo-1527814050087-3793815479db${PHOTO_PARAMS}`,
  },
  {
    id: "P0011",
    name: "Tablet",
    image: "/products/P0011.jpg",
    photoSource: `${PHOTO_CDN}/photo-1544244015-0df4b3ffc6b0${PHOTO_PARAMS}`,
  },
  {
    id: "P0012",
    name: "Mechanical Keyboard",
    image: "/products/P0012.jpg",
    photoSource: `${PHOTO_CDN}/photo-1595225476474-87563907a212${PHOTO_PARAMS}`,
  },
  {
    id: "P0014",
    name: "Digital Camera",
    image: "/products/P0014.jpg",
    photoSource: `${PHOTO_CDN}/photo-1516035069371-29a1b244cc32${PHOTO_PARAMS}`,
  },
  {
    id: "P0016",
    name: "Power Bank",
    image: "/products/P0016.jpg",
    photoSource: `${PHOTO_CDN}/photo-1609091839311-d5365f9ff1c5${PHOTO_PARAMS}`,
  },
]);

export const PRODUCT_PHOTO_LICENSE = "Unsplash License";
export const PRODUCT_PHOTO_LICENSE_URL = "https://unsplash.com/license";

const catalogById = new Map(PRODUCT_CATALOG.map((product) => [product.id, product]));

export function getProduct(productId) {
  return catalogById.get(productId) ?? {
    id: productId,
    name: "Uncatalogued product",
    image: "/products/fallback.svg",
    photoSource: null,
  };
}
