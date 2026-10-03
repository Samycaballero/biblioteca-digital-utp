"""
Script de Inicialización de Datos de Demostración para la Sustentación de Tesis.
Puebla el sistema con usuarios, roles, categorías, autores y libros con PDFs reales en MinIO.
"""
import sys
import io
import urllib.request
import json
from pathlib import Path
from create_sample_pdf import generate_simple_pdf

GATEWAY_URL = "http://localhost:8000/api/v1"


def make_request(url: str, method: str = "GET", data: dict = None, token: str = None, headers_extra: dict = None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if headers_extra:
        headers.update(headers_extra)

    body_bytes = json.dumps(data).encode("utf-8") if data else None
    req = urllib.request.Request(url, data=body_bytes, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        err_body = err.read().decode("utf-8")
        try:
            return {"error": True, "status": err.code, "detail": json.loads(err_body)}
        except Exception:
            return {"error": True, "status": err.code, "detail": err_body}
    except Exception as exc:
        return {"error": True, "detail": str(exc)}


def upload_book_multipart(url: str, token: str, fields: dict, pdf_path: Path):
    boundary = "----WebKitFormBoundary7MA4YWxkTrZu0gW"
    body = io.BytesIO()

    # Campos de texto
    for key, val in fields.items():
        body.write(f"--{boundary}\r\n".encode("utf-8"))
        body.write(f'Content-Disposition: form-data; name="{key}"\r\n\r\n'.encode("utf-8"))
        body.write(f"{val}\r\n".encode("utf-8"))

    # Archivo PDF
    pdf_bytes = pdf_path.read_bytes()
    body.write(f"--{boundary}\r\n".encode("utf-8"))
    body.write(f'Content-Disposition: form-data; name="file"; filename="{pdf_path.name}"\r\n'.encode("utf-8"))
    body.write(b"Content-Type: application/pdf\r\n\r\n")
    body.write(pdf_bytes)
    body.write(b"\r\n")

    # Cierre
    body.write(f"--{boundary}--\r\n".encode("utf-8"))
    body_data = body.getvalue()

    headers = {
        "Content-Type": f"multipart/form-data; boundary={boundary}",
        "Content-Length": str(len(body_data)),
        "Authorization": f"Bearer {token}",
    }

    req = urllib.request.Request(url, data=body_data, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        err_body = err.read().decode("utf-8")
        return {"error": True, "status": err.code, "detail": err_body}


def main():
    print("=" * 60)
    print("INICIALIZADOR DE DATOS DE DEMOSTRACIÓN - BIBLIOTECA DIGITAL UTP")
    print("=" * 60)

    # 1. Verificar si el Gateway está activo
    health = make_request(f"{GATEWAY_URL.replace('/api/v1', '')}/health")
    if health.get("error"):
        print("[AVISO] El API Gateway no parece estar activo en http://localhost:8000.")
        print("Asegúrate de haber iniciado los contenedores con 'docker compose up -d'.")
        return

    print("[1/5] API Gateway respondiendo saludablemente.")

    # 2. Registrar / Autenticar Administrador
    print("[2/5] Configurando usuario Administrador...")
    admin_creds = {"email": "admin@utp.ac.pa", "password": "admin123"}
    make_request(
        f"{GATEWAY_URL}/auth/register",
        method="POST",
        data={
            "email": admin_creds["email"],
            "password": admin_creds["password"],
            "first_name": "Coordinador",
            "last_name": "Biblioteca",
            "role_name": "ADMIN",
        },
    )
    admin_login = make_request(f"{GATEWAY_URL}/auth/login", method="POST", data=admin_creds)
    admin_token = admin_login.get("access_token")

    if not admin_token:
        print(f"[ERROR] No se pudo obtener sesión de administrador: {admin_login}")
        return
    print("  -> Administrador autenticado: admin@utp.ac.pa (Clave: admin123)")

    # 3. Registrar / Autenticar Estudiante
    print("[3/5] Configurando usuario Estudiante...")
    student_creds = {"email": "estudiante@utp.ac.pa", "password": "estudiante123"}
    make_request(
        f"{GATEWAY_URL}/auth/register",
        method="POST",
        data={
            "email": student_creds["email"],
            "password": student_creds["password"],
            "first_name": "Carlos",
            "last_name": "Sánchez",
            "role_name": "STUDENT",
        },
    )
    student_login = make_request(f"{GATEWAY_URL}/auth/login", method="POST", data=student_creds)
    student_token = student_login.get("access_token")
    print("  -> Estudiante autenticado: estudiante@utp.ac.pa (Clave: estudiante123)")

    # 4. Obtener o crear categorías y autores
    print("[4/5] Verificando categorías y autores...")
    categories = make_request(f"{GATEWAY_URL}/catalog/categories")
    cat_id = 1
    if isinstance(categories, list) and len(categories) > 0:
        cat_id = categories[0]["id"]
    else:
        new_cat = make_request(
            f"{GATEWAY_URL}/catalog/categories",
            method="POST",
            data={"name": "Ingeniería de Sistemas y Computación", "description": "Sistemas Distribuidos e IA"},
            token=admin_token,
        )
        cat_id = new_cat.get("id", 1)

    author = make_request(
        f"{GATEWAY_URL}/catalog/authors",
        method="POST",
        data={"full_name": "Dr. Alexis Tejedor", "biography": "Profesor e Investigador UTP"},
        token=admin_token,
    )
    author_id = author.get("id", 1)

    # 5. Generar y Subir Libros con PDF
    print("[5/5] Generando y subiendo libros con PDFs reales a MinIO S3...")
    pdf_path = Path(__file__).parent / "libro_muestra_utp.pdf"
    if not pdf_path.exists():
        generate_simple_pdf(pdf_path, "Sistemas Distribuidos", "Arquitectura UTP")

    sample_books = [
        {
            "title": "Sistemas Distribuidos y Microservicios en la Nube",
            "category_id": cat_id,
            "publication_year": 2026,
            "author_ids": str(author_id),
            "publisher": "Editorial Tecnológica UTP",
            "isbn": "978-9962-11-001-2",
            "description": "Texto guía sobre topologías desacopladas, bases de datos por servicio y mitigación de descargas con tickets efímeros HMAC-SHA256.",
        },
        {
            "title": "Optimización y Gestión de Operaciones Industriales",
            "category_id": cat_id,
            "publication_year": 2025,
            "author_ids": str(author_id),
            "publisher": "Editorial Tecnológica UTP",
            "isbn": "978-9962-11-002-9",
            "description": "Metodologías cuantitativas para el análisis de cadenas de suministro y programación de operaciones en plantas industriales.",
        },
    ]

    for b in sample_books:
        res = upload_book_multipart(f"{GATEWAY_URL}/catalog/books/upload", admin_token, b, pdf_path)
        if res.get("error"):
            print(f"  -> Nota al subir '{b['title']}': {res.get('detail')}")
        else:
            print(f"  -> Libro cargado en MinIO y Catálogo: '{b['title']}' (ID: {res.get('id')})")

    print("\n" + "=" * 60)
    print("¡SISTEMA LISTO PARA DEMOSTRACIÓN Y SUSTENTACIÓN!")
    print("=" * 60)
    print("Credenciales preconfiguradas:")
    print("  * Administrador: admin@utp.ac.pa      | Clave: admin123")
    print("  * Estudiante:    estudiante@utp.ac.pa | Clave: estudiante123")
    print("Frontend SPA:   http://localhost:5173")
    print("API Gateway:    http://localhost:8000/docs")
    print("MinIO Console:  http://localhost:9001 (minioadmin / minioadmin)")
    print("=" * 60)


if __name__ == "__main__":
    main()
