import Link from 'next/link'
import { isExternalHref, safeHref } from '@/lib/trikePageContent'

/** Botón/enlace editable desde el admin: rutas internas con <Link>, anclas y webs externas con <a>. */
export default function CmsLink({ href, className, children }) {
  const target = safeHref(href)
  if (isExternalHref(target)) {
    const newTab = /^https?:/i.test(target)
    return (
      <a href={target} className={className} {...(newTab && { target: '_blank', rel: 'noopener noreferrer' })}>
        {children}
      </a>
    )
  }
  if (target.startsWith('#')) {
    return <a href={target} className={className}>{children}</a>
  }
  return <Link href={target} className={className}>{children}</Link>
}
