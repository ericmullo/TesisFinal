"""Diagnóstico de una consulta Aval QA. Lee credenciales del entorno; no las guarda."""

import base64
import json
import os
import sys
import urllib.error
import urllib.request


URL = "https://api-test.avalburo.com/services/V8/getWebService"
CEDULA_QA = sys.argv[1] if len(sys.argv) > 1 else "0100062181"
usuario = os.environ.get("AVAL_BURO_USUARIO", "")
clave = os.environ.get("AVAL_BURO_CLAVE", "")

if not usuario or not clave:
    sys.exit("Faltan AVAL_BURO_USUARIO o AVAL_BURO_CLAVE en esta terminal.")
if not CEDULA_QA.isdigit() or len(CEDULA_QA) != 10:
    sys.exit("La cédula QA debe tener 10 dígitos.")

print("Usuario QA exacto:", usuario == "WSTEST-COOP15ABRIL")
print("Longitud de clave cargada:", len(clave))
print("Clave sin espacios extremos:", clave == clave.strip())
print("Clave solo ASCII:", clave.isascii())

cuerpo = {
    "origin": "webservice",
    "request": {
        "codigoProducto": "D1360",
        "datosEntrada": [
            {"clave": "tipoIdentificacionSujeto", "valor": "C"},
            {"clave": "identificacionSujeto", "valor": CEDULA_QA},
        ],
    },
}
autorizacion = base64.b64encode(f"{usuario}:{clave}".encode()).decode()
peticion = urllib.request.Request(
    URL,
    data=json.dumps(cuerpo).encode(),
    headers={
        "Authorization": "Basic " + autorizacion,
        "Content-Type": "application/json",
    },
    method="POST",
)

try:
    with urllib.request.urlopen(peticion, timeout=35) as respuesta:
        http = respuesta.status
        datos = respuesta.read(3_000_000)
except urllib.error.HTTPError as error:
    http = error.code
    datos = error.read(3_000_000)
except urllib.error.URLError as error:
    sys.exit(f"No hubo respuesta HTTP de Aval: {error.reason}")

try:
    contenido = json.loads(datos)
except (json.JSONDecodeError, UnicodeDecodeError):
    contenido = {}

print("HTTP:", http)
print("Código Aval:", contenido.get("responseCode") or "sin código")
print("Estado:", contenido.get("status") or "sin estado")
print("¿Entregó informe?:", isinstance(contenido.get("result"), dict))
if contenido.get("result") is None:
    mensaje = contenido.get("message")
    if isinstance(mensaje, str):
        print("Mensaje Aval:", mensaje[:180])
else:
    informe = contenido["result"]

    def primer_registro(nombre):
        segmento = informe.get(nombre)
        if isinstance(segmento, list) and segmento and isinstance(segmento[0], dict):
            return segmento[0]
        if isinstance(segmento, dict):
            return segmento
        return {}

    def numero_o_ausente(valor):
        texto = str(valor) if valor is not None else ""
        return texto if texto.replace(".", "", 1).isdigit() else "No disponible"

    score = primer_registro("scoreFinanciero")
    print("Segmento scoreFinanciero presente:", "scoreFinanciero" in informe)
    print("Aval scoreFinanciero.score425:", numero_o_ausente(score.get("score425")))
    print("Aval scoreFinanciero.score:", numero_o_ausente(score.get("score")))
    if "score425" not in score and score:
        print("Campos del segmento scoreFinanciero:", ", ".join(score.keys()))
    print("Aval deudaVigenteTotal.totalDeuda:",
          numero_o_ausente(primer_registro("deudaVigenteTotal").get("totalDeuda")))
    print("Aval gastoFinanciero.cuotaEstimadaTitular:",
          numero_o_ausente(primer_registro("gastoFinanciero").get("cuotaEstimadaTitular")))
    print("Aval indicadoresDeuda.valorVencidoTotal:",
          numero_o_ausente(primer_registro("indicadoresDeuda").get("valorVencidoTotal")))
    print("Aval deudaVigenteTotal.valorVencido:",
          numero_o_ausente(primer_registro("deudaVigenteTotal").get("valorVencido")))
