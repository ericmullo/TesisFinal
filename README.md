# Sistema de evaluación de riesgo crediticio

Proyecto académico con frontend React, API Spring Boot, PostgreSQL y un servicio Python para la predicción de riesgo.

## Requisitos

- Java 17 y Maven
- PostgreSQL
- Node.js y npm
- Python con las dependencias de `cooperativa-ia/requirements.txt`

## Configuración local

Antes de iniciar el backend, configure `DB_PASSWORD` y `JWT_SECRET`. La base de datos predeterminada es `jdbc:postgresql://localhost:5432/cooperativa_db` con usuario `postgres`; puede cambiarla mediante `DB_URL` y `DB_USERNAME`.

Flyway crea el esquema desde `cooperativa-backend/src/main/resources/db/migration` al iniciar la API. Si la base ya contiene tablas, se adopta como versión 0 y se ejecuta la migración inicial sin borrar datos. Conviene hacer una copia de seguridad antes del primer arranque con una base existente. Si hay clientes con cédulas duplicadas, la migración conserva los datos y omite el índice único hasta que se resuelvan esos duplicados.

El backend también acepta `IA_URL` (predeterminado `http://localhost:8000`), `FRONTEND_URL` (predeterminado `http://localhost:5173`) y `DOCUMENTS_STORAGE_PATH` para conservar los documentos fuera del directorio de trabajo. Para el envío de correo mediante Gmail API se usan `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN` y `GMAIL_FROM_EMAIL`.

En Render, configure `IA_URL=https://cooperativa-ia.onrender.com` en el servicio del backend (sin `/predict`). La consulta a la IA admite por defecto hasta 90 segundos de espera de respuesta porque el servicio gratuito puede tardar en activarse. Si define `IA_READ_TIMEOUT_MS` en Render, use al menos `90000`; el tiempo de conexión se configura con `IA_CONNECT_TIMEOUT_MS` (predeterminado `10000`).

```powershell
cd cooperativa-backend
mvn spring-boot:run
```

En otra terminal:

```powershell
cd cooperativa-ia
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

En otra terminal:

```powershell
cd cooperativa-frontend
npm install
npm run dev
```

El frontend usa `http://localhost:8080/api` por defecto. Configure `VITE_API_URL` si la API tiene otra dirección.

## Aval Buró y perfil externo

El backend admite la consulta POST del producto `D1360` de Aval Buró. Configure `AVAL_BURO_URL` con la URL **del ambiente de pruebas** facilitada por Aval, `AVAL_BURO_USER` y `AVAL_BURO_PASSWORD` como variables de entorno del backend (también en Render). No incluya estas credenciales en archivos del proyecto ni en variables `VITE_` del frontend. La consulta solo se ejecuta cuando el analista pulsa «Consultar Aval Buró»; no se llama automáticamente al seleccionar un cliente.

El PDF proporcionado contiene una URL de producción, pero no una URL de pruebas ni credenciales reales. Por eso la integración queda desactivada hasta configurar los tres valores. Si falla o no está configurada, el analista puede ingresar puntaje, deuda, cuota y mora manualmente; el origen `MANUAL` queda registrado y visible. El sistema vincula la consulta exacta a la solicitud. Se leen solo `scoreFinanciero`, `deudaVigenteTotal`, `gastoFinanciero`, `indicadoresDeuda` y `semaforoMaximoDiasVencido`; no se guardan los demás segmentos del proveedor.

El puntaje externo usa la escala de 1 a 1000: 700 o más es bueno, 400 a 699 medio y menos de 400 malo. El comportamiento de pago se muestra por separado a partir de los días de mora y el valor vencido. El Score IA sigue calculándose con las 12 variables del modelo actual; aún no se ha entrenado ese modelo con datos reales del buró. La clasificación externa sirve como evidencia adicional para el analista, sin reemplazar la decisión humana.

Las solicitudes anteriores a esta integración no tienen una consulta vinculada. Para iniciarles una nueva evaluación, abra la solicitud en edición, consulte Aval o registre el perfil manual, y guarde los cambios.
