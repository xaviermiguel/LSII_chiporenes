# Cuenta de usuario y vídeos propios

**Approved on:** 2026-11-03
**Approved by:** Equipo, confirmado por el usuario: «Sí, aprobado».
**Used for:** Perfil editable, contraseña y vídeos propios; rama codex/account-profile-videos.

## Prompt

Implementar perfil editable (nombre, email y descripción), cambio de contraseña
verificando la actual, y «Mis vídeos» con listado y edición de título/descripción,
con autorización del backend y pruebas. Reutilizar las APIs existentes de vídeos,
la sesión compartida, cookies/CSRF y el estándar visual verde. Mantener públicos
catálogo y reproducción. Validar campos, errores, carga y evitar envíos repetidos.
Al cambiar contraseña, cerrar la sesión actual y pedir un nuevo login.
Conservar cambios ajenos. Guardar la configuración privada local fuera de Git,
con el almacén C:/ProTube/videos. No registrar credenciales en prompts o commits.

## Notes

Referencia funcional: REQUIREMENT.md US-03 y US-07. Usar commit-ai-change.
No incluye borrado de vídeos, subida de avatar ni publicación de PR.

## Validación

2026-11-03: 102 pruebas Jest correctas (13 suites), cobertura de líneas 95,31 %.
TypeScript, build Vite y ESLint correctos; se conserva el aviso existente de Fast
Refresh del proveedor/hook. Maven clean verify: 165 pruebas reportadas,
145 ejecutadas, 20 opcionales omitidas, cero fallos; JaCoCo aprobado.
Playwright: 20 recorridos correctos contra Spring real, con persistencia tras
recarga, contraseña actual inválida, nuevo login, vídeos propios y edición.
Capturas de cuenta a 320 y 1440 px revisadas visualmente.

El archivo privado se ha recreado fuera de Git y del contexto Docker con la ruta
C:/ProTube/videos. PostgreSQL local rechaza las credenciales facilitadas tanto
por localhost como por 127.0.0.1:5432. No se han cambiado sus usuarios ni datos.
Docker utiliza su propio PostgreSQL y sus volúmenes existentes.

Docker actualizado en localhost:8081, conservando volúmenes: aplicación y base
saludables; prueba de navegador de catálogo, paginación, reproducción y comentarios
correcta. El log de PostgreSQL 18 de Windows confirma que el rol solicitado no
existe en esa instancia (5432); la configuración privada está preparada, pero
su arranque local queda pendiente de recuperar la instancia o el rol correcto.
No se han modificado usuarios, contraseñas ni configuración del servidor local.
GitHub Actions no se ha ejecutado remotamente.

## CI fixes after merging main (2026-11-04)

Reuses the approved account, profile and own-videos scope above.
User request: "Podrias hacer la solución comentada y hacer las comprobaciones pertinentes".
Restore the VideoMapper import and the profile and own-videos routes dropped
by the merge. Preserve the editor from main and align the navigation and
publication assertions with the restored profile and current editor.
Run frontend checks, Playwright and Maven verification with an isolated PostgreSQL.

## Integración de main y resolución del PR #29 (2026-11-18)

Se reutiliza el alcance de integración del perfil y de correcciones tras
fusionar main documentado en este prompt.

Solicitud del usuario conservada literalmente.

> necessito ayuda , he hecho un pull request pero tengo merge conflicts en videoDetail.tsx, VideoDetailTest.tsx i app.test.tsx

Integrar origin/main en la rama del PR. Conservar la búsqueda pública, las
respuestas a comentarios, los enlaces a perfiles, los avatares actuales y las
reacciones existentes. Resolver los tres conflictos y verificar el build,
ESLint, Jest y las pruebas de integración del backend afectadas.

Validación de la resolución.

- Build Vite y TypeScript correctos.
- Jest completo con 157 pruebas y 16 suites correctas.
- Comprobación posterior de VideoDetail con 20 pruebas correctas, incluido el
  enlace de autor dentro de las respuestas.
- ESLint sin errores, con el aviso existente de Fast Refresh.
- Maven con 46 pruebas correctas de AuthHttpIntegrationTest,
  VideoDetailIntegrationTest, VideosControllerTest y VideoServiceTest.

## Fecha de alta en Mi cuenta (US-03, 2026-11-30)

> Mostrar en «Mi cuenta» la fecha real en que se creó la cuenta, como dato de solo lectura y en formato español.

Reutilizar el instante de alta almacenado en el perfil privado y comprobar que se conserva al editar el perfil.
