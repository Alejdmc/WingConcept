/** Homepage featured cards — copy aligned to product PDFs, uniform length. */

import { NOMADIC_HERO_IMAGE, NOMADIC_PRICE_LABEL } from './nomadicContent'
import { VANGUARD_LISTING_IMAGE } from './vanguardContent'
import {
  DISRUPTOR_PARAMOTOR_BASE_PRICE,
  DISRUPTOR_PARAMOTOR_HERO,
} from './disruptorParamotorContent'
import { PARAMOTOR_HREFS, PARATRIKE_HREFS } from './cmsLabels'
import { resolveProductImage } from './productImages'

export const FEATURED_EXCLUDED_SLUGS = ['i-pro', 'disruptor-trike', 'paramotor-trike', 'disruptor']

export const FEATURED_ORDER = ['vanguard-v8', 'nomadic-trike', 'disruptor-paramotor']

/**
 * Posición en el home: la elegida con las flechas en Admin → Featured products
 * (contenido_extra.home_order); si nunca se ordenó, el orden fijo de FEATURED_ORDER.
 */
export function featuredRank(product) {
  const order = product?.contenido_extra?.home_order
  if (typeof order === 'number' && Number.isFinite(order)) return order
  const i = FEATURED_ORDER.indexOf(product?.slug)
  return 1000 + (i === -1 ? FEATURED_ORDER.length : i)
}

/** Tagline under title — keep ~2 lines at card width (line-clamp-2). */
export const FEATURED_CATALOG = {
  'vanguard-v8': {
    slug: 'vanguard-v8',
    name: 'Vanguard V8.0',
    image: VANGUARD_LISTING_IMAGE,
    price: '$5,950.25',
    desc: 'High-performance trike for precision flying, tandem ops, and serious adventure.',
    specs: 'Premium aluminum chassis | Advanced aerodynamics',
    badge: 'Performance',
    href: PARATRIKE_HREFS['vanguard-v8'],
  },
  'nomadic-trike': {
    slug: 'nomadic-trike',
    name: 'Nomadic Trike',
    image: NOMADIC_HERO_IMAGE,
    price: NOMADIC_PRICE_LABEL,
    desc: 'Rugged expedition trike built for off-grid terrain and extreme conditions.',
    specs: 'Stainless steel | All-terrain capability',
    badge: 'Expedition',
    href: PARATRIKE_HREFS['nomadic-trike'],
  },
  'disruptor-paramotor': {
    slug: 'disruptor-paramotor',
    name: 'Disruptor Paramotor',
    image: DISRUPTOR_PARAMOTOR_HERO,
    price: `$${DISRUPTOR_PARAMOTOR_BASE_PRICE.toLocaleString()}`,
    desc: 'The paramotor that evolves with you — in-flight CG correction and tilting arms.',
    specs: 'Gravity Control System | Integrated fuel tank',
    badge: 'Innovation',
    href: PARAMOTOR_HREFS['disruptor-paramotor'],
  },
}

export function buildFeaturedProduct(apiProduct, catalogEntry) {
  const slug = apiProduct?.slug
  // Productos destacados en el admin que no están en el catálogo fijo: tarjeta genérica
  const href = PARATRIKE_HREFS[slug] || PARAMOTOR_HREFS[slug]
  const base = catalogEntry || FEATURED_CATALOG[slug] || (apiProduct && href ? {
    slug,
    name: apiProduct.nombre,
    image: apiProduct.imagenes?.[0] || null,
    price: null,
    desc: apiProduct.contenido_extra?.listing?.description || apiProduct.descripcion_corta || '',
    specs: '',
    badge: null,
    href,
  } : null)
  if (!base) return null

  let price = base.price
  if (apiProduct?.slug === 'nomadic-trike') {
    price = NOMADIC_PRICE_LABEL
  } else if (typeof apiProduct?.precio_desde === 'number') {
    price = `$${apiProduct.precio_desde.toLocaleString(undefined, {
      minimumFractionDigits: apiProduct.precio_desde % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })}`
  }

  return {
    id: apiProduct?.id || base.slug,
    slug: base.slug,
    name: apiProduct?.nombre || apiProduct?.name || base.name,
    // La imagen de tarjeta subida en el admin manda; si no hay, la del catálogo
    image: apiProduct ? resolveProductImage(apiProduct, base.image) : base.image,
    price,
    desc: base.desc,
    specs: base.specs,
    badge: base.badge,
    href: base.href,
  }
}

/**
 * Tarjetas del home. Con datos de la API se muestran solo los productos marcados como
 * destacados en el admin (quitar "destacado" los saca del home). Sin API: catálogo fijo.
 */
export function mergeFeaturedProducts(apiItems = []) {
  if (!apiItems.length) {
    return FEATURED_ORDER.map((slug) => buildFeaturedProduct(null, FEATURED_CATALOG[slug])).filter(Boolean)
  }
  return apiItems
    .filter((p) => p.activo !== false && !FEATURED_EXCLUDED_SLUGS.includes(p.slug))
    .map((p, i) => ({ p, i }))
    .sort((a, b) => featuredRank(a.p) - featuredRank(b.p) || a.i - b.i)
    .map(({ p }) => buildFeaturedProduct(p, FEATURED_CATALOG[p.slug]))
    .filter(Boolean)
}
