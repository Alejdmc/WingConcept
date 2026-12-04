'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Save, ExternalLink, Plus, Trash2, ChevronUp, ChevronDown, RotateCcw } from 'lucide-react'
import { api } from '@/lib/api'
import ImageUploadField from '@/components/admin/ImageUploadField'
import { TRIKE_PAGES, TRIKE_ICON_NAMES, resolveTrikePage, safeHref } from '@/lib/trikePageContent'

const SLUGS = Object.keys(TRIKE_PAGES)
const MAX_BUTTONS = 3

/** Pasa el contenido que ve el público a la forma del formulario. */
function toForm(content) {
  return {
    name: content.name,
    description: content.description,
    tagline: content.tagline,
    philosophy: content.philosophy,
    page: {
      eyebrow: content.eyebrow,
      hero_image: content.customHeroImage,
      philosophy_label: content.philosophyLabel,
      buttons: content.buttons.map((b) => ({ ...b })),
      included_eyebrow: content.includedEyebrow,
      included_title: content.includedTitle,
      included_note: content.includedNote,
      included_items: content.includedItems.map((i) => ({ icon: i.icon || 'Package', title: i.title || '', description: i.description || '' })),
      build_eyebrow: content.buildEyebrow,
      build_title: content.buildTitle,
      build_button: { ...content.buildButton },
      features_title: content.featuresTitle,
      gallery_eyebrow: content.galleryEyebrow,
      gallery_title: content.galleryTitle,
      engines_title: content.enginesTitle,
      engines_subtitle: content.enginesSubtitle,
      specs_title: content.specsTitle,
      mission_title: content.missionTitle,
      mission_text: content.missionText,
      cta_title: content.ctaTitle,
      cta_text: content.ctaText,
      cta_button: { ...content.ctaButton },
    },
    features: content.features.map((f) => ({ icon: typeof f.icon === 'string' ? f.icon : 'Package', title: f.title || '', desc: f.desc || '' })),
    engines: content.engines.map((e) => ({ name: e.name || '', power: e.power || '', description: e.description || '' })),
    specs: Object.entries(content.specs || {}).map(([label, value]) => ({ label, value: String(value ?? '') })),
    gallery: (content.gallery || []).map((g) => g.src).filter(Boolean),
  }
}

const trim = (v) => (typeof v === 'string' ? v.trim() : v)

function cleanRows(rows, keys) {
  return rows
    .map((row) => Object.fromEntries(keys.map((k) => [k, trim(row[k]) || ''])))
    .filter((row) => keys.some((k) => row[k] && k !== 'icon'))
}

function Field({ label, hint, value, onChange, textarea = false, rows = 3, placeholder }) {
  return (
    <div>
      <label className="block text-sm font-semibold mb-1">{label}</label>
      {textarea ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows} placeholder={placeholder} className="w-full p-2 border rounded" />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full p-2 border rounded" />
      )}
      {hint && <p className="text-xs text-ink2 mt-1">{hint}</p>}
    </div>
  )
}

function Section({ title, children, description }) {
  return (
    <section className="border-t border-borderline pt-6 mt-6 first:border-t-0 first:pt-0 first:mt-0">
      <h3 className="text-lg font-black text-ink">{title}</h3>
      {description && <p className="text-sm text-ink2 mt-1 mb-4">{description}</p>}
      <div className={`space-y-4 ${description ? '' : 'mt-4'}`}>{children}</div>
    </section>
  )
}

function ButtonFields({ label, button, onChange }) {
  const invalid = button.href && safeHref(button.href, '') === ''
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      <Field label={`${label} — text`} value={button.label} onChange={(v) => onChange({ ...button, label: v })} />
      <div>
        <Field
          label={`${label} — link`}
          value={button.href}
          onChange={(v) => onChange({ ...button, href: v })}
          placeholder="/paratrike/nomadic/configurador or #included"
        />
        {invalid && <p className="text-xs text-red-600 mt-1">Use a site path (/...), an anchor (#...) or a full https:// link.</p>}
      </div>
    </div>
  )
}

/** Lista editable genérica (tarjetas, motores, especificaciones). */
function ListEditor({ rows, onChange, fields, addLabel, emptyRow }) {
  const update = (index, key, value) => onChange(rows.map((r, i) => (i === index ? { ...r, [key]: value } : r)))
  const remove = (index) => onChange(rows.filter((_, i) => i !== index))
  const move = (index, delta) => {
    const target = index + delta
    if (target < 0 || target >= rows.length) return
    const next = [...rows]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }

  return (
    <div className="space-y-3">
      {rows.map((row, index) => (
        <div key={index} className="border border-borderline rounded-lg p-3 bg-bg2/40">
          <div className="flex items-start gap-3">
            <div className="flex-1 grid gap-3 sm:grid-cols-2">
              {fields.map((f) => (
                <div key={f.key} className={f.wide ? 'sm:col-span-2' : ''}>
                  <label className="block text-xs font-semibold mb-1 text-ink2">{f.label}</label>
                  {f.type === 'icon' ? (
                    <select value={row[f.key] || 'Package'} onChange={(e) => update(index, f.key, e.target.value)} className="w-full p-2 border rounded bg-white">
                      {TRIKE_ICON_NAMES.map((name) => <option key={name} value={name}>{name}</option>)}
                    </select>
                  ) : f.type === 'textarea' ? (
                    <textarea value={row[f.key] || ''} onChange={(e) => update(index, f.key, e.target.value)} rows={2} className="w-full p-2 border rounded bg-white" />
                  ) : (
                    <input value={row[f.key] || ''} onChange={(e) => update(index, f.key, e.target.value)} className="w-full p-2 border rounded bg-white" />
                  )}
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-1 shrink-0">
              <button type="button" title="Move up" aria-label="Move up" disabled={index === 0} onClick={() => move(index, -1)} className="p-1.5 border rounded bg-white hover:border-brand disabled:opacity-30"><ChevronUp className="w-4 h-4" /></button>
              <button type="button" title="Move down" aria-label="Move down" disabled={index === rows.length - 1} onClick={() => move(index, 1)} className="p-1.5 border rounded bg-white hover:border-brand disabled:opacity-30"><ChevronDown className="w-4 h-4" /></button>
              <button type="button" title="Remove" aria-label="Remove" onClick={() => remove(index)} className="p-1.5 border rounded bg-white text-red-500 hover:border-red-400"><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...rows, { ...emptyRow }])} className="inline-flex items-center gap-2 px-3 py-2 border border-dashed border-borderline rounded text-sm font-semibold hover:border-brand hover:text-brand">
        <Plus className="w-4 h-4" /> {addLabel}
      </button>
    </div>
  )
}

function TrikeEditor({ slug, product, onSaved }) {
  const config = TRIKE_PAGES[slug]
  const [form, setForm] = useState(() => toForm(resolveTrikePage(slug, product)))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))
  const setPage = (key, value) => setForm((f) => ({ ...f, page: { ...f.page, [key]: value } }))

  const resetToSaved = () => {
    setForm(toForm(resolveTrikePage(slug, product)))
    setError('')
    setMessage('')
  }

  const save = async () => {
    setSaving(true)
    setError('')
    setMessage('')
    try {
      if (!form.name.trim()) throw { detail: 'The page title is required.' }
      const badLink = [...form.page.buttons, form.page.build_button, form.page.cta_button]
        .find((b) => trim(b.href) && safeHref(b.href, '') === '')
      if (badLink) throw { detail: `The link "${badLink.href}" is not valid. Use /..., #... or https://...` }

      const page = {
        ...Object.fromEntries(Object.entries(form.page).map(([k, v]) => [k, trim(v)])),
        buttons: form.page.buttons
          .map((b) => ({ label: trim(b.label), href: trim(b.href) }))
          .filter((b) => b.label),
        build_button: { label: trim(form.page.build_button.label), href: trim(form.page.build_button.href) },
        cta_button: { label: trim(form.page.cta_button.label), href: trim(form.page.cta_button.href) },
        included_items: cleanRows(form.page.included_items, ['icon', 'title', 'description']),
      }
      const specs = Object.fromEntries(
        cleanRows(form.specs, ['label', 'value']).filter((r) => r.label).map((r) => [r.label, r.value]),
      )

      // Releer el producto para no pisar lo que otras pantallas guardan en contenido_extra
      const fresh = await api.admin.obtenerProducto(product.id)
      const contenido_extra = {
        ...(fresh.contenido_extra || {}),
        tagline: trim(form.tagline) || null,
        philosophy: trim(form.philosophy) || null,
        features: cleanRows(form.features, ['icon', 'title', 'desc']),
        engines_list: cleanRows(form.engines, ['name', 'power', 'description']),
        specs,
        page,
      }
      if (config.hasGallery) contenido_extra.gallery = form.gallery.filter(Boolean)

      const saved = await api.admin.actualizarProducto(product.id, {
        nombre: form.name.trim(),
        descripcion: trim(form.description) || null,
        contenido_extra,
      })
      setForm(toForm(resolveTrikePage(slug, saved)))
      onSaved(saved)
      setMessage(`Saved. Changes are live on ${config.path}.`)
    } catch (err) {
      setError(err?.detail || 'Error saving.')
    } finally {
      setSaving(false)
    }
  }

  const p = form.page

  return (
    <div className="bg-white border rounded-xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="text-xl font-black text-ink">{config.label}</h2>
          <p className="text-sm text-ink2">Public page: {config.path}</p>
        </div>
        <div className="flex gap-2">
          <a href={config.path} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-3 py-2 border border-borderline rounded font-semibold text-sm hover:border-brand">
            <ExternalLink className="w-4 h-4" /> View page
          </a>
          <button type="button" onClick={resetToSaved} className="inline-flex items-center gap-2 px-3 py-2 border border-borderline rounded font-semibold text-sm hover:border-brand">
            <RotateCcw className="w-4 h-4" /> Discard changes
          </button>
        </div>
      </div>

      {message && <div className="mb-4 p-4 rounded bg-green-100 text-green-700">{message}</div>}
      {error && <div className="mb-4 p-4 rounded bg-red-100 text-red-700">{error}</div>}

      <Section title="Top of the page (hero)" description="Title, texts, photo and buttons at the top of the page.">
        <div className="grid md:grid-cols-2 gap-4">
          <Field label="Small text above the title" value={p.eyebrow} onChange={(v) => setPage('eyebrow', v)} />
          <Field label="Title" value={form.name} onChange={(v) => set('name', v)} />
          <div className="md:col-span-2">
            <Field label="Subtitle (italic)" value={form.tagline} onChange={(v) => set('tagline', v)} />
          </div>
          <div className="md:col-span-2">
            <Field label="Description" textarea rows={3} value={form.description} onChange={(v) => set('description', v)} />
          </div>
          <Field label="Box label" value={p.philosophy_label} onChange={(v) => setPage('philosophy_label', v)} placeholder="Philosophy" />
          <Field label="Box text" value={form.philosophy} onChange={(v) => set('philosophy', v)} />
        </div>
        <ImageUploadField
          images={p.hero_image ? [p.hero_image] : []}
          onChange={(urls) => setPage('hero_image', urls[0] || '')}
          productoId={product.id}
          label={config.hasGallery
            ? 'Main photo (if empty, the first gallery photo is used)'
            : 'Main photo (if empty, the current default photo is used)'}
          maxImages={1}
        />
        <div>
          <p className="text-sm font-semibold mb-2">Buttons (up to {MAX_BUTTONS}; the first one is the red button)</p>
          <div className="space-y-3">
            {p.buttons.map((button, i) => (
              <div key={i} className="flex gap-3 items-start">
                <div className="flex-1">
                  <ButtonFields
                    label={`Button ${i + 1}`}
                    button={button}
                    onChange={(b) => setPage('buttons', p.buttons.map((x, j) => (j === i ? b : x)))}
                  />
                </div>
                <button type="button" title="Remove button" aria-label="Remove button" onClick={() => setPage('buttons', p.buttons.filter((_, j) => j !== i))} className="mt-6 p-2 border rounded text-red-500 hover:border-red-400">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            {p.buttons.length < MAX_BUTTONS && (
              <button type="button" onClick={() => setPage('buttons', [...p.buttons, { label: '', href: '' }])} className="inline-flex items-center gap-2 px-3 py-2 border border-dashed border-borderline rounded text-sm font-semibold hover:border-brand hover:text-brand">
                <Plus className="w-4 h-4" /> Add button
              </button>
            )}
          </div>
          <p className="text-xs text-ink2 mt-2">Useful links: the configurator ({config.key === 'nomadic' ? '/paratrike/nomadic/configurador' : '/paratrike/vanguard/configuration'}), #included (What&apos;s Included section), #specs (specifications).</p>
        </div>
      </Section>

      <Section title="What's Included" description="The price comes from the configurator and is not edited here.">
        <div className="grid md:grid-cols-2 gap-4">
          <Field label="Small text above the title" value={p.included_eyebrow} onChange={(v) => setPage('included_eyebrow', v)} />
          <Field label="Title" value={p.included_title} onChange={(v) => setPage('included_title', v)} />
          <div className="md:col-span-2">
            <Field label="Text under the price" textarea rows={2} value={p.included_note} onChange={(v) => setPage('included_note', v)} />
          </div>
        </div>
        <ListEditor
          rows={p.included_items}
          onChange={(rows) => setPage('included_items', rows)}
          addLabel="Add included item"
          emptyRow={{ icon: 'Package', title: '', description: '' }}
          fields={[
            { key: 'icon', label: 'Icon', type: 'icon' },
            { key: 'title', label: 'Title' },
            { key: 'description', label: 'Description', type: 'textarea', wide: true },
          ]}
        />
        <div className="grid md:grid-cols-2 gap-4">
          <Field label="Red banner — small text" value={p.build_eyebrow} onChange={(v) => setPage('build_eyebrow', v)} />
          <Field label="Red banner — title" value={p.build_title} onChange={(v) => setPage('build_title', v)} />
        </div>
        <ButtonFields label="Red banner button" button={p.build_button} onChange={(b) => setPage('build_button', b)} />
      </Section>

      <Section title="Feature cards">
        <Field label="Section title" value={p.features_title} onChange={(v) => setPage('features_title', v)} />
        <ListEditor
          rows={form.features}
          onChange={(rows) => set('features', rows)}
          addLabel="Add feature card"
          emptyRow={{ icon: 'Package', title: '', desc: '' }}
          fields={[
            { key: 'icon', label: 'Icon', type: 'icon' },
            { key: 'title', label: 'Title' },
            { key: 'desc', label: 'Description', type: 'textarea', wide: true },
          ]}
        />
      </Section>

      {config.hasGallery && (
        <Section title="Photo gallery" description="The first photo is also the main photo when no main photo is uploaded above.">
          <div className="grid md:grid-cols-2 gap-4">
            <Field label="Small text above the title" value={p.gallery_eyebrow} onChange={(v) => setPage('gallery_eyebrow', v)} />
            <Field label="Title" value={p.gallery_title} onChange={(v) => setPage('gallery_title', v)} />
          </div>
          <ImageUploadField
            images={form.gallery}
            onChange={(urls) => set('gallery', urls)}
            productoId={product.id}
            label="Gallery photos (up to 12)"
            maxImages={12}
          />
        </Section>
      )}

      <Section title="Compatible engines" description="Only the text shown on this page. Engine prices are edited in Configurators.">
        <div className="grid md:grid-cols-2 gap-4">
          <Field label="Section title" value={p.engines_title} onChange={(v) => setPage('engines_title', v)} />
          <Field label="Text under the title (optional)" value={p.engines_subtitle} onChange={(v) => setPage('engines_subtitle', v)} />
        </div>
        <ListEditor
          rows={form.engines}
          onChange={(rows) => set('engines', rows)}
          addLabel="Add engine"
          emptyRow={{ name: '', power: '', description: '' }}
          fields={[
            { key: 'name', label: 'Engine' },
            { key: 'power', label: 'Power (e.g. 38 HP)' },
            { key: 'description', label: 'Description', type: 'textarea', wide: true },
          ]}
        />
      </Section>

      <Section title="Specifications">
        <Field label="Section title" value={p.specs_title} onChange={(v) => setPage('specs_title', v)} />
        <ListEditor
          rows={form.specs}
          onChange={(rows) => set('specs', rows)}
          addLabel="Add specification"
          emptyRow={{ label: '', value: '' }}
          fields={[
            { key: 'label', label: 'Name (e.g. Dry Weight)' },
            { key: 'value', label: 'Value (e.g. 45 kg)' },
          ]}
        />
      </Section>

      {config.hasMission && (
        <Section title="Text section near the end">
          <Field label="Title" value={p.mission_title} onChange={(v) => setPage('mission_title', v)} />
          <Field label="Text" textarea rows={4} value={p.mission_text} onChange={(v) => setPage('mission_text', v)} />
        </Section>
      )}

      <Section title="Final red banner">
        <Field label="Title" value={p.cta_title} onChange={(v) => setPage('cta_title', v)} />
        <Field label="Text (optional)" textarea rows={2} value={p.cta_text} onChange={(v) => setPage('cta_text', v)} />
        <ButtonFields label="Button" button={p.cta_button} onChange={(b) => setPage('cta_button', b)} />
      </Section>

      <div className="sticky bottom-0 bg-white border-t border-borderline mt-8 -mx-6 px-6 py-4 rounded-b-xl">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand text-white rounded font-semibold disabled:opacity-50">
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : `Save ${config.label} page`}
        </button>
      </div>
    </div>
  )
}

export default function AdminTrikePagesPage() {
  const [products, setProducts] = useState({})
  const [active, setActive] = useState(SLUGS[0])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const data = await api.admin.productos({ categoria: 'paratrike', por_pagina: 50 })
        const rows = (data.items || []).filter((p) => TRIKE_PAGES[p.slug])
        const full = await Promise.all(rows.map((p) => api.admin.obtenerProducto(p.id)))
        setProducts(Object.fromEntries(full.map((p) => [p.slug, p])))
      } catch {
        setError('Could not load the trike pages.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const product = products[active]

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-black text-ink">Trike pages</h1>
        <p className="text-ink2 mt-2 max-w-3xl">
          Edit the full product pages of each trike: texts, buttons, photos and every section. The cards on /paratrike are edited in{' '}
          <Link href="/admin/paratrikes" className="text-brand hover:underline">Paratrikes page</Link>; prices in{' '}
          <Link href="/admin/configurador" className="text-brand hover:underline">Configurators</Link>.
        </p>
      </div>

      <div className="flex gap-2 mb-6">
        {SLUGS.map((slug) => (
          <button
            key={slug}
            type="button"
            onClick={() => setActive(slug)}
            className={`px-4 py-2 rounded font-semibold text-sm border ${active === slug ? 'bg-brand text-white border-brand' : 'border-borderline hover:border-brand'}`}>
            {TRIKE_PAGES[slug].label}
          </button>
        ))}
      </div>

      {error && <div className="mb-4 p-4 rounded bg-red-100 text-red-700">{error}</div>}

      {loading ? (
        <p className="text-ink2">Loading...</p>
      ) : !product ? (
        <p className="text-ink2">This trike was not found in the catalog.</p>
      ) : (
        <TrikeEditor
          key={`${active}-${product.id}`}
          slug={active}
          product={product}
          onSaved={(saved) => setProducts((prev) => ({ ...prev, [saved.slug || active]: saved }))}
        />
      )}
    </div>
  )
}
