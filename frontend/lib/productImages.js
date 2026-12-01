import {
  NOMADIC_GALLERY,
  NOMADIC_HERO_IMAGE,
  isLegacyNomadicImage,
  pickNomadicImage,
} from './nomadicContent'
import {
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

/** Single configurador photo — CMS gallery URLs are ignored on the product page. */
export function resolveVanguardGallery(_extra) {
  return VANGUARD_PRODUCT_GALLERY
}

/** Always use on-disk trike photos 2–6; CMS may still list the old paramotor render. */
export function resolveNomadicGallery(_extra) {
  return NOMADIC_GALLERY
}
