# BG Barbería

Web de BG Barbería (San Rafael, Mendoza). Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Framer Motion.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # compilación de producción
npm run lint
npm run check:booking   # verifica horarios, anticipación, precios y mensaje de WhatsApp
npm test                # prueba el flujo del formulario (jsdom)
```

- Datos del negocio, precios y horarios: `lib/config.ts`
- Lógica de reservas y mensaje de WhatsApp: `lib/booking.ts`
- Google Sheets (opcional): ver **CONFIGURAR.md**
# barber-bg-nuevo
