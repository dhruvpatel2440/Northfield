import type { Product } from "@/lib/mock/types";
import { ArtCover } from "./ArtCover";
export function ProductArtwork({ product }: { product: Product }) {
  return product.thumbnail ? (
    <img
      src={product.thumbnail}
      alt={product.name + " cover preview"}
      className="h-full w-full object-cover"
      loading="lazy"
      decoding="async"
    />
  ) : (
    <ArtCover
      title={product.name}
      motif={product.motif}
      palette={product.palette}
    />
  );
}
