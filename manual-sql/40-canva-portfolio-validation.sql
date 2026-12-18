-- Read-only public portfolio check.
select
  count(*) filter (where published and slug in ('canva-college-events','canva-customer-creatives','canva-shop-festival','canva-special-projects')) as canva_published,
  coalesce(array_agg(slug order by slug) filter (where published and slug in ('ember-and-oat-cafe-menu','rowan-supply-retail-catalogue','form-studio-inquiry-site','monsoon-sound-festival-posters','kettle-house-cafe-identity')), '{}') as remaining_sample_slugs
from northfield_private.studio_portfolio;
