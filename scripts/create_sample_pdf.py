"""
Generador de archivos PDF multipágina con la biblioteca estándar de Python.
Crea documentos PDF válidos y ligeros para pruebas de carga en MinIO y visor Canvas.
"""
import sys
from pathlib import Path


def generate_simple_pdf(output_path: Path, title: str, subtitle: str) -> None:
    # Contenido de las páginas
    p1_text = f"BT /F1 22 Tf 72 710 Td ({title}) Tj /F1 12 Tf 0 -30 Td ({subtitle}) Tj /F1 10 Tf 0 -40 Td (Universidad Tecnologica de Panama - Biblioteca Digital) Tj 0 -20 Td (Protegido bajo la Ley 15 de 1994 de Derecho de Autor) Tj ET"
    p2_text = "BT /F1 18 Tf 72 710 Td (Capitulo 1: Fundamentos de Arquitectura) Tj /F1 11 Tf 0 -30 Td (Este documento demuestra el renderizado exclusivo sobre elementos canvas.) Tj 0 -20 Td (No expone el flujo binario mediante etiquetas iframe ni descarga directa.) Tj 0 -20 Td (El acceso se otorga mediante una Presigned URL efimera de 60 segundos.) Tj ET"
    p3_text = "BT /F1 18 Tf 72 710 Td (Capitulo 2: Cumplimiento de la Ley 81 de 2019) Tj /F1 11 Tf 0 -30 Td (Auditoria tecnica: se registra la IP y el User-Agent del estudiante.) Tj 0 -20 Td (Los tokens JWT permiten control de acceso basado en roles RBAC.) Tj 0 -40 Td (Fin del documento academico de prueba - UTP 2026.) Tj ET"

    pages_text = [p1_text, p2_text, p3_text]

    # Construcción de objetos PDF
    objects = []
    
    # Obj 1: Catalog
    objects.append("<< /Type /Catalog /Pages 2 0 R >>")
    # Obj 2: Pages
    objects.append("<< /Type /Pages /Kids [3 0 R 5 0 R 7 0 R] /Count 3 >>")
    
    # Page 1
    objects.append("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 9 0 R >> >> >>")
    objects.append(f"<< /Length {len(p1_text)} >>\nstream\n{p1_text}\nendstream")
    
    # Page 2
    objects.append("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 6 0 R /Resources << /Font << /F1 9 0 R >> >> >>")
    objects.append(f"<< /Length {len(p2_text)} >>\nstream\n{p2_text}\nendstream")
    
    # Page 3
    objects.append("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 8 0 R /Resources << /Font << /F1 9 0 R >> >> >>")
    objects.append(f"<< /Length {len(p3_text)} >>\nstream\n{p3_text}\nendstream")
    
    # Obj 9: Font Helvetica
    objects.append("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")

    # Armado del archivo con tabla xref
    header = "%PDF-1.4\n"
    body = ""
    offsets = []

    pos = len(header.encode('latin1'))
    for i, obj in enumerate(objects, start=1):
        offsets.append(pos)
        obj_str = f"{i} 0 obj\n{obj}\nendobj\n"
        body += obj_str
        pos += len(obj_str.encode('latin1'))

    xref_pos = pos
    xref = f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n"
    for off in offsets:
        xref += f"{off:010d} 00000 n \n"

    trailer = f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n"

    full_pdf = (header + body + xref + trailer).encode('latin1')
    output_path.write_bytes(full_pdf)
    print(f"[PDF] Archivo de prueba creado: {output_path} ({len(full_pdf)} bytes)")


if __name__ == "__main__":
    out = Path(__file__).parent / "libro_muestra_utp.pdf"
    generate_simple_pdf(
        out,
        title="Sistemas Distribuidos y Microservicios - UTP",
        subtitle="Guia de Arquitectura y Seguridad Documental"
    )
