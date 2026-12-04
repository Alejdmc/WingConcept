"""
WingConcept Backend — Usuario Endpoints
GET  /api/v1/usuarios/me
PUT  /api/v1/usuarios/me
GET  /api/v1/usuarios/me/direcciones
POST /api/v1/usuarios/me/direcciones
PUT  /api/v1/usuarios/me/direcciones/{id}
DELETE /api/v1/usuarios/me/direcciones/{id}
"""
import uuid
from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_user
from app.database import get_db
from app.schemas.usuario import (
    CambiarPasswordRequest,
    DireccionEnvioCreate,
    DireccionEnvioResponse,
    UsuarioResponse,
    UsuarioUpdate,
)
from app.schemas.cupon import CuponResponse
from app.schemas.promocion import BajaPromocionesRequest
from app.services import promociones_service
from app.services.auth_service import auth_service
from app.services.direccion_service import direccion_service
from app.services.cupon_service import cupon_service

router = APIRouter(prefix="/usuarios", tags=["Usuarios"])


@router.get("/me", response_model=UsuarioResponse)
async def obtener_perfil(current_user=Depends(get_current_user)):
    """Retorna el perfil del usuario autenticado."""
    return current_user


@router.put("/me", response_model=UsuarioResponse)
async def actualizar_perfil(
    data: UsuarioUpdate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Actualiza nombre, apellido o teléfono del usuario autenticado."""
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(current_user, key, value)
    await db.flush()
    await db.refresh(current_user)
    return UsuarioResponse.model_validate(current_user)


@router.put("/me/password", status_code=status.HTTP_200_OK)
async def cambiar_password(
    data: CambiarPasswordRequest,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Cambia la contraseña del usuario autenticado."""
    await auth_service.cambiar_password(
        db, current_user, data.password_actual, data.nueva_password
    )
    return {"message": "Contraseña actualizada correctamente."}


@router.get("/me/cupones", response_model=List[CuponResponse])
async def listar_mis_cupones(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Lista los cupones asignados al usuario autenticado."""
    return await cupon_service.listar_usuario(db, current_user.id)


@router.get("/me/direcciones", response_model=List[DireccionEnvioResponse])
async def listar_direcciones(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Lista las direcciones de envío del usuario."""
    return await direccion_service.listar(db, current_user.id)


@router.post(
    "/me/direcciones",
    response_model=DireccionEnvioResponse,
    status_code=status.HTTP_201_CREATED,
)
async def crear_direccion(
    data: DireccionEnvioCreate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Agrega una dirección de envío."""
    return await direccion_service.crear(db, current_user.id, data)


@router.put("/me/direcciones/{direccion_id}", response_model=DireccionEnvioResponse)
async def actualizar_direccion(
    direccion_id: uuid.UUID,
    data: DireccionEnvioCreate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Actualiza una dirección de envío existente."""
    return await direccion_service.actualizar(db, current_user.id, direccion_id, data)


@router.delete("/me/direcciones/{direccion_id}", status_code=status.HTTP_204_NO_CONTENT)
async def eliminar_direccion(
    direccion_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Elimina una dirección de envío."""
    await direccion_service.eliminar(db, current_user.id, direccion_id)


@router.post("/promociones/baja", status_code=status.HTTP_200_OK)
async def baja_promociones(
    data: BajaPromocionesRequest,
    db: AsyncSession = Depends(get_db),
):
    """Baja de los correos de promociones con el enlace del correo (no requiere login)."""
    from app.core.exceptions import ValidacionError

    if not await promociones_service.dar_de_baja(db, data.token):
        raise ValidacionError("This unsubscribe link is not valid.")
    return {"ok": True}
