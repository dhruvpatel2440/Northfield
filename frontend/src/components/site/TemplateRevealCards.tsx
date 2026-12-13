import HoverRevealCards from "@/components/ui/cards";
import { ArtCover } from "./ArtCover";
import { formatInr } from "@/lib/mock/adapter";
import type { Product } from "@/lib/mock/types";
import { useCatalog } from "@/lib/use-catalog";

export function TemplateRevealCards({ products }: { products: Product[] }) {
  const { catalog } = useCatalog();
  const visible = products.filter(product => !catalog || catalog.some(item => item.slug === product.slug)).map(product => ({ ...product, priceInr: (catalog?.find(item => item.slug === product.slug)?.price_paise ?? product.priceInr * 100) / 100 }));
  return <HoverRevealCards className="template-reveal market-reveal" items={visible.map((product) => ({
    id: product.slug,
    title: product.name,
    subtitle: `${product.count} templates · ${formatInr(product.priceInr)}`,
    href: `/market/${product.slug}`,
    artwork: <ArtCover title={product.name} palette={product.palette} motif={product.motif} />,
  }))} />;
}
