"""
WingConcept Backend — Producto Service
CRUD de productos y variantes con caché Redis
"""
import logging
import math
import uuid as uuid_module
from typing import List, Optional
from uuid import UUID

from slugify import slugify
from sqlalchemy import delete as sa_delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import RecursoDuplicadoError, RecursoNoEncontradoError, ValidacionError
from app.models.producto import Producto
from app.models.variante import Variante
from app.schemas.producto import (
    AdminProductoResponse,
    CategoriaResponse,
    PaginatedAdminProductos,
    PaginatedProductos,
    ProductoCreate,
    ProductoListResponse,
    ProductoResponse,
    ProductoUpdate,
    VarianteCreate,
    VarianteResponse,
    VarianteUpdate,
)
from app.utils.redis_client import cache_delete_pattern, cache_get, cache_set
from app.config import settings

logger = logging.getLogger(__name__)

CACHE_PREFIX = "productos"
# Solo estas categorías se pueden borrar de verdad desde el admin
CATEGORIAS_BORRABLES = frozenset({"repuestos", "accesorios", "vela"})
# Columnas NOT NULL: un null explícito del admin se ignora en vez de romper con 503
NO_NULOS_PRODUCTO = ("nombre", "categoria", "activo", "destacado", "orden_display")
NO_NULOS_VARIANTE = ("nombre", "precio", "stock", "stock_minimo", "activo", "es_principal")
ADMIN_LIST_TTL = 60


def _format_price(precio: Optional[float]) -> Optional[str]:
    """Formatea un precio numérico como string con signo $ y separadores de miles.
    Ejemplo: 5000.0 → '$5,000'  (compatible con useCart.js del frontend)
    """
    if precio is None:
        return None
    return f"${precio:,.0f}"


def _format_specs(atributos: Optional[dict]) -> Optional[str]:
    """Construye el string de specs técnicas desde los atributos de la variante.
    Ejemplo: {"peso_kg": 28, "empuje_kg": 95} → '28kg | 95kg thrust'
    """
    if not atributos:
        return None
    parts = []
    if "peso_kg" in atributos:
        parts.append(f"{atributos['peso_kg']}kg")
    if "empuje_kg" in atributos:
        parts.append(f"{atributos['empuje_kg']}kg thrust")
    return " | ".join(parts) if parts else None


LEGACY_NOMADIC_IMAGES = frozenset({
    "/images/nomadic/1.jpg",
    "/images/nomadic1.png",
    "/images/paramotor_trike_ejemplo.PNG",
})

LEGACY_NOMADIC_BASENAMES = frozenset({
    "1.jpg",
    "nomadic1.png",
    "paramotor_trike_ejemplo.png",
})

NOMADIC_HERO_IMAGE = "/images/nomadic/2.jpg"
NOMADIC_DOCUMENT_BASE_PRICE = 5329.5
NOMADIC_GALLERY_URLS = [f"/images/nomadic/{i}.jpg" for i in range(2, 7)]

# Legacy / short slugs → canonical (must match frontend/lib/productSlugs.js)
PRODUCT_SLUG_ALIASES = {
    "vanguard": "vanguard-v8",
    "vanguard-v8-0": "vanguard-v8",
    "nomadic": "nomadic-trike",
    "disruptor": "disruptor-trike",
}

CANONICAL_PRODUCT_IDS = {
    "vanguard-v8": UUID("c1a2b3d4-e5f6-7890-1234-567890abcdef"),
    "nomadic-trike": UUID("d1e2f3a4-b5c6-7890-1234-567890abcdef"),
    "disruptor-trike": UUID("f1e2a3b4-c5d6-7890-1234-567890abcdef"),
    "disruptor-paramotor": UUID("e1f2a3b4-c5d6-7890-1234-567890abcdef"),
}


def _is_legacy_nomadic_image(url: Optional[str]) -> bool:
    if not url or not isinstance(url, str):
        return True
    trimmed = url.strip()
    if trimmed in LEGACY_NOMADIC_IMAGES:
        return True
    basename = trimmed.rsplit("/", 1)[-1].lower()
    if basename in LEGACY_NOMADIC_BASENAMES:
        return True
    if trimmed.lower().endswith("/nomadic/1.jpg"):
        return True
    return False


def _filter_nomadic_images(urls: Optional[list]) -> list:
    if not urls:
        return []
    return [u for u in urls if u and not _is_legacy_nomadic_image(u)]


def _sanitize_nomadic_product(p: "Producto") -> None:
    """Remove legacy image URLs — file nomadic/1.jpg was deleted from public/."""
    if p.slug != "nomadic-trike":
        return
    filtered = _filter_nomadic_images(p.imagenes)
    p.imagenes = filtered if filtered else list(NOMADIC_GALLERY_URLS)
    extra = dict(p.contenido_extra or {})
    gallery = _filter_nomadic_images(extra.get("gallery"))
    extra["gallery"] = gallery if gallery else list(NOMADIC_GALLERY_URLS)
    listing = dict(extra.get("listing") or {})
    if _is_legacy_nomadic_image(listing.get("image")):
        listing["image"] = NOMADIC_HERO_IMAGE
    extra["listing"] = listing
    p.contenido_extra = extra


def _resolve_product_image(p: "Producto") -> Optional[str]:
    """Listing/gallery first — avoids stale product.imagenes (e.g. nomadic1.png)."""
    from app.data.accessory_images import resolve_product_image

    return resolve_product_image(
        p.slug,
        p.categoria,
        p.id,
        p.imagenes,
        p.contenido_extra,
    )


def _build_list_response(p: "Producto", variantes_activas: list) -> "ProductoListResponse":
    """Construye un ProductoListResponse con todos los campos (backend + frontend)."""
    _sanitize_nomadic_product(p)
    precio_desde = min((v.precio for v in variantes_activas), default=None)
    if p.slug == "nomadic-trike":
        precio_desde = NOMADIC_DOCUMENT_BASE_PRICE

    # Specs: tomar atributos de la variante principal (es_principal=True) o la primera
    variante_principal = next(
        (v for v in variantes_activas if v.es_principal),
        variantes_activas[0] if variantes_activas else None,
    )
    specs = _format_specs(variante_principal.atributos if variante_principal else None)
    compatible_with = None
    if variante_principal and variante_principal.atributos:
        raw = variante_principal.atributos.get("compatible_with")
        if isinstance(raw, list):
            compatible_with = [str(x) for x in raw if x]

    return ProductoListResponse(
        id=p.id,
        nombre=p.nombre,
        slug=p.slug,
        descripcion_corta=p.descripcion_corta,
        categoria=p.categoria,
        subcategoria=p.subcategoria,
        imagenes=p.imagenes,
        activo=p.activo,
        destacado=p.destacado,
        precio_desde=precio_desde,
        contenido_extra=p.contenido_extra,
        # Campos amigables para el frontend
        name=p.nombre,
        image=_resolve_product_image(p),
        price=(
            f"${precio_desde:,.2f}" if p.slug == "nomadic-trike" else _format_price(precio_desde)
        ),
        desc=p.descripcion_corta,
        specs=specs,
        compatible_with=compatible_with,
    )


class ProductoService:

    async def listar(
        self,
        db: AsyncSession,
        pagina: int = 1,
        por_pagina: int = 12,
        categoria: Optional[str] = None,
        buscar: Optional[str] = None,
        solo_activos: bool = True,
    ) -> PaginatedProductos:
        """Lista productos con paginación, filtros y caché."""
        cache_key = f"{CACHE_PREFIX}:list:{pagina}:{por_pagina}:{categoria}:{buscar}:{solo_activos}"
        cached = await cache_get(cache_key)
        if cached:
            return PaginatedProductos(**cached)

        query = select(Producto).options(selectinload(Producto.variantes))

        if solo_activos:
            query = query.where(Producto.activo == True)
        if categoria:
            query = query.where(Producto.categoria == categoria)
        if buscar:
            query = query.where(
                or_(
                    Producto.nombre.ilike(f"%{buscar}%"),
                    Producto.descripcion.ilike(f"%{buscar}%"),
                )
            )

        # Contar total
        count_query = select(func.count()).select_from(query.subquery())
        total_result = await db.execute(count_query)
        total = total_result.scalar() or 0

        # Aplicar paginación y orden
        query = (
            query
            .order_by(Producto.orden_display, Producto.created_at.desc())
            .offset((pagina - 1) * por_pagina)
            .limit(por_pagina)
        )

        result = await db.execute(query)
        productos = result.scalars().all()

        items = []
        for p in productos:
            variantes_activas = [v for v in p.variantes if v.activo]
            items.append(_build_list_response(p, variantes_activas))

        paginated = PaginatedProductos(
            items=items,
            total=total,
            pagina=pagina,
            por_pagina=por_pagina,
            paginas=math.ceil(total / por_pagina) if total > 0 else 0,
        )

        await cache_set(cache_key, paginated.model_dump(), ttl=settings.REDIS_CACHE_TTL)
        return paginated

    async def obtener_por_slug(self, db: AsyncSession, slug: str) -> ProductoResponse:
        """Obtiene un producto completo por slug."""
        canonical = PRODUCT_SLUG_ALIASES.get(slug, slug)
        cache_key = f"{CACHE_PREFIX}:slug:{canonical}"
        cached = await cache_get(cache_key)
        if cached:
            return ProductoResponse(**cached)

        producto = await self._fetch_active_producto(
            db,
            Producto.slug == canonical,
        )
        if not producto and canonical in CANONICAL_PRODUCT_IDS:
            producto = await self._fetch_active_producto(
                db,
                Producto.id == CANONICAL_PRODUCT_IDS[canonical],
            )

        if not producto:
            raise RecursoNoEncontradoError("Producto")

        _sanitize_nomadic_product(producto)
        response = ProductoResponse.model_validate(producto)
        await cache_set(cache_key, response.model_dump(), ttl=settings.REDIS_CACHE_TTL)
        return response

    async def _fetch_active_producto(self, db: AsyncSession, *where_clauses) -> Optional[Producto]:
        result = await db.execute(
            select(Producto)
            .options(selectinload(Producto.variantes))
            .where(*where_clauses, Producto.activo == True)
        )
        return result.scalar_one_or_none()

    async def obtener_por_id(self, db: AsyncSession, producto_id: UUID) -> Producto:
        """Obtiene un producto por ID (para uso interno)."""
        result = await db.execute(
            select(Producto)
            .options(selectinload(Producto.variantes))
            .where(Producto.id == producto_id)
        )
        producto = result.scalar_one_or_none()
        if not producto:
            raise RecursoNoEncontradoError("Producto")
        return producto

    async def crear(self, db: AsyncSession, data: ProductoCreate) -> ProductoResponse:
        """Crea un nuevo producto con variantes opcionales."""
        slug = slugify(data.slug or data.nombre, allow_unicode=False)
        # Verificar slug único
        existe = await db.execute(select(Producto).where(Producto.slug == slug))
        if existe.scalar_one_or_none():
            slug = f"{slug}-{str(uuid_module.uuid4())[:8]}"

        payload = data.model_dump(exclude={"variantes", "slug"})
        producto = Producto(slug=slug, **payload)
        db.add(producto)
        await db.flush()

        if data.variantes:
            for variante_data in data.variantes:
                variante = Variante(producto_id=producto.id, **variante_data.model_dump())
                db.add(variante)
            await db.flush()

        await db.commit()
        await cache_delete_pattern(f"{CACHE_PREFIX}:*")
        logger.info(f"Producto creado: {producto.nombre}")
        return await self.obtener_admin(db, producto.id)

    async def obtener_admin(self, db: AsyncSession, producto_id: UUID) -> ProductoResponse:
        """Obtiene un producto completo por ID para el panel admin."""
        producto = await self.obtener_por_id(db, producto_id)
        return ProductoResponse.model_validate(producto)

    async def actualizar(
        self, db: AsyncSession, producto_id: UUID, data: ProductoUpdate
    ) -> ProductoResponse:
        """Actualiza un producto existente."""
        producto = await self.obtener_por_id(db, producto_id)

        # El slug no cambia al renombrar: mantiene URLs públicas y la lógica que depende del slug.
        update_data = data.model_dump(exclude_unset=True)
        update_data.pop("slug", None)
        for key in NO_NULOS_PRODUCTO:
            if key in update_data and update_data[key] is None:
                update_data.pop(key)

        for key, value in update_data.items():
            setattr(producto, key, value)

        await db.commit()
        await cache_delete_pattern(f"{CACHE_PREFIX}:*")
        return await self.obtener_admin(db, producto_id)

    async def eliminar(self, db: AsyncSession, producto_id: UUID) -> None:
        """Soft delete: desactiva el producto en lugar de eliminarlo."""
        producto = await self.obtener_por_id(db, producto_id)
        producto.activo = False
        await db.commit()
        await cache_delete_pattern(f"{CACHE_PREFIX}:*")
        logger.info(f"Producto desactivado: {producto_id}")

    async def eliminar_permanente(self, db: AsyncSession, producto_id: UUID) -> None:
        """Borra de verdad un repuesto/accesorio/vela que nunca se vendió.

        Los trikes y paramotores no se borran (solo se ocultan). Si el producto aparece
        en alguna orden, no se borra para no romper el historial de compras.
        """
        from app.models.orden import ItemOrden

        producto = await self.obtener_por_id(db, producto_id)
        if producto.categoria not in CATEGORIAS_BORRABLES:
            raise ValidacionError(
                "Only parts, accessories and paragliders can be deleted. Hide this product instead."
            )
        en_ordenes = await db.scalar(
            select(func.count())
            .select_from(ItemOrden)
            .join(Variante, ItemOrden.variante_id == Variante.id)
            .where(Variante.producto_id == producto_id)
        )
        if en_ordenes:
            raise RecursoDuplicadoError(
                "This item is part of customer orders, so it can't be deleted. Hide it instead."
            )
        await db.execute(sa_delete(Producto).where(Producto.id == producto_id))
        await db.commit()
        await cache_delete_pattern(f"{CACHE_PREFIX}:*")
        logger.info(f"Producto eliminado definitivamente: {producto_id}")

    # ── Variantes ──────────────────────────────────────────────────────────────

    async def crear_variante(
        self, db: AsyncSession, producto_id: UUID, data: VarianteCreate
    ) -> VarianteResponse:
        """Agrega una variante a un producto."""
        await self.obtener_por_id(db, producto_id)
        variante = Variante(producto_id=producto_id, **data.model_dump())
        db.add(variante)
        await db.commit()
        await db.refresh(variante)
        await cache_delete_pattern(f"{CACHE_PREFIX}:*")
        return VarianteResponse.model_validate(variante)

    async def actualizar_variante(
        self, db: AsyncSession, variante_id: UUID, data: VarianteUpdate,
        producto_id: Optional[UUID] = None,
    ) -> VarianteResponse:
        """Actualiza una variante."""
        query = select(Variante).where(Variante.id == variante_id)
        if producto_id is not None:
            query = query.where(Variante.producto_id == producto_id)
        result = await db.execute(query)
        variante = result.scalar_one_or_none()
        if not variante:
            raise RecursoNoEncontradoError("Variante")

        for key, value in data.model_dump(exclude_unset=True).items():
            if value is None and key in NO_NULOS_VARIANTE:
                continue
            if key == "atributos" and isinstance(value, dict):
                # Combinar: el admin manda solo algunas claves (p. ej. compatible_with) y no debe borrar el resto
                value = {**(variante.atributos or {}), **value}
            setattr(variante, key, value)

        await db.commit()
        await db.refresh(variante)
        await cache_delete_pattern(f"{CACHE_PREFIX}:*")
        return VarianteResponse.model_validate(variante)

    # ── Endpoints de utilidad ──────────────────────────────────────────────────

    async def listar_destacados(
        self,
        db: AsyncSession,
        limite: int = 6,
    ) -> List[ProductoListResponse]:
        """Lista productos destacados para la página principal."""
        cache_key = f"{CACHE_PREFIX}:destacados:{limite}"
        cached = await cache_get(cache_key)
        if cached:
            return [ProductoListResponse(**p) for p in cached]

        result = await db.execute(
            select(Producto)
            .options(selectinload(Producto.variantes))
            .where(
                Producto.activo == True,
                Producto.destacado == True,
                Producto.slug != "i-pro",
                Producto.slug != "disruptor-trike",
            )
            .order_by(Producto.orden_display, Producto.created_at.desc())
            .limit(limite)
        )
        productos = result.scalars().all()

        items = []
        for p in productos:
            variantes_activas = [v for v in p.variantes if v.activo]
            items.append(_build_list_response(p, variantes_activas))

        await cache_set(cache_key, [i.model_dump() for i in items], ttl=settings.REDIS_CACHE_TTL)
        return items

    async def listar_admin(
        self,
        db: AsyncSession,
        pagina: int = 1,
        por_pagina: int = 20,
        buscar: Optional[str] = None,
        categoria: Optional[str] = None,
    ) -> PaginatedAdminProductos:
        """Lista productos para el panel de admin con stock total y ventas."""
        from app.models.variante import Variante
        from app.models.orden import ItemOrden

        cache_key = (
            f"{CACHE_PREFIX}:admin:list:{pagina}:{por_pagina}:"
            f"{buscar or ''}:{categoria or ''}"
        )
        cached = await cache_get(cache_key)
        if cached:
            return PaginatedAdminProductos(**cached)

        query = select(Producto).options(selectinload(Producto.variantes))
        if buscar:
            query = query.where(Producto.nombre.ilike(f"%{buscar}%"))
        if categoria:
            query = query.where(Producto.categoria == categoria.lower().strip())

        count_result = await db.execute(
            select(func.count()).select_from(query.subquery())
        )
        total = count_result.scalar() or 0

        query = (
            query
            .order_by(Producto.orden_display, Producto.nombre)
            .offset((pagina - 1) * por_pagina)
            .limit(por_pagina)
        )
        result = await db.execute(query)
        productos = result.scalars().all()

        # Obtener ventas totales por producto mediante una subquery
        # ventas_map: { producto_id → total_unidades_vendidas }
        ventas_result = await db.execute(
            select(
                Variante.producto_id,
                func.coalesce(func.sum(ItemOrden.cantidad), 0).label("total_ventas"),
            )
            .join(ItemOrden, ItemOrden.variante_id == Variante.id, isouter=True)
            .group_by(Variante.producto_id)
        )
        ventas_map = {str(row.producto_id): int(row.total_ventas) for row in ventas_result.all()}

        items = []
        for p in productos:
            variantes_activas = [v for v in p.variantes if v.activo]
            stock_total = sum(v.stock for v in variantes_activas)
            precio_desde = min((v.precio for v in variantes_activas), default=None)
            ventas = ventas_map.get(str(p.id), 0)

            items.append(AdminProductoResponse(
                id=p.id,
                name=p.nombre,
                slug=p.slug,
                price=_format_price(precio_desde),
                stock=stock_total,
                sales=ventas,
                activo=p.activo,
                destacado=p.destacado,
                categoria=p.categoria,
                subcategoria=p.subcategoria,
                orden_display=p.orden_display or 0,
            ))

        result = PaginatedAdminProductos(
            items=items,
            total=total,
            pagina=pagina,
            por_pagina=por_pagina,
            paginas=math.ceil(total / por_pagina) if total > 0 else 0,
        )
        await cache_set(cache_key, result.model_dump(), ttl=ADMIN_LIST_TTL)
        return result

    async def listar_categorias(self, db: AsyncSession) -> List[CategoriaResponse]:
        """Retorna categorías disponibles con conteo de productos activos."""
        cache_key = f"{CACHE_PREFIX}:categorias"
        cached = await cache_get(cache_key)
        if cached:
            return [CategoriaResponse(**c) for c in cached]

        result = await db.execute(
            select(Producto.categoria, func.count(Producto.id).label("total"))
            .where(Producto.activo == True)
            .group_by(Producto.categoria)
            .order_by(Producto.categoria)
        )
        rows = result.all()
        categorias = [CategoriaResponse(categoria=row.categoria, total=row.total) for row in rows]

        await cache_set(cache_key, [c.model_dump() for c in categorias], ttl=settings.REDIS_CACHE_TTL)
        return categorias


producto_service = ProductoService()

