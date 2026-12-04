"""
WingConcept Backend — Clientes registrados y correos de promociones (panel admin).

- Lista de clientes (rol client) con búsqueda y filtro de suscritos.
- Envío de promociones a todos los suscritos, a los seleccionados o de prueba al admin.
- Baja con un enlace firmado (sin login): usuarios.acepta_promociones = false.
"""
import asyncio
import hashlib
import hmac
import math
import uuid
from typing import Optional

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.core.exceptions import ServicioNoDisponibleError, ValidacionError
from app.models.orden import Orden
from app.models.usuario import Usuario
from app.services.email_service import email_service
from app.utils.validators import escapar_like, sanitizar_texto

MAX_DESTINATARIOS = 2000


def _firma(usuario_id: str) -> str:
    return hmac.new(
        settings.SECRET_KEY.encode(), f"promo-baja:{usuario_id}".encode(), hashlib.sha256
    ).hexdigest()[:40]


def token_baja(usuario_id: uuid.UUID) -> str:
    uid = str(usuario_id)
    return f"{uid}.{_firma(uid)}"


def usuario_de_token(token: str) -> Optional[uuid.UUID]:
    try:
        uid, firma = (token or "").strip().split(".", 1)
        if not hmac.compare_digest(firma, _firma(uid)):
            return None
        return uuid.UUID(uid)
    except (ValueError, AttributeError):
        return None


def url_baja(usuario_id: uuid.UUID) -> str:
    return f"{settings.FRONTEND_URL.rstrip('/')}/unsubscribe?token={token_baja(usuario_id)}"


def _filtro_clientes(query, buscar: Optional[str], suscritos: Optional[bool]):
    query = query.where(Usuario.rol == "client", Usuario.activo.is_(True))
    if buscar:
        term = f"%{escapar_like(sanitizar_texto(buscar.strip(), max_length=100))}%"
        query = query.where(
            or_(
                Usuario.email.ilike(term, escape="\\"),
                Usuario.nombre.ilike(term, escape="\\"),
                Usuario.apellido.ilike(term, escape="\\"),
                func.concat(Usuario.nombre, " ", Usuario.apellido).ilike(term, escape="\\"),
            )
        )
    if suscritos is not None:
        query = query.where(Usuario.acepta_promociones.is_(suscritos))
    return query


async def listar_clientes(
    db: AsyncSession,
    pagina: int = 1,
    por_pagina: int = 50,
    buscar: Optional[str] = None,
    suscritos: Optional[bool] = None,
) -> dict:
    base = _filtro_clientes(select(Usuario), buscar, suscritos)
    total = (await db.execute(select(func.count()).select_from(base.subquery()))).scalar() or 0
    total_suscritos = (
        await db.execute(
            select(func.count()).select_from(
                _filtro_clientes(select(Usuario), None, True).subquery()
            )
        )
    ).scalar() or 0

    pedidos = (
        select(Orden.usuario_id, func.count(Orden.id).label("pedidos"))
        .group_by(Orden.usuario_id)
        .subquery()
    )
    query = (
        _filtro_clientes(
            select(Usuario, func.coalesce(pedidos.c.pedidos, 0)).outerjoin(
                pedidos, pedidos.c.usuario_id == Usuario.id
            ),
            buscar,
            suscritos,
        )
        .order_by(Usuario.created_at.desc())
        .offset((pagina - 1) * por_pagina)
        .limit(por_pagina)
    )
    rows = (await db.execute(query)).all()
    return {
        "items": [
            {
                "id": u.id,
                "nombre": u.nombre,
                "apellido": u.apellido,
                "email": u.email,
                "telefono": u.telefono,
                "email_verificado": u.email_verificado,
                "acepta_promociones": u.acepta_promociones,
                "pedidos": int(n or 0),
                "created_at": u.created_at,
            }
            for u, n in rows
        ],
        "total": total,
        "total_suscritos": total_suscritos,
        "pagina": pagina,
        "paginas": math.ceil(total / por_pagina) if total else 0,
    }


async def enviar_promocion(db: AsyncSession, admin: Usuario, data) -> dict:
    """data: PromocionRequest. Devuelve conteos del envío."""
    if not settings.RESEND_API_KEY:
        raise ServicioNoDisponibleError("Email sending is not configured (RESEND_API_KEY).")

    if data.destinatarios == "prueba":
        destinatarios = [{"email": admin.email, "nombre": admin.nombre, "baja_url": url_baja(admin.id)}]
        omitidos = 0
    else:
        query = _filtro_clientes(select(Usuario), None, True)
        if data.destinatarios == "seleccionados":
            ids = list(dict.fromkeys(data.usuario_ids or []))
            if not ids:
                raise ValidacionError("Select at least one customer.")
            query = query.where(Usuario.id.in_(ids))
        usuarios = (await db.execute(query.order_by(Usuario.created_at))).scalars().all()
        omitidos = (len(set(data.usuario_ids or [])) - len(usuarios)) if data.destinatarios == "seleccionados" else 0
        if not usuarios:
            raise ValidacionError("None of the selected customers accepts promotional emails.")
        if len(usuarios) > MAX_DESTINATARIOS:
            raise ValidacionError(f"Too many recipients ({len(usuarios)}). The limit per send is {MAX_DESTINATARIOS}.")
        destinatarios = [
            {"email": u.email, "nombre": u.nombre, "baja_url": url_baja(u.id)} for u in usuarios
        ]

    asunto = data.asunto if data.destinatarios != "prueba" else f"[TEST] {data.asunto}"
    enviados, fallidos = await asyncio.to_thread(
        email_service.enviar_promocion_lote,
        destinatarios,
        asunto=asunto,
        titulo=data.titulo,
        mensaje=data.mensaje,
        boton_texto=data.boton_texto,
        boton_url=data.boton_url,
        imagen_url=data.imagen_url,
    )
    return {
        "destinatarios": len(destinatarios),
        "enviados": enviados,
        "fallidos": fallidos,
        "omitidos": max(omitidos, 0),
    }


async def dar_de_baja(db: AsyncSession, token: str) -> bool:
    usuario_id = usuario_de_token(token)
    if not usuario_id:
        return False
    usuario = await db.get(Usuario, usuario_id)
    if not usuario:
        return False
    if usuario.acepta_promociones:
        usuario.acepta_promociones = False
        await db.commit()
    return True
