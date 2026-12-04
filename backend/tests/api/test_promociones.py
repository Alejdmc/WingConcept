"""Correos de promociones: enlace de baja firmado, HTML escapado y envío por lotes."""
import uuid
from unittest.mock import patch

import pytest
from pydantic import ValidationError

from app.schemas.promocion import PromocionRequest
from app.services import promociones_service as ps
from app.services.email_service import email_service


def test_token_baja_roundtrip_y_manipulado():
    uid = uuid.uuid4()
    token = ps.token_baja(uid)
    assert ps.usuario_de_token(token) == uid
    otro = ps.token_baja(uuid.uuid4()).split(".")[1]
    assert ps.usuario_de_token(f"{uid}.{otro}") is None
    assert ps.usuario_de_token("basura") is None
    assert ps.usuario_de_token("") is None


def test_html_escapa_texto_del_admin():
    html = email_service._promocion_html(
        nombre="<b>Ana</b>",
        titulo="Oferta <script>",
        mensaje="Línea 1\nLínea 2\n\n<img src=x onerror=alert(1)>",
        boton_texto="Comprar",
        boton_url="https://wingconcept.com/parts?a=1&b=2",
        imagen_url=None,
        baja_url="https://wingconcept.com/unsubscribe?token=abc",
    )
    assert "<script>" not in html and "&lt;script&gt;" in html
    assert "<img src=x" not in html
    assert "&lt;b&gt;Ana&lt;/b&gt;" in html
    assert "Línea 1<br>Línea 2" in html
    assert "https://wingconcept.com/parts?a=1&amp;b=2" in html
    assert "unsubscribe?token=abc" in html
    assert "please do not reply" not in html


def test_envio_por_lotes_de_100():
    destinatarios = [
        {"email": f"c{i}@example.com", "nombre": f"C{i}", "baja_url": f"https://x/unsubscribe?token={i}"}
        for i in range(230)
    ]
    with patch("app.services.email_service.settings.RESEND_API_KEY", "re_test"), \
         patch("app.services.email_service.resend.Batch.send") as send, \
         patch("time.sleep"):
        enviados, fallidos = email_service.enviar_promocion_lote(
            destinatarios, asunto="Promo", titulo=None, mensaje="Hola"
        )
    assert (enviados, fallidos) == (230, 0)
    assert [len(c.args[0]) for c in send.call_args_list] == [100, 100, 30]
    primero = send.call_args_list[0].args[0][0]
    assert primero["to"] == ["c0@example.com"]
    assert primero["headers"]["List-Unsubscribe"] == "<https://x/unsubscribe?token=0>"


def test_lote_fallido_se_cuenta():
    destinatarios = [{"email": "a@example.com", "nombre": "A", "baja_url": "https://x/u"}]
    with patch("app.services.email_service.settings.RESEND_API_KEY", "re_test"), \
         patch("app.services.email_service.resend.Batch.send", side_effect=RuntimeError("boom")):
        assert email_service.enviar_promocion_lote(destinatarios, asunto="P", titulo=None, mensaje="x") == (0, 1)


@pytest.mark.parametrize("campo", ["boton_url", "imagen_url"])
def test_solo_enlaces_https(campo):
    with pytest.raises(ValidationError):
        PromocionRequest(asunto="Promo", mensaje="Hola", **{campo: "javascript:alert(1)"})
    ok = PromocionRequest(asunto="Promo", mensaje="Hola", **{campo: "https://wingconcept.com"})
    assert getattr(ok, campo) == "https://wingconcept.com"


def test_mensaje_conserva_parrafos():
    req = PromocionRequest(asunto="Promo", mensaje="Uno\n\nDos")
    assert "\n\n" in req.mensaje
