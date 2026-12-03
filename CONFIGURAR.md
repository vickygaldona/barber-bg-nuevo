# Qué hay que configurar

## 1. Foto del hero (recomendado)
La web funciona sin foto (usa un fondo oscuro con detalles dorados). Para usar una foto real de la barbería,
guardala como **`public/images/hero.jpg`** (horizontal, mínimo 1920 px de ancho, idealmente < 400 KB).
Se detecta sola al compilar; no hay que tocar código. Usá fotos propias o con licencia.

## 2. Turnos en Google Sheets + panel del barbero (recomendado)
**Sin esto la web ya funciona**: el cliente arma la solicitud y se abre WhatsApp. Pero la web
**no** tacha horarios ocupados, **no** guarda solicitudes y el panel `/panel` no funciona.

Con esto activado:
- Cuando alguien reserva, el turno se guarda en la planilla como **pendiente** y ese horario
  **queda tachado ("Ocupado") al instante** para todos. Nadie más puede pedirlo.
- El barbero entra a **`/panel`** (por ejemplo `https://barber-bg.vercel.app/panel`) con su PIN y ve
  los turnos de cada día. Con un toque: **Confirmar**, **Cancelar** (libera el horario) o
  **WhatsApp** (abre el chat con el cliente con el mensaje ya escrito).
- Todo queda guardado en la planilla, que sirve también de respaldo.

### Activarlo (una sola vez, ~10 minutos)
Hacelo con la cuenta de Google del negocio.

1. Creá una planilla nueva en Google Sheets (por ejemplo "Turnos BG").
2. Archivo → Configuración → Zona horaria: **(GMT-03:00) Argentina – Mendoza**. Guardá.
3. Extensiones → **Apps Script**. Borrá lo que haya y pegá todo `google-apps-script/Code.gs`. Guardá (ícono de disquete).
4. En Apps Script, **Configuración del proyecto** (engranaje, a la izquierda):
   - Zona horaria: la misma, **Argentina/Mendoza**.
   - Abajo, en **Propiedades de la secuencia de comandos** → *Agregar propiedad*:
     - Propiedad: **`PANEL_PIN`**
     - Valor: el PIN del barbero, **de 6 dígitos o más** (no uses 123456 ni la fecha de nacimiento).
   - Guardá.
5. **Implementar → Nueva implementación** → tipo **Aplicación web**:
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
   - Implementar. Autorizá los permisos (si aparece "Google no verificó esta app": *Configuración avanzada → Ir a … (no seguro)*; es tu propio script).
   - Copiá la **URL de la aplicación web** (termina en `/exec`).
6. En **Vercel** → proyecto → *Settings → Environment Variables* agregá:
   ```
   NEXT_PUBLIC_APPS_SCRIPT_URL = https://script.google.com/macros/s/XXXXXXXX/exec
   ```
   y volvé a desplegar (*Deployments → … → Redeploy*). Las variables `NEXT_PUBLIC_*` se incorporan al compilar,
   así que sin redeploy no toma el cambio. Si también usás Netlify, agregala ahí igual.
   Para probar en tu compu: la misma línea en un archivo **`.env.local`** y reiniciá `npm run dev`.

### Probarlo
1. Abrí `TU_URL/exec?action=booked&date=2026-12-15` → debe responder `{"ok":true,"booked":[]}`.
2. En la web hacé una reserva de prueba. Debe aparecer una fila en la hoja **Turnos** con Estado `pendiente`.
3. Volvé a elegir esa fecha en la web: ese horario tiene que verse **Ocupado**.
4. Entrá a `/panel`, poné el PIN, y buscá ese día: tocá **Confirmar** y después **Cancelar**.
   Al cancelar, el horario vuelve a quedar libre en la web.

### Cosas a saber
- Una solicitud `pendiente` **ya bloquea** el horario. Si el cliente no responde o no viene, cancelalo desde el panel.
- **El PIN** se guarda en esta pestaña del navegador hasta que toques *Salir* o la cierres. Tras 8 intentos fallidos
  el panel se bloquea 15 minutos. Para cambiarlo, editá `PANEL_PIN` en Apps Script (no hace falta volver a implementar).
- La URL del script es pública: cualquiera que la conozca puede *pedir* turnos (como desde la web), pero sin el PIN
  no puede ver datos de clientes ni cambiar nada.
- Si cambiás el código de `Code.gs`: **Implementar → Administrar implementaciones → editar (lápiz) → Versión: Nueva versión → Implementar**.
  Así se mantiene la misma URL. (Si ya tenías una versión anterior del script funcionando, hacé esto para sumar el panel.)
- Si el horario de atención cambia, hay que actualizarlo en **`lib/config.ts`** y en `SCHEDULE` de `Code.gs`.

## 3. Datos del negocio
Precios, dirección, teléfono y horarios están en `lib/config.ts`. Si cambian, se editan ahí (y en `Code.gs` para los horarios).
