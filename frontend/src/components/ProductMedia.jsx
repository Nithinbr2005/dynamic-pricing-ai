import { useEffect, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { getProduct } from "../data/productCatalog.js";

const FALLBACK_IMAGE = "/products/fallback.svg";

export function ProductImage({ productId, size = "medium", className = "" }) {
  const product = getProduct(productId);
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [productId]);

  return (
    <img
      className={`product-photo product-photo-${size} ${className}`.trim()}
      src={failed ? FALLBACK_IMAGE : product.image}
      alt={`Illustrative ${product.name} product photograph for demo catalog label ${product.id}`}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

export function ProductIdentity({ productId, storeId, size = "medium", className = "" }) {
  const product = getProduct(productId);

  return (
    <div className={`product-identity product-identity-${size} ${className}`.trim()}>
      <ProductImage productId={productId} size={size === "large" ? "large" : size === "small" ? "small" : "medium"} />
      <div className="product-identity-copy">
        <strong>{product.name}</strong>
        <span>DEMO LABEL · {product.id}</span>
        {storeId && <small>STORE ID · {storeId}</small>}
      </div>
    </div>
  );
}

export function ProductSelector({ productIds, selectedId, onChange }) {
  const [open, setOpen] = useState(false);
  const selectedProduct = getProduct(selectedId);
  const products = [...new Set(productIds)].map(getProduct);

  return (
    <div className={`product-selector ${open ? "product-selector-open" : ""}`}>
      <button
        className="product-selector-trigger"
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Select product. Selected ${selectedProduct.name}, ${selectedProduct.id}`}
        onClick={() => setOpen((value) => !value)}
      >
        <ProductImage productId={selectedId} size="small" />
        <span className="product-selector-current">
          <strong>{selectedProduct.name}</strong>
          <small>DEMO LABEL · {selectedProduct.id}</small>
        </span>
        <ChevronDown className="product-selector-chevron" size={16} />
      </button>
      {open && (
        <div className="product-selector-menu" role="listbox" aria-label="Demo product catalog">
          {products.map((product) => {
            const isSelected = product.id === selectedId;
            return (
              <button
                className={`product-selector-option ${isSelected ? "product-option-selected" : ""}`}
                key={product.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(product.id);
                  setOpen(false);
                }}
              >
                <ProductImage productId={product.id} size="small" />
                <span className="product-selector-current">
                  <strong>{product.name}</strong>
                  <small>DEMO LABEL · {product.id}</small>
                </span>
                {isSelected && <Check size={16} className="product-option-check" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ProductCatalogCard({ productId, detail, children }) {
  const product = getProduct(productId);
  return (
    <article className="catalog-product-card">
      <ProductImage productId={productId} size="large" />
      <div className="catalog-product-copy">
        <strong>{product.name}</strong>
        <span>DEMO LABEL · {product.id}</span>
        {detail && <small>{detail}</small>}
      </div>
      {children && <div className="catalog-product-footer">{children}</div>}
    </article>
  );
}
