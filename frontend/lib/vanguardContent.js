/** Vanguard V8.0 standard chassis — archivos/VANGUARD TRIKE DESCRIPTION ITEMS AND PRICE.docx */

export const VANGUARD_BASE_PRICE = 5950.25

/** Old flat filenames / placeholder renders — never use in UI. */
export const EXCLUDED_VANGUARD_IMAGES = new Set([
  '/images/1vanguard.png',
  '/images/paramotor_trike_ejemplo.PNG',
  '/images/nomadic/1.jpg',
  '/images/nomadic1.png',
])

const LEGACY_VANGUARD_BASENAMES = new Set([
  '1vanguard.png',
  'paramotor_trike_ejemplo.png',
  'nomadic1.png',
])

export function isLegacyVanguardImage(url) {
  if (!url || typeof url !== 'string') return true
  const trimmed = url.trim().split('?')[0]
  if (EXCLUDED_VANGUARD_IMAGES.has(trimmed)) return true
  const basename = trimmed.split('/').pop()?.toLowerCase() || ''
  if (LEGACY_VANGUARD_BASENAMES.has(basename)) return true
  if (/^\d+vanguard\.png$/i.test(basename)) return true
  return false
}

/** Real product gallery (photos 1–10 on disk under /images/vanguard/). */
export const VANGUARD_GALLERY = Array.from({ length: 10 }, (_, i) => ({
  src: `/images/vanguard/${i + 1}.png`,
  alt: `Vanguard V8.0 ${i + 1}`,
}))

/** Max gallery slots per frame color — files live under colors/{red|blue|purple}/ from Drive import. */
export const VANGUARD_COLOR_GALLERY_SLOTS = {
  'candy-red-white': 3,
  'candy-purple-white': 3,
  'candy-blue-white': 3,
}

const VANGUARD_COLOR_SLUG = {
  'candy-red-white': 'red',
  'candy-blue-white': 'blue',
  'candy-purple-white': 'purple',
}

export function vanguardColorGalleryPaths(colorId) {
  const slug = VANGUARD_COLOR_SLUG[colorId]
  const slots = VANGUARD_COLOR_GALLERY_SLOTS[colorId] ?? 0
  if (!slug || !slots) return []
  return Array.from({ length: slots }, (_, index) =>
    `/images/vanguard/colors/${slug}/${slug}-${index + 1}.png`,
  )
}

/** First frame in Vanguard configurador (default red candy, step 0). */
export const VANGUARD_CONFIGURATOR_PRIMARY =
  vanguardColorGalleryPaths('candy-red-white')[0] || '/images/vanguard/colors/red/red-1.png'

/** Product page hero and configurador fallback — same as configurador first photo. */
export const VANGUARD_HERO_IMAGE = VANGUARD_CONFIGURATOR_PRIMARY

/** Cards / paratrikes listing — compressed from configurador primary for faster load. */
export const VANGUARD_LISTING_IMAGE = '/images/vanguard/listing.jpg'

/** Single product photo for trike listing and detail pages (no full gallery). */
export const VANGUARD_PRODUCT_GALLERY = [
  { src: VANGUARD_CONFIGURATOR_PRIMARY, alt: 'Vanguard V8.0' },
]

export const VANGUARD_GALLERY_URLS = VANGUARD_GALLERY.map((item) => item.src)

export function filterVanguardImages(urls = []) {
  return (urls || []).filter((url) => url && !isLegacyVanguardImage(url))
}

export function pickVanguardImage(urls = [], fallback = VANGUARD_HERO_IMAGE) {
  return filterVanguardImages(urls)[0] || fallback
}

/** Gallery grid — foto 3 primero (cara del producto), resto sin cambiar orden relativo. */
export const VANGUARD_GALLERY_ORDERED = [
  VANGUARD_GALLERY[2],
  ...VANGUARD_GALLERY.filter((_, index) => index !== 2),
]

export const VANGUARD_CHASSIS_SUMMARY = {
  model: 'Vanguard V8.0',
  subtitle: 'Basic Style — No Engine, No Propeller & No Accessories',
  description:
    'Unique trike with three interchangeable pilot baskets or flight modes — Commercial, Adventure, and Reportage — making your trike a three-in-one. Adjustable center of gravity in flight lets you deploy a parachutist and shift from tandem to single mid-flight, so you can continue flying solo and land safely. Designed for versatility and safety that protect pilot and passenger.',
}

export const VANGUARD_INCLUDED = [
  {
    icon: 'Package',
    title: 'Chassis with Active Suspension',
    description:
      'Versatile chassis in any color or flying style — Commercial, Dynamic, Adventure, or Reportage. Pilot sits above the frame for excellent visibility. Includes SSS seat swap, active S.A. shock absorbers, and interchangeable mission pods.',
  },
  {
    icon: 'Fuel',
    title: '17-Gallon Fuel Tank',
    description:
      '3 mm UV- and gasoline-resistant plastic tank with ergonomic seat-shaped design that keeps the center of gravity fixed as fuel is consumed. Analog sight gauge in liters with 8 L (≈1 hour) reserve.',
  },
  {
    icon: 'Users',
    title: 'Two Harnesses',
    description:
      'Pilot and passenger harnesses built for long flights. Passenger travels in a fetal position for passive protection. Pilot harness provides enhanced visibility, instrument access, and CamelBak hydration. Single certified Cobra buckle for emergency exit.',
  },
  {
    icon: 'Link',
    title: 'Main Straps',
    description:
      '2-inch main harness with a 4-turn loop to quadruple strength. Two carabiner positions: below the gravity control system for lower, more accessible controls — or above for the standard industry layout.',
  },
  {
    icon: 'Gauge',
    title: 'Hand Throttle',
    description:
      'Long-lever manual throttle to reduce hand strain on dual-carburetor engines. Includes kill switch; recommended to add the engine electrical kit for dual-ignition setups.',
  },
  {
    icon: 'Settings',
    title: 'Engine Mount',
    description:
      'Exclusive multi-engine mount for Rotax 503, Rotax 582, Hirth 35 series, or Simonini Victor 2. Three layers of anti-vibration: raised aluminum plates, support bushings, and independent engine band on nylon bushings.',
  },
]

export const VANGUARD_ENGINES = [
  {
    name: 'Rotax 912',
    power: '80 HP',
    description: 'The Rotax 912 UL|A|F is an 80-horsepower (59.6 kW), four-cylinder, four-stroke aircraft piston engine featuring a hybrid liquid/air-cooling system, integrated reduction gearbox, and dual electronic ignition. The designation covers uncertified and specific airworthiness-certified variants used widely in light sport and experimental aviation.',
  },
  {
    name: 'Simonini Victor 2 Super',
    power: '112 HP',
    description: 'A powerful, very reliable and lightweight two-stroke engine weighing 52 kg with an excellent TBO of 1200 hours. Its great power means it is not necessary to run the engine at high RPMs. Its static thrust reaches 160 kg, which makes it very impressive.',
  },
  {
    name: 'RMZ500',
    power: '',
    description: 'The RMZ500 (Rotax 503 clone) is a 497 cc, two-stroke, twin-cylinder, air-cooled aircraft engine built in Russia. It serves as a direct, compatible clone of the classic, out-of-production Rotax 503, producing roughly 50 to 52 horsepower at 6,000 rpm and weighing about 34 kg (75 lbs). Note: the factory in Russia may not produce it again due to the war — please confirm availability with Wing Concept.',
  },
  {
    name: 'Vanguard EFI w/ reduction',
    power: '70 HP',
    description: '70 HP EFI engine with reduction drive for smooth, efficient operation on short runways.',
  },
  {
    name: 'Hirth 3503',
    power: '70 HP',
    description: 'The 35 Series liquid-cooled two-stroke engines offer the maximum power-to-weight ratios available in the 70-horsepower market — an ideal choice for light and ultralight aviation, hovercraft, gyro and helicopters, and all applications where weight could be an issue. Time between overhauls of 1000 hours at 75% power.',
  },
]
