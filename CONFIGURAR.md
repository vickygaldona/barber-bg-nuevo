# Qué hay que configurar

## 1. Foto del hero (recomendado)
La web funciona sin foto (usa un fondo oscuro con detalles dorados). Para usar una foto real de la barbería,
guardala como **`public/images/hero.jpg`** (horizontal, mínimo 1920 px de ancho, idealmente < 400 KB).
Se detecta sola al compilar; no hay que tocar código. Usá fotos propias o con licencia.

## 2. Google Sheets (opcional — turnos ocupados y registro de solicitudes)
**Sin esto la web ya funciona**: el cliente arma la solicitud y se abre WhatsApp. Pero la web
**no** muestra horarios ocupados, **no** guarda solicitudes y **no** evita turnos duplicados; el negocio
confirma cada turno por WhatsApp.

Para activarlo:

1. Creá una planilla nueva en Google Sheets.
2. Configuración de la planilla → Zona horaria: **(GMT-03:00) Argentina – Mendoza**.
3. Extensiones → **Apps Script**. Borrá el contenido y pegá `google-apps-script/Code.gs`. Guardá.
4. Configuración del proyecto (engranaje) → Zona horaria: la misma, Argentina/Mendoza.
5. **Implementar → Nueva implementación → Aplicación web**
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
   - Autorizá los permisos cuando los pida. Copiá la **URL de la aplicación web** (termina en `/exec`).
6. Creá el archivo **`.env.local`** en la raíz del proyecto:
   ```
   NEXT_PUBLIC_APPS_SCRIPT_URL=https://script.google.com/macros/s/XXXXXXXX/exec
   ```
   y reiniciá `npm run dev`. En el hosting (Vercel, Netlify, etc.) agregá la misma variable y volvé a desplegar
   (las variables `NEXT_PUBLIC_*` se incorporan al compilar).
7. Si cambiás el código del script, hay que **crear una nueva versión de la implementación** para que se apliquen los cambios.

### Cómo probarlo
1. Abrí en el navegador `TU_URL/exec?action=booked&date=2026-12-15` → debe responder `{"ok":true,"booked":[]}`.
2. En la web elegí un servicio, una fecha y un horario, completá los datos y confirmá. Debe aparecer una fila nueva en la hoja **Turnos** con Estado `pendiente`.
3. Volvé a elegir esa misma fecha: ese horario debe verse como **Ocupado**. Intentar reservarlo de nuevo debe devolverte al formulario.
4. Para liberar un horario, cambiá su Estado a `cancelado` en la planilla.

### Cosas a saber
- Una solicitud `pendiente` **ya bloquea** el horario en la web (aunque el negocio no la haya confirmado todavía).
- La URL del script es pública: cualquier persona que la conozca puede enviar solicitudes. Revisá la planilla de vez en cuando.
- Si el horario de atención cambia, hay que actualizarlo en **`lib/config.ts`** y en `SCHEDULE` de `Code.gs`.

## 3. Datos del negocio
Precios, dirección, teléfono y horarios están en `lib/config.ts`. Si cambian, se editan ahí (y en `Code.gs` para los horarios).
