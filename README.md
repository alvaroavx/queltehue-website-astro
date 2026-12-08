# Fundación Queltehue

Sitio público estático en Astro. La compilación queda en `dist/`.

```sh
npm ci
npm run dev
npm run build
```

Para verificar la compilación con Chrome, ejecuta la vista previa en una terminal y las pruebas en otra.

```sh
npm run preview -- --host 127.0.0.1 --port 4327
```

```sh
CHROME_BIN=/usr/bin/google-chrome npm test
```

También puedes instalar Chromium con `npx playwright install chromium` y ejecutar `npm test` sin `CHROME_BIN`. Usa `SITE_URL` para indicar otra vista previa y `SCREENSHOT_DIR` para guardar capturas.

El [inventario](docs/inventario.md) registra las rutas, la procedencia de los recursos y las diferencias de la migración.
