# Guía de Sustentación y Defensa de Tesis — UTP

**Proyecto:** Plataforma de Biblioteca Digital Distribuida con Seguridad Documental Criptográfica Efímera  
**Institución:** Universidad Tecnológica de Panamá (UTP)  

---

## 1. Preguntas Clave del Jurado y Respuestas de Ingeniería

### Pregunta 1: ¿Por qué una arquitectura de microservicios en lugar de un monolito tradicional?
* **Respuesta Técnica:**
  Los monolitos bibliotecarios tradicionales presentan un punto único de falla (*Single Point of Failure*) y acoplamiento severo: si el visor de documentos sufre alta demanda o falla, todo el catálogo y el sistema de autenticación colapsan. 
  Mediante una arquitectura desacoplada:
  1. **Escalabilidad independiente:** El microservicio de Catálogo (lecturas frecuentes con alta concurrencia) puede escalar horizontalmente sin necesidad de replicar el servicio de préstamos o de autenticación.
  2. **Tolerancia a fallos:** Una sobrecarga en el procesamiento de firmas criptográficas en `svc_loans` no interrumpe la navegación ni las búsquedas de los estudiantes en `svc_catalog`.
  3. **Desacoplamiento de dominios (*Bounded Contexts*):** Cada dominio de negocio (identidad, inventario bibliográfico y préstamos) opera con modelos de datos independientes.

---

### Pregunta 2: ¿Por qué se utilizó el patrón *Database per Service* con esquemas dedicados en lugar de múltiples servidores de base de datos?
* **Respuesta Técnica:**
  En la literatura de patrones de microservicios (Chris Richardson), el principio cardinal es que ningún servicio acceda directamente a las tablas de otro servicio. 
  Existen dos formas de implementarlo:
  1. *Instancias físicas separadas:* Requiere múltiples servidores PostgreSQL, elevando drásticamente el consumo de RAM, licencias y complejidad de orquestación.
  2. *Esquemas aislados en una misma base de datos:* `auth_schema`, `catalog_schema` y `loans_schema`.
  **Defensa de la decisión:** Esta solución garantiza autonomía lógica total (no existen claves foráneas físicas entre esquemas distintos) y seguridad de acceso mediante usuarios o permisos restringidos, optimizando el consumo de hardware y facilitando la reproducibilidad y el despliegue del proyecto de tesis.

---

### Pregunta 3: ¿Cómo garantiza el sistema que un estudiante no descargue el PDF original del libro (Ley 15 de 1994)?
* **Respuesta Técnica:**
  El sistema aplica una estrategia de defensa en profundidad en tres capas:
  1. **Almacenamiento Privado en MinIO (S3):** El bucket `biblioteca-documentos-privados` tiene política anónima bloqueada (`none`). No existe ninguna URL pública accesible en internet.
  2. **Tickets Criptográficos Efímeros de 60 Segundos:** Solo cuando un estudiante con préstamo activo pulsa "Abrir Visor", `svc_loans` calcula una firma criptográfica **HMAC-SHA256** válida por exactamente 60 segundos. Si el enlace se comparte o se intenta reutilizar minutos después, MinIO devuelve `AccessDenied (Request has expired)`.
  3. **Renderizado en Lienzo HTML5 Canvas (sin iframes ni tags de descarga):** El visor web no usa el plugin nativo del navegador ni etiquetas `<embed>` o `<iframe>` (las cuales permiten hacer clic derecho y "Guardar como"). El flujo binario se descarga en la memoria RAM del navegador y la librería `pdfjs-dist` rasteriza vectorialmente cada página directamente sobre un `<canvas>`, deshabilitando el menú contextual y bloqueando combinaciones de teclas (`Ctrl+S`, `Ctrl+P`, `Ctrl+U`).

---

### Pregunta 4: ¿De qué manera se garantiza el cumplimiento de la Ley 81 de 2019 de Protección de Datos Personales?
* **Respuesta Técnica:**
  1. **Principio de Confidencialidad:** Las contraseñas de los estudiantes y docentes jamás se almacenan en texto claro. Se utiliza **Bcrypt con factor de costo 12**, lo cual introduce una sal (*salt*) aleatoria y resistencia matemática contra ataques de diccionario o fuerza bruta.
  2. **Minimización y Finalidad:** Los registros de auditoría técnica (`loans_schema.loans`) únicamente recopilan la dirección IP y el `User-Agent` del cliente con la finalidad estricta de prevenir sesiones simultáneas no autorizadas y mitigar incidentes de seguridad, en estricto apego al artículo 5 de la Ley 81.
  3. **Tokens JWT sin estado (Stateless):** Los tokens JWT contienen claims mínimos de identificación y rol, con caducidad finita para evitar la persistencia indefinida de sesiones en el servidor.

---

### Pregunta 5: ¿Qué ventajas técnicas aporta el uso de Bun y FastAPI 0.111+?
* **Respuesta Técnica:**
  * **FastAPI:** Ejecución asíncrona sobre Uvicorn (ASGI) combinada con el motor de validación en **Rust (Pydantic v2)** y el driver asíncrono **AsyncPG**. Esto permite procesar miles de solicitudes por segundo por hilo sin bloquear el bucle de eventos (*Event Loop*).
  * **Bun:** Proporciona un entorno de ejecución de JavaScript y empaquetador ultrarrápido escrito en Zig, reduciendo los tiempos de instalación de paquetes y compilación del frontend a menos de 600 ms, con imágenes Docker Alpine de peso mínimo (`oven/bun:1-alpine`).

---

## 2. Guía para la Demostración en Vivo ante el Jurado

1. **Apertura de la Demostración:**
   * Mostrar el API Gateway Swagger interactivo en [http://localhost:8000/docs](http://localhost:8000/docs). Explicar que todos los microservicios se encuentran agrupados bajo el mismo dominio de acceso.
2. **Registro e Inicio de Sesión:**
   * Abrir [http://localhost:5173](http://localhost:5173).
   * Iniciar sesión como `estudiante@utp.ac.pa` (clave `estudiante123`).
3. **Catálogo y Préstamos:**
   * Usar la barra de búsqueda reactiva (destacar el retardo de 300 ms para no saturar el backend).
   * Filtrar por categoría temática de la UTP.
   * Solicitar un préstamo. Mostrar cómo la tarjeta del libro cambia automáticamente su estado a "Abrir Visor Protegido".
4. **Visor Seguro Canvas:**
   * Hacer clic en "Abrir Visor Protegido".
   * Mostrar cómo el documento se dibuja en `<canvas>`.
   * Intentar hacer clic derecho (mostrar que está bloqueado).
   * Intentar presionar `Ctrl+S` (mostrar que no abre la ventana de guardar del sistema operativo).
   * Abrir las herramientas de desarrollador (`F12`) y mostrar en la pestaña *Red* la petición hacia MinIO con los parámetros criptográficos HMAC-SHA256 (`X-Amz-Signature` y `X-Amz-Expires=60`).
5. **Cierre de la Demostración:**
   * Demostrar la devolución anticipada en la sección "Mis Préstamos" y verificar que el libro vuelve a estar disponible para toda la comunidad académica.
