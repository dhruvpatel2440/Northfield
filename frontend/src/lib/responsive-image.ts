const widths: Record<string, number> = {
  "ember-and-oat": 1440, "rowan-supply": 1440, "form-studio": 1536,
  monsoon: 1774, "monsoon-campaign": 1536, "form-film": 1672,
};

/** Keep the original available for large displays and enlarged previews. */
export function responsiveImage(src: string, sizes = "(max-width: 767px) 100vw, 60vw") {
  const name = src.match(/^\/media\/([^/]+)\.webp$/)?.[1];
  if (!name || !widths[name]) return {};
  return {
    srcSet: `/media/responsive/${name}-640.webp 640w, /media/responsive/${name}-960.webp 960w, ${src} ${widths[name]}w`,
    sizes,
  };
}
