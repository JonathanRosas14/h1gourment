# H1 Gourmet — demo del menú digital

```
npm install
npm run dev          # http://localhost:5173/?mesa=4
npm run build && npm run preview   # http://localhost:4173/?mesa=4
```
- `?mesa=N` (1–10) preselecciona la mesa. `?demo=cerrado` fuerza el estado cerrado.
- Pruebas: `npm test` (dominio/aplicación), `npm run typecheck`, `npm run e2e` (Playwright contra `vite preview` en :4173; si falta su Chromium define `CHROMIUM_PATH`).
Textos legales y el aviso de privacidad son borradores (`[PENDIENTE:…]`). Nequi `300 000 0000` es un número de ejemplo.

## Despliegue (sitio estático)

- Comando de build: `npm run build` · Directorio de salida: `dist` · Node ≥ 22.12.
- Sin variables de entorno ni secretos.
