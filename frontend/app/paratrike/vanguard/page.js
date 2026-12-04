'use client'
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import SafeImage from '@/components/ui/SafeImage'
import CmsLink from '@/components/ui/CmsLink'
import { api } from '@/lib/api'
import { VANGUARD_BASE_PRICE, VANGUARD_HERO_IMAGE } from '@/lib/vanguardContent'
import { resolveTrikePage } from '@/lib/trikePageContent'
import { trikeIcon } from '@/lib/trikeIcons'

const BUTTON_STYLES = [
  'bg-brand text-white px-8 py-4 font-black uppercase tracking-widest rounded hover:bg-brand/90 transition text-center',
  'border-2 border-brand text-brand px-8 py-4 font-black uppercase tracking-widest rounded hover:bg-brand hover:text-white transition text-center',
  'border-2 border-borderline text-ink px-8 py-4 font-black uppercase tracking-widest rounded hover:border-brand hover:text-brand transition text-center',
]

export default function ParatrikePage() {
  // Textos, botones y fotos editables en Admin → Trike pages
  const [vanguard, setVanguard] = useState(() => resolveTrikePage('vanguard-v8'))

  useEffect(() => {
    api.productos.obtener('vanguard-v8')
      .then((p) => setVanguard(resolveTrikePage('vanguard-v8', p)))
      .catch(() => {})
  }, [])

  const includedItems = vanguard.includedItems

  return (
    <main className="bg-white">
      {/* Hero Section */}
      <section className="relative min-h-[90vh] flex items-center pt-32 pb-16 px-6 bg-gradient-to-b from-bg2 to-white">
        <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <motion.div initial={{ opacity: 0, x: -50 }} whileInView={{ opacity: 1, x: 0 }} transition={{ duration: 0.8 }}>
            <p className="text-brand font-bold uppercase tracking-[0.3em] text-sm mb-4">{vanguard.eyebrow}</p>
            <h1 className="text-3xl sm:text-5xl lg:text-7xl font-black uppercase text-ink mb-6 leading-tight">{vanguard.name}</h1>
            <p className="text-xl text-ink2 font-semibold mb-4">{vanguard.tagline}</p>
            <p className="text-lg text-ink leading-relaxed mb-8">{vanguard.description}</p>

            <div className="bg-brand-soft border-l-4 border-brand rounded p-6 mb-8">
              <p className="text-sm uppercase tracking-widest font-bold text-brand mb-2">{vanguard.philosophyLabel}</p>
              <p className="text-ink font-black text-lg">{vanguard.philosophy}</p>
            </div>

            {vanguard.buttons.length > 0 && (
              <div className="flex flex-col md:flex-row md:flex-wrap gap-4">
                {vanguard.buttons.map((button, i) => (
                  <CmsLink key={`${button.href}-${i}`} href={button.href} className={BUTTON_STYLES[Math.min(i, BUTTON_STYLES.length - 1)]}>
                    {button.label}
                  </CmsLink>
                ))}
              </div>
            )}
          </motion.div>

          <motion.div initial={{ opacity: 0, x: 50 }} whileInView={{ opacity: 1, x: 0 }} transition={{ duration: 0.8 }} className="relative h-96 lg:h-full lg:min-h-[600px]">
            <div className="relative w-full h-full bg-transparent rounded-xl overflow-hidden">
              <SafeImage src={vanguard.heroImage} alt={vanguard.name} fill className="object-contain" priority fallbackSrc={VANGUARD_HERO_IMAGE} />
            </div>
          </motion.div>
        </div>
      </section>

      {/* What's Included — standard chassis package */}
      <section id="included" className="py-24 px-6 bg-white border-t border-borderline">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-center mb-16">
            <p className="text-brand font-bold uppercase tracking-[0.3em] text-sm mb-4">{vanguard.includedEyebrow}</p>
            <h2 className="text-3xl sm:text-5xl font-black uppercase text-ink mb-4">{vanguard.includedTitle}</h2>
            <div className="h-1 w-16 bg-brand mx-auto mb-8" />
            <p className="text-4xl sm:text-5xl font-black text-brand">
              ${Number(VANGUARD_BASE_PRICE).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              <span className="text-xl text-ink2 font-bold ml-2">USD</span>
            </p>
            <p className="text-ink2 mt-4 max-w-2xl mx-auto text-lg">
              {vanguard.includedNote}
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
            <p className="text-sm font-bold uppercase tracking-[0.25em] text-white/80 mb-3">{vanguard.buildEyebrow}</p>
            <p className="text-xl sm:text-2xl font-black uppercase mb-6">
              {vanguard.buildTitle}
            </p>
            {vanguard.buildButton.label && (
              <CmsLink href={vanguard.buildButton.href} className="inline-block bg-white text-brand px-10 py-4 font-black uppercase tracking-widest rounded-lg hover:bg-white/90 transition">
                {vanguard.buildButton.label}
              </CmsLink>
            )}
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 px-6 bg-white">
        <div className="max-w-7xl mx-auto">
          <motion.div className="text-center mb-16">
            <h2 className="text-3xl sm:text-5xl font-black uppercase text-ink mb-4">{vanguard.featuresTitle}</h2>
            <div className="w-12 h-1 bg-brand mx-auto" />
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {vanguard.features.map((feature, i) => {
              const Icon = trikeIcon(feature.icon)
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ delay: (i % 3) * 0.1, duration: 0.4 }}
                  className="p-6 rounded-lg border-2 border-borderline bg-bg2/40">
                  <Icon className="w-8 h-8 text-brand mb-4" />
                  <h3 className="font-black text-ink uppercase tracking-wide mb-2">{feature.title}</h3>
                  <p className="text-ink2 text-sm leading-relaxed">{feature.desc}</p>
                </motion.div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Engine Compatibility */}
      <section className="py-24 px-6 bg-bg2">
        <div className="max-w-7xl mx-auto">
          <h2 className={`text-3xl sm:text-5xl font-black uppercase text-ink text-center ${vanguard.enginesSubtitle ? 'mb-4' : 'mb-16'}`}>{vanguard.enginesTitle}</h2>
          {vanguard.enginesSubtitle && <p className="text-ink2 text-lg text-center mb-16">{vanguard.enginesSubtitle}</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {vanguard.engines.map((engine, i) => (
              <div key={i} className="bg-white border border-borderline rounded-lg p-6 hover:shadow-lg transition">
                <div className="flex items-center gap-3 mb-2">
                  <Check className="w-5 h-5 text-brand shrink-0" />
                  <h3 className="font-black text-ink">{engine.name}</h3>
                </div>
                {engine.power && (
                  <p className="text-sm text-brand font-bold uppercase tracking-widest mb-2">{engine.power}</p>
                )}
                {engine.description && (
                  <p className="text-sm text-ink2 leading-relaxed">{engine.description}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Specs Section */}
      <section id="specs" className="py-24 px-6 bg-white">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl sm:text-5xl font-black uppercase text-ink mb-16 text-center">{vanguard.specsTitle}</h2>
          <div className="bg-bg2 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
            {Object.entries(vanguard.specs).map(([key, value]) => (
              <div key={key} className="p-8 border-b border-borderline">
                <p className="text-sm font-bold uppercase text-ink2 tracking-widest mb-2">{key}</p>
                <p className="text-2xl font-black text-ink">{value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Built for Every Mission */}
      {(vanguard.missionTitle || vanguard.missionText) && (
        <section className="py-24 px-6 bg-bg2">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-3xl sm:text-5xl font-black uppercase text-ink mb-4">{vanguard.missionTitle}</h2>
            <div className="w-12 h-1 bg-brand mx-auto mb-8" />
            <p className="text-lg text-ink2 leading-relaxed">
              {vanguard.missionText}
            </p>
          </div>
        </section>
      )}

      {/* CTA Section */}
      <section className="relative z-10 py-20 px-6 bg-gradient-to-r from-brand to-brand/80 text-white text-center">
        <h2 className="text-3xl sm:text-5xl font-black uppercase mb-6">{vanguard.ctaTitle}</h2>
        {vanguard.ctaText && <p className="text-xl text-white/90 mb-8 max-w-3xl mx-auto">{vanguard.ctaText}</p>}
        {vanguard.ctaButton.label && (
          <CmsLink href={vanguard.ctaButton.href} className="inline-block bg-white text-brand px-10 py-4 font-black uppercase tracking-widest rounded hover:shadow-lg transition">
            {vanguard.ctaButton.label}
          </CmsLink>
        )}
      </section>
    </main>
  )
}