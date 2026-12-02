# Corazón de likes y campos del perfil

**Approved on:** 2026-12-01
**Approved by:** Equipo, según confirmación del solicitante en Codex.
**Used for:** Tareas 55, 59 y 60 en una sola PR.

## Prompt

Reutilizar los prompts de cuenta y vídeos propios, estándar visual e interfaz
de likes para implementar las tareas 55, 59 y 60 en la misma PR.

- Tarea 55. Sustituir el control por un corazón con contorno y relleno verde
  según el estado. Mantener el contador, las operaciones de añadir y retirar,
  el último estado confirmado mientras se guarda o ante errores y el acceso
  mediante teclado, nombre accesible y estado de activación. Comprobar temas
  claro y oscuro y tamaños de pantalla.
- Tarea 59. Separar nombre personal, nombre de usuario y edad. Aplicar el
  formato acordado, migrar las cuentas existentes, conservar datos tras
  reiniciar, limitar el acceso a campos privados y rechazar la escritura del
  correo por la API de perfil. Mantener los permisos de titularidad, documentar
  el contrato y probar validación, unicidad y privacidad.
- Tarea 60. Mostrar y editar los campos autorizados mediante la API real,
  mostrar sus errores, el correo de solo lectura y la edad. Respetar la
  privacidad y las cuentas antiguas, mantener el acceso a cambio de contraseña
  y alinear las referencias públicas al nombre de usuario. Probar visualización,
  validación y guardado. Incorporar género solo con confirmación del equipo.

Confirmación del solicitante: «si, aplica el formato de usuario propuest.
los prompts estan aprobados por mis compañeros».

## Notes

Formato confirmado: 3–30 caracteres ASCII, letras, números y guion bajo, único
sin distinguir mayúsculas. El nombre personal y la fecha de nacimiento son
privados y opcionales. La fecha permite calcular la edad y se rechazan fechas
futuras. Referencias: `06-visual-standard.md`, `09-account-profile-videos.md`,
`13-comment-likes-interface.md`.
