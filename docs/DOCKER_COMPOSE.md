# Arranque con Docker Compose

## Instalación limpia

Inicia Docker con contenedores Linux. El primer build requiere Internet y varios
GiB libres en la unidad de Docker. Desde la raíz del repositorio, ejecuta:

```powershell
$env:PROTUBE_HTTP_PORT = '8081'
docker compose up --build -d --wait --wait-timeout 300
```

Abre [http://localhost:8081/](http://localhost:8081/). Spring Boot sirve el frontend
y la API desde la misma dirección. El catálogo empieza vacío. Puedes crear una
cuenta, iniciar sesión y publicar vídeos desde el navegador. Compose prepara
PostgreSQL y las credenciales, y conserva los vídeos publicados, las miniaturas
y los avatares en un volumen de Docker.

## Arranque con el catálogo de la entrega

Crea un archivo `.env` junto a `compose.yaml` y especifica la ruta absoluta de
la carpeta que contiene directamente los archivos de la tarea 4. Por ejemplo:

```dotenv
PROTUBE_VIDEO_DIR="D:/Mis vídeos/catalogo"
PROTUBE_HTTP_PORT=8081
```

Desde la raíz del proyecto, ejecuta:

```powershell
docker compose up --build -d --wait --wait-timeout 300
docker compose exec app ls /store
```

Abre [http://localhost:8081/](http://localhost:8081/). Compose monta la carpeta
en `/store` y activa el importador al arrancar. Comprueba que la carpeta existe
y contiene más de 12 conjuntos `<id>.json`, `<id>.mp4` y `<id>.webp` del
videoGrabber, con comentarios de origen. El usuario del contenedor (UID 10001)
necesita poder leerla y, para publicar vídeos o subir avatares, escribir en ella.
Puedes indicar el vídeo de prueba sin comentarios con `PROTUBE_NO_COMMENTS_ID`.

Sin `PROTUBE_VIDEO_DIR`, Compose usa el volumen persistente `media_data` y
deja desactivada la importación. Si cambias de almacén en una instalación
existente, conserva los medios a los que ya apunta PostgreSQL. Quienes ya
utilicen `compose.catalog.yaml` pueden seguir usando su comando habitual.

## Puerto y acceso desde otro equipo

| Variable | Valor predeterminado | Uso |
|---|---|---|
| `PROTUBE_HTTP_PORT` | `8080` | Puerto HTTP del host |
| `PROTUBE_BIND_ADDRESS` | `127.0.0.1` | Interfaz del host |
| `PROTUBE_SECURE_COOKIES` | `false` | Configurar en `true` cuando los usuarios accedan por HTTPS |
| `ENV_PROTUBE_DB` | `protube_db` | Base inicial |
| `ENV_PROTUBE_DB_USER` | `protube_user` | Rol inicial |
| `ENV_PROTUBE_DB_PASS` | Generada | Contraseña opcional para un volumen de credenciales nuevo |

El puerto predeterminado de Compose es 8080. Los ejemplos de esta guía lo
cambian a 8081 mediante `PROTUBE_HTTP_PORT`. Puedes consultar el puerto publicado
con `docker compose port app 8080`. Para acceso desde otro equipo por una red de confianza, configura
`PROTUBE_BIND_ADDRESS` con la IP de la interfaz del host que deba atender la
conexión y abre un navegador en `http://IP_DEL_HOST:PUERTO`. El frontend resuelve
la API y los medios desde la dirección que abre el navegador. Con un proxy
HTTPS, termina TLS en el proxy y habilita `PROTUBE_SECURE_COOKIES`. El puerto de
PostgreSQL se mantiene dentro de Docker.

## Reinicios y diagnóstico

Compose espera que PostgreSQL acepte conexiones y que Spring declare la
aplicación lista después de aplicar las migraciones y completar la importación,
si está activada. Un catálogo vacío también es válido.

```sh
docker compose ps -a
docker compose logs --tail 100 app db
docker compose down
docker compose up -d --wait --wait-timeout 300
```

`down` conserva `postgres_data`, `db_credentials` y `media_data`. Mantén el
mismo nombre de proyecto y la misma configuración al recrear contenedores.
El servicio `db` reutiliza la contraseña guardada en `db_credentials`, también en instalaciones anteriores.
La contraseña y el usuario iniciales pertenecen a la base ya creada. Para adoptar
tablas anteriores a Flyway, sigue el procedimiento del backend en [VIDEO_IMPORT.md](VIDEO_IMPORT.md).

El verificador opcional usa un proyecto aislado y requiere Python 3.11 o
posterior. Comprueba el catálogo completo, los medios y la persistencia después
de recrear los contenedores:

```powershell
python deploy/verify_compose.py --video-dir C:/ProTube/videos
```

Para probar el frontend y el reproductor empaquetados en Chromium, instala
Playwright en `frontend/` y ejecuta `node deploy/verify_browser.cjs` desde la raíz
contra el proyecto de pruebas. `PROTUBE_TEST_URL` permite indicar su URL.
