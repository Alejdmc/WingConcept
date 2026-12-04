"""Esquemas de clientes y correos de promociones (panel admin)."""
import uuid
from typing import List, Literal, Optional

from pydantic import BaseModel, Field, field_validator

from app.utils.validators import sanitizar_texto


class PromocionRequest(BaseModel):
    asunto: str = Field(..., min_length=3, max_length=150)
    titulo: Optional[str] = Field(None, max_length=150)
    mensaje: str = Field(..., min_length=1, max_length=5000)
    boton_texto: Optional[str] = Field(None, max_length=60)
    boton_url: Optional[str] = Field(None, max_length=500)
    imagen_url: Optional[str] = Field(None, max_length=500)
    destinatarios: Literal["todos", "seleccionados", "prueba"] = "prueba"
    usuario_ids: Optional[List[uuid.UUID]] = Field(None, max_length=2000)

    @field_validator("asunto", "titulo", "boton_texto")
    @classmethod
    def limpiar_linea(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        v = sanitizar_texto(v, max_length=150)
        return v or None

    @field_validator("mensaje")
    @classmethod
    def limpiar_mensaje(cls, v: str) -> str:
        v = sanitizar_texto(v, max_length=5000, multilinea=True)
        if not v:
            raise ValueError("The message is empty.")
        return v

    @field_validator("boton_url", "imagen_url")
    @classmethod
    def solo_https(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        v = v.strip()
        if not v.lower().startswith("https://"):
            raise ValueError("Links and images must start with https://")
        return v


class PromocionResponse(BaseModel):
    destinatarios: int
    enviados: int
    fallidos: int
    omitidos: int = 0


class BajaPromocionesRequest(BaseModel):
    token: str = Field(..., min_length=10, max_length=120)
