'use client'
import { useEffect, useState, useCallback, useRef } from 'react'
import { api } from '@/lib/api'
import { pickText, sleep } from '@/lib/contentUtils'
import { normalizeAccessoryId, resolveAccessoryImage, resolveAccessoryGallery } from '@/lib/accessoryImages'

import { HOMEPAGE_BLOCKS } from '@/lib/staticContent'
import { orderAccessoriesLike } from '@/lib/trikeConfiguratorAccessories'

const cache = new Map()
const MAX_ATTEMPTS = 1

const DEFAULT_BLOCKS_BY_SECTION = {
  homepage: HOMEPAGE_BLOCKS,
}

function readCache(key) {
  return cache.get(key)?.data ?? null
}

function writeCache(key, data) {
  cache.set(key, { data, ts: Date.now() })
}

export function useSiteBlocks(seccion = null) {
  const key = seccion || '__all__'
  const defaultBlocks = seccion ? (DEFAULT_BLOCKS_BY_SECTION[seccion] || {}) : {}
  const [blocks, setBlocks] = useState(() => readCache(key) || defaultBlocks)
  const [loading, setLoading] = useState(() => !cache.has(key))

  const get = useCallback((blockKey, fallback = '') => {
    return pickText(blocks[blockKey], fallback)
  }, [blocks])

  useEffect(() => {
    let cancelled = false
    const cached = readCache(key)

    const load = async (attempt = 0) => {
      try {
        const data = await api.cms.site(seccion)
        const b = data?.blocks || {}
        if (!cancelled) {
          writeCache(key, b)
          setBlocks(b)
          setLoading(false)
        }
      } catch {
        if (attempt + 1 < MAX_ATTEMPTS && !cancelled) {
          await sleep(400 * (attempt + 1))
          return load(attempt + 1)
        }
        if (!cancelled) {
          // Keep previous blocks / fallbacks — do not wipe on transient failure
          setLoading(false)
        }
      }
    }

    if (cached) {
      setBlocks(cached)
      setLoading(false)
      // Refetch en background solo si el caché tiene más de 5 minutos
      const entry = cache.get(key)
      if (entry && Date.now() - entry.ts < 5 * 60 * 1000) {
        return () => { cancelled = true }
      }
    }

    load()

    return () => { cancelled = true }
  }, [key, seccion])

  return { blocks, loading, get }
}

function sortNoOptionFirst(items, noId) {
  return [...(items || [])].sort((a, b) => {
    if (a.id === noId) return -1
    if (b.id === noId) return 1
    return 0
  })
}

function pickDefaultId(items, preferredId) {
  if ((items || []).some((item) => item.id === preferredId)) return preferredId
  return items?.[0]?.id ?? null
}

function normalizeConfigOptions(catalog, productoId, fallbackOptions) {
  const engines = sortNoOptionFirst(
    catalog.engines?.length
      ? catalog.engines.map((o) => mapEngine(o, fallbackOptions.engines))
      : fallbackOptions.engines,
    'no-engine',
  )
  const propellers = sortNoOptionFirst(
    catalog.propellers?.length
      ? catalog.propellers.map((o) => mapPropeller(o, fallbackOptions.propellers))
      : fallbackOptions.propellers,
    'no-propeller',
  )
  return {
    engines,
    chassisTypes: catalog.chassis_types?.length
      ? catalog.chassis_types.map((o) => mapChassis(o, fallbackOptions.chassisTypes))
      : fallbackOptions.chassisTypes,
    chassisFinishes: catalog.finishes?.length
      ? catalog.finishes.map((o) => mapFinish(o, fallbackOptions.chassisFinishes))
      : fallbackOptions.chassisFinishes,
    handThrottles: catalog.hand_throttles?.length
      ? catalog.hand_throttles.map((o) => mapHandThrottle(o, fallbackOptions.handThrottles))
      : fallbackOptions.handThrottles || [],
    propellers,
    colors: catalog.colors?.length ? catalog.colors.map(mapColor) : fallbackOptions.colors,
    accessories: catalog.accessories?.length
      ? orderAccessoriesLike(
        catalog.accessories.map((o) => mapAccessory(o, productoId, fallbackOptions.accessories)),
        fallbackOptions.accessories,
        normalizeAccessoryId,
      )
      : fallbackOptions.accessories,
  }
}

export function useConfigOptions(productoId, fallbackOptions) {
  const [options, setOptions] = useState(() => normalizeConfigOptions({}, productoId, fallbackOptions))
  const [basePrice, setBasePrice] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!productoId) {
      setOptions(normalizeConfigOptions({}, productoId, fallbackOptions))
      setLoading(false)
      return
    }
    let cancelled = false

    const load = async (attempt = 0) => {
      try {
        const catalog = await api.cms.configurador(productoId)
        if (cancelled || !catalog) return
        setBasePrice(catalog.base_chassis_price ?? null)
        setOptions(normalizeConfigOptions(catalog, productoId, fallbackOptions))
      } catch {
        if (attempt + 1 < MAX_ATTEMPTS && !cancelled) {
          await sleep(400 * (attempt + 1))
          return load(attempt + 1)
        }
        if (!cancelled) setOptions(normalizeConfigOptions({}, productoId, fallbackOptions))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => { cancelled = true }
  }, [productoId])

  const defaultSelections = {
    engineId: pickDefaultId(options.engines, 'no-engine'),
    propellerId: pickDefaultId(options.propellers, 'no-propeller'),
    chassisTypeId: options.chassisTypes?.[0]?.id ?? null,
    finishId: options.chassisFinishes?.[0]?.id ?? null,
    handThrottleId: pickDefaultId(options.handThrottles, 'no-throttle'),
  }

  return { options, basePrice, loading, defaultSelections }
}

/** Aplica selecciones por defecto una sola vez cuando el catálogo CMS termina de cargar. */
export function useApplyConfigDefaults(defaultSelections, loading, apply) {
  const applied = useRef(false)
  useEffect(() => {
    if (loading || applied.current) return
    apply(defaultSelections)
    applied.current = true
  }, [loading, defaultSelections, apply])
}

function resolveOptionImage(cmsImage, fallbackImage, conventionPath) {
  // Imagen subida desde el admin (Storage) manda
  if (typeof cmsImage === 'string' && /^https?:\/\//i.test(cmsImage.trim())) return cmsImage.trim()
  const pick = (src) => (typeof src === 'string' && src.startsWith('/images/') ? src.trim() : null)
  return pick(fallbackImage) || pick(cmsImage) || pick(conventionPath) || fallbackImage || cmsImage || null
}

function normalizeOptionGallery(o) {
  if (Array.isArray(o.gallery) && o.gallery.length) {
    return o.gallery.filter(Boolean).slice(0, 4)
  }
  return undefined
}

function withOptionalGallery(base, o) {
  const gallery = normalizeOptionGallery(o)
  return gallery ? { ...base, gallery } : base
}

function mapEngine(o, fallbackEngines = []) {
  const fb = (fallbackEngines || []).find((item) => item.id === o.id)
  const cmsDescription = typeof o.description === 'string' ? o.description.trim() : ''
  const image = resolveOptionImage(
    o.image,
    fb?.image,
    o.id ? `/images/engines/${String(o.id).toLowerCase()}.jpg` : null,
  )
  const mapped = withOptionalGallery({
    id: o.id,
    name: o.name,
    basePrice: o.basePrice ?? o.price ?? 0,
    image,
    power: o.power || fb?.power,
    infoUrl: o.infoUrl || fb?.infoUrl,
    priceTbd: Boolean(o.price_tbd || o.priceTbd || fb?.priceTbd),
    description: cmsDescription || fb?.description || '',
  }, o)
  if (mapped.gallery?.length) return mapped
  const staticGallery = galleryPathsForOption(o.id, image, null)
  if (staticGallery.length > 0) {
    return { ...mapped, gallery: staticGallery }
  }
  return mapped
}
function mapHandThrottle(o, fallbackHandThrottles = []) {
  const fb = (fallbackHandThrottles || []).find((item) => item.id === o.id)
  return withOptionalGallery({
    id: o.id,
    name: o.name,
    description: pickText(o.description, fb?.description),
    price: o.price ?? fb?.price ?? 0,
    infoUrl: o.infoUrl || fb?.infoUrl,
    image: resolveOptionImage(o.image, fb?.image, o.id ? `/images/disruptor/options/${o.id}-1.jpg` : null),
  }, o)
}
function mapChassis(o, fallbackChassis = []) {
  const fb = (fallbackChassis || []).find((item) => item.id === o.id)
  return withOptionalGallery({
    id: o.id,
    name: o.name,
    description: pickText(o.description, fb?.description),
    image: resolveOptionImage(o.image, fb?.image, o.id ? `/images/chassis/${o.id}.jpg` : null),
  }, o)
}
function mapFinish(o, fallbackFinishes = []) {
  const fb = (fallbackFinishes || []).find((item) => item.id === o.id)
  return withOptionalGallery({
    id: o.id,
    name: o.name,
    description: pickText(o.description, fb?.description),
    swatch: o.swatch || fb?.swatch,
    price: o.price ?? fb?.price ?? 0,
    infoUrl: o.infoUrl || o.url || fb?.infoUrl,
    image: resolveOptionImage(o.image, fb?.image, o.id ? `/images/disruptor/options/${o.id}-1.jpg` : null),
  }, o)
}
function mapPropeller(o, fallbackPropellers = []) {
  const fb = (fallbackPropellers || []).find((item) => item.id === o.id)
  const propId = o.id
  const defaultPath = propId ? `/images/propellers/${propId}.jpg` : null
  const mapped = withOptionalGallery({
    id: o.id,
    name: o.name,
    description: pickText(o.description, fb?.description),
    price: o.price ?? fb?.price ?? 0,
    infoUrl: o.infoUrl || o.url || fb?.infoUrl,
    image: resolveOptionImage(o.image, fb?.image, defaultPath),
  }, o)
  if (mapped.gallery?.length) return mapped
  const staticGallery = galleryPathsForOption(o.id, mapped.image, null)
  return staticGallery.length > 1 ? { ...mapped, gallery: staticGallery } : mapped
}
function mapColor(o) {
  return { id: o.id, name: o.name, hex: o.hex, price: o.price ?? 0, accent: o.accent }
}
function mapAccessory(o, productoId, fallbackAccessories = []) {
  const key = normalizeAccessoryId(o.id)
  const fallback = (fallbackAccessories || []).find(
    (item) => item.id === o.id || normalizeAccessoryId(item.id) === key,
  )
  const gallery = resolveAccessoryGallery(o.id, {
    cmsImage: o.image,
    cmsGallery: o.gallery,
    productoId,
    fallbackImage: fallback?.image,
  })
  return {
    id: o.id,
    name: o.name,
    price: o.price ?? fallback?.price ?? 0,
    priceTbd: Boolean(o.price_tbd || o.priceTbd || fallback?.priceTbd),
    description: pickText(o.description, fallback?.description),
    infoUrl: o.infoUrl || o.url || fallback?.infoUrl,
    image: gallery[0] || resolveAccessoryImage(o.id, o.image, productoId, fallback?.image),
    gallery,
  }
}

import { galleryPathsForOption } from '@/lib/configuratorImages'
import { formatConfigSummary, normalizeConfigForApi } from '@/lib/configSummary'

export { formatConfigSummary, normalizeConfigForApi }
