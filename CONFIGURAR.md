# Qué hay que configurar

## 1. Foto del hero (recomendado)
La web funciona sin foto (usa un fondo oscuro con detalles dorados). Para usar una foto real de la barbería,
guardala como **`public/images/hero.jpg`** (horizontal, mínimo 1920 px de ancho, idealmente < 400 KB).
Se detecta sola al compilar; no hay que tocar código. Usá fotos propias o con licencia.

## 2. Turnos + panel del barbero (en el mismo Vercel)
Los turnos se guardan en una base de datos gratis que se conecta al mismo proyecto de Vercel
donde está la web. No hace falta Google ni nada más.

Con esto activado:
- Cuando alguien reserva, el turno se guarda como **pendiente** y ese horario
  **queda tachado ("Ocupado") al instante** para todos. Nadie más puede pedirlo.
- El barbero entra a **`/panel`** (`https://barber-bg.vercel.app/panel`) con su PIN y ve
  los turnos de cada día. Con un toque: **Confirmar**, **Cancelar** (libera el horario) o
  **WhatsApp** (abre el chat con el cliente con el mensaje ya escrito).

Mientras no esté conectada, la web igual funciona: el cliente arma la solicitud y se abre WhatsApp
(pero no se tacha nada y el panel avisa que falta conectar la base de datos).

### Activarlo (una sola vez, ~3 minutos)
1. En **vercel.com** → proyecto **barber-bg** → pestaña **Storage** → **Create Database** →
   **Upstash for Redis** (plan *Free*) → elegí una región cercana (São Paulo, `gru1`, o la que ofrezca) →
   **Connect** al proyecto **barber-bg** (dejá marcados todos los entornos).
   Vercel carga solo las variables `KV_REST_API_URL` y `KV_REST_API_TOKEN`; no hay que copiar nada.
2. **Settings → Environment Variables → Add**:
   - Key: **`PANEL_PIN`**
   - Value: el PIN del barbero, **de 6 dígitos o más** (no uses 123456 ni la fecha de nacimiento).
   - Marcala como *Sensitive* si te lo ofrece. **No lo mandes por chat ni lo pongas en el código.**
3. **Deployments** → en el último, menú **⋯ → Redeploy** (las variables nuevas se toman recién en un deploy nuevo).

### Probarlo
1. Abrí `https://barber-bg.vercel.app/api/turnos?date=2026-12-15` → debe responder `{"ok":true,"booked":[]}`.
   Si dice `not-configured`, falta el paso 1 o el redeploy.
2. En la web hacé una reserva de prueba y volvé a elegir esa fecha: ese horario tiene que verse **Ocupado**.
3. Entrá a `/panel`, poné el PIN y buscá ese día: tocá **Confirmar** y después **Cancelar**.
   Al cancelar, el horario vuelve a quedar libre en la web.

### Cosas a saber
- Una solicitud `pendiente` **ya bloquea** el horario. Si el cliente no responde o no viene, cancelalo desde el panel.
- **El PIN** se guarda en esta pestaña del navegador hasta que toques *Salir* o la cierres. Tras 8 intentos fallidos
  el panel se bloquea 15 minutos. Para cambiarlo, editá `PANEL_PIN` en Vercel y hacé *Redeploy*.
- El precio de cada turno lo calcula el servidor (no se puede trucar desde el navegador), y hay un límite
  de 6 reservas por hora desde la misma conexión para frenar abusos.
- Si querés apagar los turnos online, cargá la variable `NEXT_PUBLIC_TURNOS` = `off` y hacé *Redeploy*.
- Si el horario de atención cambia, se actualiza solo en **`lib/config.ts`**.

## 3. Datos del negocio
Precios, dirección, teléfono y horarios están en `lib/config.ts`. Si cambian, se editan ahí (y en `Code.gs` para los horarios).
