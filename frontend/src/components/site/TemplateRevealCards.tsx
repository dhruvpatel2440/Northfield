import HoverRevealCards from "@/components/ui/cards";
import { ProductArtwork } from "./ProductArtwork";
import { productPresentation } from "@/lib/template-products";
import { formatInr } from "@/lib/mock/adapter";
import type { Product } from "@/lib/mock/types";
import { useCatalog } from "@/lib/use-catalog";

export function TemplateRevealCards({ products, onSelect }: { products: Product[]; onSelect?: (slug: string) => void }) {
  const { catalog } = useCatalog();
  const visible = catalog ? products.flatMap(product=>{ const current=catalog.find(item=>item.slug===product.slug); return current ? [productPresentation(current)] : []; }) : products;
  return <HoverRevealCards className="template-reveal market-reveal" items={visible.map((product) => ({
    id: product.slug,
    title: product.name,
    subtitle: `${product.count} templates · ${formatInr(product.priceInr)}`,
    href: `/market/${product.slug}`,
    onSelect: onSelect ? () => onSelect(product.slug) : undefined,
    artwork: <ProductArtwork product={product} />,
  }))} />;
}
