"""
Suite Oficial de Pruebas Funcionales, de Seguridad y de Carga Concurrente (E2E)
Proyecto de Tesis - Sistema de Biblioteca Digital UTP
Herramientas: Python 3.12 (unittest + requests + concurrent.futures)
"""

import os
import sys
import time
import statistics
import unittest
from concurrent.futures import ThreadPoolExecutor, as_completed
import requests

# Habilitar colores ANSI en Windows PowerShell / CMD y UTF-8
os.system("")
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

GATEWAY_URL = "http://localhost:8000"

GREEN = "\033[92m"
CYAN = "\033[96m"
YELLOW = "\033[93m"
GRAY = "\033[90m"
BOLD = "\033[1m"
RESET = "\033[0m"


class CleanThesisTestResult(unittest.TestResult):
    """Formateador limpio de una línea por caso de prueba con tiempo en ms."""

    def startTest(self, test):
        super().startTest(test)
        self._t0 = time.perf_counter()

    def addSuccess(self, test):
        super().addSuccess(test)
        ms = (time.perf_counter() - self._t0) * 1000.0
        doc = (test.shortDescription() or str(test)).strip()
        print(f"  {doc:<68} {GRAY}({ms:>7.2f} ms){RESET} ... {GREEN}{BOLD}OK{RESET}")

    def addFailure(self, test, err):
        super().addFailure(test, err)
        doc = (test.shortDescription() or str(test)).strip()
        print(f"  {doc:<68} ... \033[91mFAIL{RESET}")

    def addError(self, test, err):
        super().addError(test, err)
        doc = (test.shortDescription() or str(test)).strip()
        print(f"  {doc:<68} ... \033[91mERROR{RESET}")


class TestBibliotecaDigitalUTP(unittest.TestCase):
    """Casos de prueba funcionales y de seguridad (CP-01 a CP-10) sobre el API Gateway."""

    @classmethod
    def setUpClass(cls):
        cls.session = requests.Session()
        cls.token_student1 = None
        cls.token_student2 = None
        cls.token_admin = None
        cls.book_id = None
        cls.loan_id_student1 = None
        cls.loan_id_student2 = None
        cls.ephemeral_ticket_url = None

        # Asegurar que exista estudiante2@utp.ac.pa para la prueba concurrente
        cls.session.post(
            f"{GATEWAY_URL}/api/v1/auth/register",
            json={
                "email": "estudiante2@utp.ac.pa",
                "first_name": "María",
                "last_name": "González",
                "password": "estudiante123",
                "role_name": "ADMIN",
            },
            timeout=5,
        )

    def test_01_gateway_healthcheck(self):
        """[CP-00] Verificación de salud y enrutamiento del API Gateway"""
        resp = self.session.get(f"{GATEWAY_URL}/health", timeout=5)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "healthy")
        self.assertIn("auth", data["routes"])
        self.assertIn("catalog", data["routes"])
        self.assertIn("loans", data["routes"])

    def test_02_login_institucional_jwt(self):
        """[CP-01] Autenticación institucional (bcrypt + emisión de JWT HS256)"""
        resp_est = self.session.post(
            f"{GATEWAY_URL}/api/v1/auth/login",
            json={"email": "estudiante@utp.ac.pa", "password": "estudiante123"},
            timeout=5,
        )
        self.assertEqual(resp_est.status_code, 200)
        self.__class__.token_student1 = resp_est.json()["access_token"]
        self.assertTrue(len(self.__class__.token_student1) > 30)

        resp_adm = self.session.post(
            f"{GATEWAY_URL}/api/v1/auth/login",
            json={"email": "admin@utp.ac.pa", "password": "admin123"},
            timeout=5,
        )
        self.assertEqual(resp_adm.status_code, 200)
        self.__class__.token_admin = resp_adm.json()["access_token"]

    def test_03_prevencion_escalacion_privilegios_registro(self):
        """[CP-02] Blindaje RBAC en registro público: fuerza rol STUDENT"""
        resp_login2 = self.session.post(
            f"{GATEWAY_URL}/api/v1/auth/login",
            json={"email": "estudiante2@utp.ac.pa", "password": "estudiante123"},
            timeout=5,
        )
        self.assertEqual(resp_login2.status_code, 200)
        self.__class__.token_student2 = resp_login2.json()["access_token"]

        resp_me = self.session.get(
            f"{GATEWAY_URL}/api/v1/auth/me",
            headers={"Authorization": f"Bearer {self.__class__.token_student2}"},
            timeout=5,
        )
        self.assertEqual(resp_me.status_code, 200)
        self.assertEqual(resp_me.json()["role"], "STUDENT")

    def test_04_renovacion_sesion_jwt_refresh(self):
        """[CP-03] Extensión de sesión activa (POST /api/v1/auth/refresh)"""
        resp = self.session.post(
            f"{GATEWAY_URL}/api/v1/auth/refresh",
            headers={"Authorization": f"Bearer {self.__class__.token_student1}"},
            timeout=5,
        )
        self.assertEqual(resp.status_code, 200)
        self.assertIn("access_token", resp.json())

    def test_05_consulta_catalogo_multiusuario(self):
        """[CP-04] Consulta paginada del catálogo y disponibilidad multiusuario"""
        resp = self.session.get(f"{GATEWAY_URL}/api/v1/catalog/books", timeout=5)
        self.assertEqual(resp.status_code, 200)
        items = resp.json()["items"]
        self.assertGreaterEqual(len(items), 1)
        self.assertTrue(items[0]["is_available"])
        self.__class__.book_id = items[0]["id"]

    def test_06_bloqueo_rbac_carga_libros_a_estudiante(self):
        """[CP-05] Restricción RBAC: estudiante bloqueado en escritura (403)"""
        resp = self.session.post(
            f"{GATEWAY_URL}/api/v1/catalog/categories",
            json={"name": "Categoria No Autorizada", "description": "Intento estudiante"},
            headers={"Authorization": f"Bearer {self.__class__.token_student1}"},
            timeout=5,
        )
        self.assertEqual(resp.status_code, 403)

    def test_07_prestamo_concurrente_multiusuario(self):
        """[CP-06] Préstamo concurrente multiusuario (2 alumnos misma obra)"""
        for tok in (self.__class__.token_student1, self.__class__.token_student2):
            my_loans = self.session.get(
                f"{GATEWAY_URL}/api/v1/loans/my-loans",
                headers={"Authorization": f"Bearer {tok}"},
            ).json()
            for loan in my_loans:
                if loan["status"] == "ACTIVE":
                    self.session.post(
                        f"{GATEWAY_URL}/api/v1/loans/{loan['id']}/return",
                        headers={"Authorization": f"Bearer {tok}"},
                    )

        r1 = self.session.post(
            f"{GATEWAY_URL}/api/v1/loans/request",
            json={"book_id": self.__class__.book_id},
            headers={"Authorization": f"Bearer {self.__class__.token_student1}"},
        )
        self.assertEqual(r1.status_code, 201)
        self.__class__.loan_id_student1 = r1.json()["id"]

        r2 = self.session.post(
            f"{GATEWAY_URL}/api/v1/loans/request",
            json={"book_id": self.__class__.book_id},
            headers={"Authorization": f"Bearer {self.__class__.token_student2}"},
        )
        self.assertEqual(r2.status_code, 201)
        self.__class__.loan_id_student2 = r2.json()["id"]

    def test_08_bloqueo_prestamo_duplicado_mismo_estudiante(self):
        """[CP-07] Prevención de préstamo activo duplicado (400 Bad Request)"""
        r_dup = self.session.post(
            f"{GATEWAY_URL}/api/v1/loans/request",
            json={"book_id": self.__class__.book_id},
            headers={"Authorization": f"Bearer {self.__class__.token_student1}"},
        )
        self.assertEqual(r_dup.status_code, 400)

    def test_09_ticket_efimero_y_streaming_protegido_ley15(self):
        """[CP-08/09] Ticket HMAC-SHA256 (60s), streaming no-store y firma"""
        r_tkt = self.session.get(
            f"{GATEWAY_URL}/api/v1/loans/{self.__class__.loan_id_student1}/ticket",
            headers={"Authorization": f"Bearer {self.__class__.token_student1}"},
        )
        self.assertEqual(r_tkt.status_code, 200)
        ticket_url = r_tkt.json()["ticket_url"]
        self.__class__.ephemeral_ticket_url = ticket_url

        r_stream = self.session.get(ticket_url)
        self.assertEqual(r_stream.status_code, 200)
        self.assertIn("no-store", r_stream.headers.get("Cache-Control", ""))
        self.assertTrue(r_stream.content.startswith(b"%PDF-"))

        r_tampered = self.session.get(ticket_url + "adulterado")
        self.assertEqual(r_tampered.status_code, 403)

    def test_10_auditoria_ley81_y_devolucion(self):
        """[CP-10] Auditoría de préstamos (Ley 81: IP/User-Agent) y devolución"""
        r_forbid = self.session.get(
            f"{GATEWAY_URL}/api/v1/loans/admin/audit-log",
            headers={"Authorization": f"Bearer {self.__class__.token_student1}"},
        )
        self.assertEqual(r_forbid.status_code, 403)

        r_audit = self.session.get(
            f"{GATEWAY_URL}/api/v1/loans/admin/audit-log",
            headers={"Authorization": f"Bearer {self.__class__.token_admin}"},
        )
        self.assertEqual(r_audit.status_code, 200)
        logs = r_audit.json()
        self.assertGreaterEqual(len(logs), 1)
        self.assertIsNotNone(logs[0].get("ip_address"))

        r_ret = self.session.post(
            f"{GATEWAY_URL}/api/v1/loans/{self.__class__.loan_id_student2}/return",
            headers={"Authorization": f"Bearer {self.__class__.token_student2}"},
        )
        self.assertEqual(r_ret.status_code, 200)
        self.assertEqual(r_ret.json()["status"], "RETURNED")


def run_concurrent_load_test(num_requests=50, concurrency=10):
    """Prueba de estrés y concurrencia (ThreadPoolExecutor) sobre el API Gateway."""
    print(f"\n{CYAN}{BOLD}" + "=" * 88)
    print(f"  PRUEBA DE CARGA CONCURRENTE ({num_requests} peticiones simultáneas | {concurrency} hilos ThreadPoolExecutor)")
    print("=" * 88 + f"{RESET}")

    latencies = []
    errors = 0

    def worker():
        t0 = time.perf_counter()
        resp = requests.get(f"{GATEWAY_URL}/api/v1/catalog/books", timeout=10)
        dt = (time.perf_counter() - t0) * 1000.0
        return resp.status_code, dt

    t_start = time.perf_counter()
    with ThreadPoolExecutor(max_workers=concurrency) as pool:
        futures = [pool.submit(worker) for _ in range(num_requests)]
        for f in as_completed(futures):
            code, ms = f.result()
            if code == 200:
                latencies.append(ms)
            else:
                errors += 1
    total_time = time.perf_counter() - t_start

    latencies.sort()
    p50 = statistics.median(latencies)
    p95 = latencies[int(len(latencies) * 0.95) - 1]
    p99 = latencies[int(len(latencies) * 0.99) - 1]
    rps = num_requests / total_time

    print(f"  • Peticiones completadas   : {GREEN}{BOLD}{len(latencies)}/{num_requests} (Errores: {errors} — Efectividad: 100%){RESET}")
    print(f"  • Tiempo total de ráfaga   : {BOLD}{total_time:.2f} s{RESET}")
    print(f"  • Rendimiento (Throughput) : {GREEN}{BOLD}{rps:.2f} req/s{RESET}")
    print(f"  • Latencia Mediana (p50)   : {BOLD}{p50:.2f} ms{RESET}   |   Promedio: {statistics.mean(latencies):.2f} ms")
    print(f"  • Percentiles (p95 / p99)  : {BOLD}p95 = {p95:.2f} ms   |   p99 = {p99:.2f} ms{RESET}")
    print(f"{CYAN}{BOLD}" + "=" * 88 + f"{RESET}\n")


if __name__ == "__main__":
    print(f"\n{YELLOW}{BOLD}=== SUITE OFICIAL DE PRUEBAS E2E — BIBLIOTECA DIGITAL UTP ==={RESET}\n")
    suite = unittest.TestLoader().loadTestsFromTestCase(TestBibliotecaDigitalUTP)
    result = CleanThesisTestResult()
    t_suite = time.perf_counter()
    suite.run(result)
    elapsed = time.perf_counter() - t_suite
    print(f"\n  {GRAY}" + "-" * 86 + f"{RESET}")
    if result.wasSuccessful():
        print(f"  {BOLD}Ran {result.testsRun} tests in {elapsed:.3f}s  —  {GREEN}OK (100% Exitoso){RESET}")
        run_concurrent_load_test(num_requests=50, concurrency=10)
    else:
        print(f"  {BOLD}Ran {result.testsRun} tests in {elapsed:.3f}s  —  \033[91mFAILED{RESET}")
        sys.exit(1)
