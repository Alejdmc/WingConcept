import {
  NOMADIC_GALLERY,
  NOMADIC_HERO_IMAGE,
  isLegacyNomadicImage,
  pickNomadicImage,
} from './nomadicContent'
import {
  VANGUARD_GALLERY_URLS,
  VANGUARD_HERO_IMAGE,
  VANGUARD_LISTING_IMAGE,
  VANGUARD_PRODUCT_GALLERY,
  isLegacyVanguardImage,
} from './vanguardContent'

/** Prefer CMS gallery/listing images over legacy product.imagenes entries. */
export function resolveProductImage(product, fallback) {
  const extra = product?.contenido_extra || {}
  const listing = extra.listing || {}
  const slug = product?.slug

  // La imagen de tarjeta subida en el admin (listing.image) siempre manda
  // (subida a Storage = elegida a propósito; los filtros de renders viejos solo aplican a rutas locales)
  const cmsImage = typeof listing.image === 'string' ? listing.image.trim() : ''
  const isUpload = /^https?:\/\//i.test(cmsImage)
  if (cmsImage && (isUpload || (!isLegacyNomadicImage(cmsImage) && !isLegacyVanguardImage(cmsImage)))) {
    return cmsImage
  }

  if (slug === 'vanguard-v8') {
    return VANGUARD_LISTING_IMAGE
  }

  if (slug === 'disruptor-trike') {
    const hero = [listing.image, ...(extra.gallery || []), ...(product?.imagenes || [])].find(
      (url) => url && typeof url === 'string' && url.includes('/disruptor/'),
    )
    if (hero) return hero
    return fallback || '/images/disruptor/trike-1.jpg'
  }

  if (slug === 'nomadic-trike') {
    return NOMADIC_HERO_IMAGE
  }

  const fromListing = pickNomadicImage([listing.image].filter(Boolean), null)
  if (fromListing && !isLegacyVanguardImage(fromListing)) return fromListing

  const fromGallery = pickNomadicImage(extra.gallery, null)
  if (fromGallery && !isLegacyVanguardImage(fromGallery)) return fromGallery

  const fromImagenes = pickNomadicImage(product?.imagenes, null)
  if (fromImagenes && !isLegacyVanguardImage(fromImagenes)) return fromImagenes

  if (product?.image && !isLegacyNomadicImage(product.image) && !isLegacyVanguardImage(product.image)) {
    return product.image
  }
  return fallback || null
}

/** URLs válidas de la galería del admin: subidas (http) siempre; rutas locales sin renders viejos. */
function validGalleryUrls(urls) {
  return (Array.isArray(urls) ? urls : [])
    .filter((u) => typeof u === 'string' && u.trim())
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u) || (!isLegacyNomadicImage(u) && !isLegacyVanguardImage(u)))
}

function sameList(a, b) {
  return a.length === b.length && a.every((u, i) => u === b[i])
}

/**
 * Foto principal del Vanguard: la del configurador mientras la galería del admin sea la de fábrica;
 * si el admin la cambia, se usa su primera foto.
 */
export function resolveVanguardHero(extra) {
  const urls = validGalleryUrls(extra?.gallery)
  if (!urls.length || sameList(urls, VANGUARD_GALLERY_URLS)) return VANGUARD_HERO_IMAGE
  return urls[0]
}

export function resolveVanguardGallery(extra) {
  const hero = resolveVanguardHero(extra)
  return hero === VANGUARD_HERO_IMAGE ? VANGUARD_PRODUCT_GALLERY : [{ src: hero, alt: 'Vanguard V8.0' }]
}

/** Galería del Nomadic editada en el admin; si está vacía, las fotos 2–6 de fábrica. */
export function resolveNomadicGallery(extra) {
  const urls = validGalleryUrls(extra?.gallery)
  if (!urls.length) return NOMADIC_GALLERY
  return urls.map((src, i) => ({ src, alt: `Nomadic Trike ${i + 1}` }))
}
