'use client'
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import Link from 'next/link'
import { ChevronDown, ArrowLeft, Check } from 'lucide-react'
import SafeImage from '@/components/ui/SafeImage'
import CmsLink from '@/components/ui/CmsLink'
import Gallery from '@/components/sections/Gallery'
import { api } from '@/lib/api'
import { FALLBACK_IMAGES } from '@/lib/imageDefaults'
import { NOMADIC_BASE_PRICE, NOMADIC_GALLERY } from '@/lib/nomadicContent'
import { resolveTrikePage } from '@/lib/trikePageContent'
import { trikeIcon } from '@/lib/trikeIcons'

const BUTTON_STYLES = [
  'inline-flex items-center justify-center gap-3 bg-brand text-white px-8 py-4 rounded-lg font-bold uppercase tracking-widest hover:bg-brand/90 transition',
  'inline-flex items-center justify-center border-2 border-brand text-brand px-8 py-4 rounded-lg font-bold uppercase tracking-widest hover:bg-brand hover:text-white transition',
  'inline-flex items-center justify-center border-2 border-borderline text-ink px-8 py-4 rounded-lg font-bold uppercase tracking-widest hover:border-brand hover:text-brand transition',
]

export default function NomadicPage() {
  // Textos, botones y fotos editables en Admin → Trike pages
  const [nomadic, setNomadic] = useState(() => resolveTrikePage('nomadic-trike'))

  useEffect(() => {
    api.productos.obtener('nomadic-trike')
      .then((p) => setNomadic(resolveTrikePage('nomadic-trike', p)))
      .catch(() => {})
  }, [])

  const galleryItems = nomadic.gallery?.length ? nomadic.gallery : NOMADIC_GALLERY
  const includedItems = nomadic.includedItems

  return (
    <div className="min-h-screen bg-white">
      <div className="sticky-below-nav bg-white border-b border-borderline py-4 sm:py-6 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <Link
            href="/paratrike"
            className="group inline-flex items-center gap-2 pl-2 pr-4 py-2 rounded-full border border-borderline bg-white text-ink text-sm font-bold uppercase tracking-wide hover:border-brand hover:text-brand hover:bg-brand-soft transition-all">
            <span className="flex items-center justify-center w-7 h-7 rounded-full bg-bg2 group-hover:bg-brand transition-colors">
              <ArrowLeft className="w-4 h-4 text-ink2 group-hover:text-white group-hover:-translate-x-0.5 transition-all" />
            </span>
            Back to Selection
          </Link>
        </div>
      </div>

      {/* Hero */}
      <section className="relative min-h-screen bg-gradient-to-b from-bg2 to-white pt-20">
        <div className="max-w-7xl mx-auto px-6 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <motion.div
              initial={{ opacity: 0, x: -50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8 }}
              className="space-y-8">
              <div>
                <p className="text-brand font-bold uppercase tracking-widest text-sm mb-4">
                  {nomadic.eyebrow}
                </p>
                <h1 className="text-4xl sm:text-6xl md:text-7xl font-black uppercase text-ink leading-tight mb-4">
                  {nomadic.name}
                </h1>
                <div className="h-2 w-24 bg-brand" />
              </div>

              <p className="text-xl sm:text-2xl md:text-3xl font-black text-ink italic">{nomadic.tagline}</p>
              <p className="text-lg text-ink leading-relaxed">{nomadic.description}</p>

              <div className="bg-brand-soft border-2 border-brand rounded-xl p-6">
                <p className="text-brand font-bold uppercase tracking-widest text-sm mb-2">{nomadic.philosophyLabel}</p>
                <p className="text-3xl font-black text-brand">{nomadic.philosophy}</p>
              </div>

              {nomadic.buttons.length > 0 && (
                <div className="flex flex-col sm:flex-row sm:flex-wrap gap-4">
                  {nomadic.buttons.map((button, i) => (
                    <CmsLink key={`${button.href}-${i}`} href={button.href} className={BUTTON_STYLES[Math.min(i, BUTTON_STYLES.length - 1)]}>
                      {button.label}
                      {i === 0 && <ChevronDown className="w-4 h-4 rotate-180" />}
                    </CmsLink>
                  ))}
                </div>
              )}
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8 }}
              className="relative aspect-square rounded-2xl overflow-hidden shadow-2xl">
              <SafeImage
                src={nomadic.heroImage}
                alt={nomadic.name}
                fill
                className="object-cover"
                priority
                fallbackSrc={FALLBACK_IMAGES.product}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
            </motion.div>
          </div>
        </div>
      </section>

      {/* What's Included — standard chassis package */}
      <section id="included" className="py-24 px-6 bg-white border-t border-borderline">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-center mb-16">
            <p className="text-brand font-bold uppercase tracking-[0.3em] text-sm mb-4">{nomadic.includedEyebrow}</p>
            <h2 className="text-3xl sm:text-5xl font-black uppercase text-ink mb-4">{nomadic.includedTitle}</h2>
            <div className="h-1 w-16 bg-brand mx-auto mb-8" />
            <p className="text-4xl sm:text-5xl font-black text-brand">
              ${Number(NOMADIC_BASE_PRICE).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              <span className="text-xl text-ink2 font-bold ml-2">USD</span>
            </p>
            <p className="text-ink2 mt-4 max-w-2xl mx-auto text-lg">
              {nomadic.includedNote}
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
            {includedItems.map((item, i) => {
              const IconComponent = trikeIcon(item.icon)
              return (
                <motion.div
                  key={`${item.title}-${i}`}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.08 }}
                  className="bg-bg2 rounded-2xl border border-borderline p-8 hover:border-brand hover:shadow-lg transition-all">
                  <div className="flex items-start gap-5">
                    <div className="w-14 h-14 shrink-0 bg-brand-soft rounded-xl flex items-center justify-center">
                      <IconComponent className="w-7 h-7 text-brand" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <Check className="w-4 h-4 text-brand shrink-0" />
                        <h3 className="text-xl font-black text-ink uppercase tracking-wide">{item.title}</h3>
                      </div>
                      <p className="text-ink2 leading-relaxed text-sm">{item.description}</p>
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-r from-brand to-brand/85 rounded-2xl p-8 sm:p-12 text-white text-center">
            <p className="text-sm font-bold uppercase tracking-[0.25em] text-white/80 mb-3">{nomadic.buildEyebrow}</p>
            <p className="text-xl sm:text-2xl font-black uppercase mb-6">
              {nomadic.buildTitle}
            </p>
            {nomadic.buildButton.label && (
              <CmsLink href={nomadic.buildButton.href} className="inline-block bg-white text-brand px-10 py-4 font-black uppercase tracking-widest rounded-lg hover:bg-white/90 transition">
                {nomadic.buildButton.label}
              </CmsLink>
            )}
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section className="py-24 px-6 bg-bg2">
        <div className="max-w-7xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} className="text-center mb-16">
            <h2 className="text-3xl sm:text-5xl font-black uppercase text-ink">{nomadic.featuresTitle}</h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {nomadic.features.map((feature, i) => {
              const IconComponent = trikeIcon(feature.icon)
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="bg-white rounded-xl border border-borderline p-8 hover:shadow-lg hover:border-brand transition-all">
                  <div className="w-12 h-12 bg-brand-soft rounded-lg flex items-center justify-center mb-6">
                    <IconComponent className="w-6 h-6 text-brand" />
                  </div>
                  <h3 className="text-2xl font-black text-ink mb-3">{feature.title}</h3>
                  <p className="text-ink2">{feature.desc}</p>
                </motion.div>
              )
            })}
          </div>
        </div>
      </section>

      <Gallery images={galleryItems} preset="nomadic" eyebrow={nomadic.galleryEyebrow} title={nomadic.galleryTitle} bgClass="bg-white" />

      {/* Engines */}
      <section className="py-24 px-6 bg-white">
        <div className="max-w-7xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} className="text-center mb-16">
            <h2 className="text-3xl sm:text-5xl font-black uppercase text-ink">{nomadic.enginesTitle}</h2>
            {nomadic.enginesSubtitle && <p className="text-ink2 text-lg mt-4">{nomadic.enginesSubtitle}</p>}
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {nomadic.engines.map((engine, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="bg-bg2 border border-borderline rounded-xl p-8 hover:shadow-lg hover:border-brand transition-all">
                {engine.power && (
                  <p className="text-3xl font-black text-brand mb-2">{engine.power}</p>
                )}
                <p className="text-ink font-bold uppercase tracking-widest text-sm mb-3">{engine.name}</p>
                {engine.description && (
                  <p className="text-sm text-ink2 leading-relaxed">{engine.description}</p>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Specs */}
      <section className="py-24 px-6 bg-bg2">
        <div className="max-w-7xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} className="text-center mb-16">
            <h2 className="text-3xl sm:text-5xl font-black uppercase text-ink">{nomadic.specsTitle}</h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Object.entries(nomadic.specs).map(([key, value], i) => (
              <motion.div
                key={key}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                className="bg-white rounded-xl border border-borderline p-8">
                <p className="text-brand font-bold uppercase tracking-widest text-sm mb-2">{key}</p>
                <p className="text-xl font-black text-ink">{value}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-6 bg-gradient-to-r from-brand to-brand/80">
        <div className="max-w-4xl mx-auto text-center text-white">
          <motion.h2 initial={{ opacity: 0, scale: 0.8 }} whileInView={{ opacity: 1, scale: 1 }} className="text-3xl sm:text-6xl font-black uppercase mb-8">
            {nomadic.ctaTitle}
          </motion.h2>
          {nomadic.ctaText && (
            <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} transition={{ delay: 0.2 }} className="text-xl text-white/90 mb-12">
              {nomadic.ctaText}
            </motion.p>
          )}
          {nomadic.ctaButton.label && (
            <CmsLink href={nomadic.ctaButton.href} className="inline-block bg-white text-brand px-12 py-5 font-black uppercase tracking-widest rounded-lg hover:bg-white/90 transition text-lg">
              {nomadic.ctaButton.label}
            </CmsLink>
          )}
        </div>
      </section>
    </div>
  )
}
