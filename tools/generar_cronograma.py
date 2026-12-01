#!/usr/bin/env python3
"""Genera data/cronograma.json desde la tabla oficial de SUNAT.

Uso:
    python3 tools/generar_cronograma.py                      # descarga la página oficial
    python3 tools/generar_cronograma.py pagina_guardada.html # usa un HTML ya descargado

Revisar y volver a correr al inicio de cada año (el cronograma cambia cada año).
"""
import datetime
import json
import os
import re
import sys
import urllib.request

URL = "https://www.sunat.gob.pe/orientacion/cronogramas/2026/cObligacionMensual2026.html"
SALIDA = os.path.join(os.path.dirname(__file__), "..", "data", "cronograma.json")
MES = {"Ene": 1, "Feb": 2, "Mar": 3, "Abr": 4, "May": 5, "Jun": 6, "Jul": 7,
       "Ago": 8, "Set": 9, "Sep": 9, "Oct": 10, "Nov": 11, "Dic": 12}
COLUMNAS = ["0", "1", "2y3", "4y5", "6y7", "8y9", "BC"]  # BC = buenos contribuyentes y UESP


def limpiar(celda):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", celda)).replace("&nbsp;", " ").strip()


def main():
    if len(sys.argv) > 1:
        html = open(sys.argv[1], encoding="utf-8", errors="ignore").read()
    else:
        req = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0"})
        html = urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "ignore")

    tabla = html[html.find("<table"):]
    tabla = tabla[: tabla.find("</table>")]
    periodos = []
    for fila in re.findall(r"<tr.*?</tr>", tabla, re.S):
        celdas = [limpiar(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", fila, re.S)]
        m = re.match(r"^(Ene|Feb|Mar|Abr|May|Jun|Jul|Ago|Set|Sep|Oct|Nov|Dic)-(\d{4})$", celdas[0]) if celdas else None
        if not m:
            continue
        mes_p, anio_p = MES[m.group(1)], int(m.group(2))
        venc = {}
        for col, texto in zip(COLUMNAS, celdas[1:8]):
            d = re.match(r"^(\d{1,2}) ([A-Za-z]{3})(?: (\d{4}))?$", texto)
            if not d:
                sys.exit(f"Celda no reconocida en {celdas[0]}: {texto!r}")
            mes = MES[d.group(2)]
            anio = int(d.group(3)) if d.group(3) else (anio_p if mes > mes_p else anio_p + 1)
            venc[col] = datetime.date(anio, mes, int(d.group(1))).isoformat()
        periodos.append({"periodo": f"{anio_p}-{mes_p:02d}", "etiqueta": celdas[0], "venc": venc})

    if len(periodos) != 12:
        sys.exit(f"Se esperaban 12 períodos y se leyeron {len(periodos)}")

    datos = {
        "fuente": "SUNAT, Cronograma de obligaciones mensuales - Ejercicio 2026",
        "url": URL,
        "base_legal": "Anexo I de la Resolución de Superintendencia N° 281-2022/SUNAT",
        "descargado": datetime.date.today().isoformat(),
        "grupos": {"0": "0", "1": "1", "2": "2y3", "3": "2y3", "4": "4y5", "5": "4y5",
                   "6": "6y7", "7": "6y7", "8": "8y9", "9": "8y9"},
        "periodos": periodos,
    }
    with open(SALIDA, "w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"OK: {len(periodos)} períodos -> {os.path.abspath(SALIDA)}")


if __name__ == "__main__":
    main()
