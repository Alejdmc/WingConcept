/**
 * Contenido de las páginas de detalle de los trikes (/paratrike/nomadic y /paratrike/vanguard).
 *
 * Lo que se edita en Admin → Trike pages se guarda en el producto:
 *   - nombre / descripcion             → título y texto principal del hero
 *   - contenido_extra.tagline, philosophy, features, engines_list, specs, gallery
 *   - contenido_extra.page             → resto de textos, botones, foto del hero, secciones
 * Lo que no se haya editado sale de los valores por defecto de este archivo, así que
 * el admin muestra siempre exactamente lo que ve el público.
 */
import {
  NOMADIC_CHASSIS_SUMMARY,
  NOMADIC_ENGINES,
  NOMADIC_HERO_IMAGE,
  NOMADIC_INCLUDED,
  NOMADIC_SPECS,
} from './nomadicContent'
import {
  VANGUARD_CHASSIS_SUMMARY,
  VANGUARD_ENGINES,
  VANGUARD_HERO_IMAGE,
  VANGUARD_INCLUDED,
} from './vanguardContent'
import { mergeEngineList, mergeFeatureList, pickText } from './contentUtils'
import { resolveNomadicGallery, resolveVanguardHero } from './productImages'

export const TRIKE_ICON_NAMES = [
  'Package', 'Zap', 'Shield', 'Gauge', 'Fuel', 'Users', 'Link', 'Settings', 'Truck',
  'Backpack', 'Wind', 'Feather', 'Check',
]

const NOMADIC_FEATURES = [
  {
    icon: 'Zap',
    title: 'Adventure & Remote Exploration',
    desc: 'Large tundra tires for smooth rides over rough terrain and trouble-free takeoffs and landings on challenging ground.',
  },
  {
    icon: 'Shield',
    title: 'Tandem-to-Single In Flight',
    desc: 'In-flight adjustable attachment points allow parachutist deployment and better weight distribution from tandem to single configuration.',
  },
  {
    icon: 'Gauge',
    title: '45 kg Dry Chassis',
    desc: 'Laser-cut stainless steel — incredibly strong yet lightweight, with a 4-ton resistance wire and gravity adjustment system.',
  },
  {
    icon: 'Shield',
    title: 'Front Disc Brake',
    desc: 'Added front disc brake for greater safety — no complicated maneuvers required to stop.',
  },
  {
    icon: 'Users',
    title: 'Pilot Above Passenger',
    desc: 'Pilot sits several inches above the passenger for better visibility and easier landings. Harness designed for safety and freedom of movement.',
  },
  {
    icon: 'Package',
    title: 'Multi-Engine Compatible',
    desc: 'Compatible with Vittorazi Cosmos 300, Polini Thor 303/260/202, Zeus 300, Simonini Victor One 54 HP, and more via interchangeable motor mounts.',
  },
  {
    icon: 'Truck',
    title: 'Easy Transport',
    desc: 'Telescopic rear axles fit in a pickup truck. Matching-icon assembly system makes field setup a breeze.',
  },
]

const VANGUARD_FEATURES = [
  {
    icon: 'Zap',
    title: 'In-Flight Movable Center of Gravity',
    desc: 'Adjust the center of gravity while in the air. Perfect for tandem paragliding with precise transition from Tandem to Single configuration during flight.',
  },
  {
    icon: 'Shield',
    title: 'SSS (Seat Swap System)',
    desc: 'Easy removal of passenger seat with passive safety through suspended seat system rather than rigid attachment.',
  },
  {
    icon: 'Gauge',
    title: 'ECMB (Electrical Maintenance Box)',
    desc: 'Centralized electrical management with simple component inspection and flexible accessory integration.',
  },
  {
    icon: 'Shield',
    title: 'S.A. Shock Absorber (Active Suspension)',
    desc: '1200N resistance per unit. Only 350g each. Safe takeoffs on unprepared terrain and short runways.',
  },
  {
    icon: 'Package',
    title: 'Interchangeable Mission Pod',
    desc: 'Swap the passenger basket to match the mission: Commercial for tandem flights and rental fleets, Adventure for backcountry exploration, or Reportage for aerial photography and filming — all on the same airframe.',
  },
  {
    icon: 'Truck',
    title: 'Tool-Free Field Disassembly',
    desc: 'Breaks down quickly for effortless ground transport — no trailer required. The compact footprint is engineered to load straight into the bed of a pickup truck.',
  },
  {
    icon: 'Fuel',
    title: 'Onboard Fuel Gauge & Dual USB Charging',
    desc: 'Every trike ships with an integrated fuel gauge and dual USB charging ports, keeping the pilot informed and devices powered throughout the flight.',
  },
  {
    icon: 'Backpack',
    title: 'Passenger Backrest Instrument & Hydration Pocket',
    desc: 'The passenger seat backrest doubles as an instrument holder and carries a dedicated Camel Back pocket, keeping the pilot informed and hydrated, plus side pockets and retention straps for the communication radio.',
  },
  {
    icon: 'Wind',
    title: 'Low-Drag Propeller Protection Mesh',
    desc: 'The only trike in the world with a low propeller guard mesh that shields against sand and small stones kicked up by the wheels, while its dynamic design still allows full airflow to the propeller without adding drag.',
  },
  {
    icon: 'Feather',
    title: 'Ultra-Light Airframe',
    desc: 'The bare structure — fully instrumented, without engine or propeller — weighs just 60 kg (132 lb), delivering an exceptional power-to-weight ratio.',
  },
]

const VANGUARD_SPECS = {
  'Orientation': 'Tandem flight & short runway operations',
  'Development Year': '2020',
  'Chassis Type': 'Lightweight & Durable',
  'Suspension': 'Active (S.A. System)',
  'Safety': 'Passive seat suspension',
}

const INCLUDED_NOTE_SUFFIX = '. All characteristics below are included by default in every basic trike.'

export const TRIKE_PAGES = {
  'nomadic-trike': {
    key: 'nomadic',
    label: 'Nomadic Trike',
    path: '/paratrike/nomadic',
    hasGallery: true,
    hasMission: false,
    defaults: {
      name: 'Nomadic Trike',
      description: NOMADIC_CHASSIS_SUMMARY.description,
      tagline: NOMADIC_CHASSIS_SUMMARY.tagline,
      philosophy: 'Go Further, Land Anywhere',
      brand: 'Wing Concept',
      year: 2026,
      heroImage: NOMADIC_HERO_IMAGE,
      page: {
        eyebrow: '',
        philosophy_label: 'Philosophy',
        buttons: [
          { label: 'Customize Now', href: '/paratrike/nomadic/configurador' },
          { label: "What's Included", href: '#included' },
        ],
        included_eyebrow: 'Standard Chassis Package',
        included_title: "What's Included",
        included_note: NOMADIC_CHASSIS_SUMMARY.subtitle + INCLUDED_NOTE_SUFFIX,
        included_items: NOMADIC_INCLUDED,
        build_eyebrow: 'Configure Your Build',
        build_title: 'Add engine, propeller & accessories in the configurator',
        build_button: { label: 'Open Configurator', href: '/paratrike/nomadic/configurador' },
        features_title: 'Why Nomadic?',
        gallery_eyebrow: 'Nomadic Trike',
        gallery_title: 'Photo Gallery',
        engines_title: 'Compatible Engines',
        engines_subtitle: 'Multi-engine mount supports the following powerplants',
        specs_title: 'Specifications',
        mission_title: '',
        mission_text: '',
        cta_title: 'Ready to Go Further?',
        cta_text: 'Configure your Nomadic Trike and start planning your next expedition.',
        cta_button: { label: 'Build Your Nomadic', href: '/paratrike/nomadic/configurador' },
      },
      features: NOMADIC_FEATURES,
      engines: NOMADIC_ENGINES,
      specs: NOMADIC_SPECS,
    },
  },
  'vanguard-v8': {
    key: 'vanguard',
    label: 'Vanguard V8.0',
    path: '/paratrike/vanguard',
    hasGallery: false,
    hasMission: true,
    defaults: {
      name: 'Vanguard V8.0',
      description:
        'Developed in collaboration with pilots and engineers using state-of-the-art software, the Vanguard V8.0 is the benchmark in high-performance trikes. Unique trike with three interchangeable flight modes — Commercial, Adventure, and Reportage — plus adjustable center of gravity in flight.',
      tagline: 'The Ultimate High-Performance Trike',
      philosophy: 'Passion, Science, and Freedom',
      brand: 'Wing Concept',
      year: 2020,
      heroImage: VANGUARD_HERO_IMAGE,
      page: {
        eyebrow: 'Premium Trike',
        philosophy_label: 'Philosophy',
        buttons: [
          { label: 'Customize Now', href: '/paratrike/vanguard/configuration' },
          { label: "What's Included", href: '#included' },
          { label: 'View Specs', href: '#specs' },
        ],
        included_eyebrow: 'Standard Chassis Package',
        included_title: "What's Included",
        included_note: VANGUARD_CHASSIS_SUMMARY.subtitle + INCLUDED_NOTE_SUFFIX,
        included_items: VANGUARD_INCLUDED,
        build_eyebrow: 'Configure Your Build',
        build_title: 'Add engine, propeller & accessories in the configurator',
        build_button: { label: 'Open Configurator', href: '/paratrike/vanguard/configuration' },
        features_title: 'Key Innovations',
        gallery_eyebrow: '',
        gallery_title: '',
        engines_title: 'Compatible Engines',
        engines_subtitle: '',
        specs_title: 'Technical Specifications',
        mission_title: 'Built for Every Mission',
        mission_text:
          'Wing Concept engineers every trike to perform across the full spectrum of flight: tandem instruction, drop-back skydive support, cross-country expeditions, aerobatics, aerial advertising, commercial operations, and long-range touring — or anything else a pilot can imagine. Gravity and the sky are no longer the limit.',
        cta_title: 'Ready to Customize?',
        cta_text: '',
        cta_button: { label: 'Start Customizing', href: '/paratrike/vanguard/configuration' },
      },
      features: VANGUARD_FEATURES,
      engines: VANGUARD_ENGINES,
      specs: VANGUARD_SPECS,
    },
  },
}

/** Solo enlaces seguros: rutas del sitio, anclas, http(s), mailto y tel. */
export function safeHref(href, fallback = '#') {
  const value = typeof href === 'string' ? href.trim() : ''
  if (!value) return fallback
  if (value.startsWith('/') && !value.startsWith('//')) return value
  if (value.startsWith('#')) return value
  if (/^(https?:\/\/|mailto:|tel:)/i.test(value)) return value
  return fallback
}

/** true si el enlace sale a otra web (se abre con <a> en vez de <Link>). */
export function isExternalHref(href) {
  return /^(https?:\/\/|mailto:|tel:)/i.test(href || '')
}

function pickButton(saved, fallback) {
  const s = saved && typeof saved === 'object' ? saved : {}
  return {
    label: pickText(s.label, fallback?.label || ''),
    href: safeHref(s.href, fallback?.href || '#'),
  }
}

function cleanList(list, keys) {
  if (!Array.isArray(list)) return []
  return list
    .filter((item) => item && typeof item === 'object')
    .map((item) => Object.fromEntries(keys.map((k) => [k, typeof item[k] === 'string' ? item[k] : item[k] ?? ''])))
    .filter((item) => keys.some((k) => String(item[k] || '').trim()))
}

function heroImageFor(slug, extra, page, fallback) {
  const custom = typeof page.hero_image === 'string' ? page.hero_image.trim() : ''
  if (custom) return custom
  if (slug === 'nomadic-trike') return resolveNomadicGallery(extra)[0]?.src || fallback
  if (slug === 'vanguard-v8') return resolveVanguardHero(extra) || fallback
  return fallback
}

/**
 * Contenido final de la página: lo guardado en el admin y, donde no haya nada,
 * los valores por defecto. `product` es la respuesta de la API (o null).
 */
export function resolveTrikePage(slug, product = null) {
  const config = TRIKE_PAGES[slug]
  if (!config) return null
  const d = config.defaults
  const extra = product?.contenido_extra || {}
  const page = extra.page && typeof extra.page === 'object' ? extra.page : {}

  const brand = pickText(extra.brand, d.brand)
  const year = extra.year || d.year
  const defaultEyebrow = d.page.eyebrow || `${brand} — ${d.name} · ${year}`

  const savedButtons = Array.isArray(page.buttons) ? page.buttons : null
  const buttons = savedButtons
    ? savedButtons
      .map((b, i) => pickButton(b, d.page.buttons[i]))
      .filter((b) => b.label)
    : d.page.buttons.map((b) => ({ ...b }))

  const includedItems = cleanList(page.included_items, ['icon', 'title', 'description'])
  const specs = extra.specs && typeof extra.specs === 'object' && Object.keys(extra.specs).length
    ? extra.specs
    : d.specs

  return {
    slug,
    config,
    name: pickText(product?.nombre, d.name),
    description: pickText(product?.descripcion, d.description),
    tagline: pickText(extra.tagline, d.tagline),
    philosophy: pickText(extra.philosophy, d.philosophy),
    eyebrow: pickText(page.eyebrow, defaultEyebrow),
    heroImage: heroImageFor(slug, extra, page, d.heroImage),
    customHeroImage: typeof page.hero_image === 'string' ? page.hero_image.trim() : '',
    philosophyLabel: pickText(page.philosophy_label, d.page.philosophy_label),
    buttons,
    includedEyebrow: pickText(page.included_eyebrow, d.page.included_eyebrow),
    includedTitle: pickText(page.included_title, d.page.included_title),
    includedNote: pickText(page.included_note, d.page.included_note),
    includedItems: includedItems.length ? includedItems : d.page.included_items,
    buildEyebrow: pickText(page.build_eyebrow, d.page.build_eyebrow),
    buildTitle: pickText(page.build_title, d.page.build_title),
    buildButton: pickButton(page.build_button, d.page.build_button),
    featuresTitle: pickText(page.features_title, d.page.features_title),
    features: mergeFeatureList(extra.features, d.features),
    galleryEyebrow: pickText(page.gallery_eyebrow, d.page.gallery_eyebrow),
    galleryTitle: pickText(page.gallery_title, d.page.gallery_title),
    gallery: slug === 'nomadic-trike' ? resolveNomadicGallery(extra) : [],
    enginesTitle: pickText(page.engines_title, d.page.engines_title),
    enginesSubtitle: pickText(page.engines_subtitle, d.page.engines_subtitle),
    engines: mergeEngineList(extra.engines_list, d.engines),
    specsTitle: pickText(page.specs_title, d.page.specs_title),
    specs,
    missionTitle: pickText(page.mission_title, d.page.mission_title),
    missionText: pickText(page.mission_text, d.page.mission_text),
    ctaTitle: pickText(page.cta_title, d.page.cta_title),
    ctaText: pickText(page.cta_text, d.page.cta_text),
    ctaButton: pickButton(page.cta_button, d.page.cta_button),
  }
}
