# Fundación Queltehue — sitio público

Sitio institucional de la Fundación Queltehue (circo y artes escénicas), migrado desde WordPress + Avada a un sitio **estático** en [Astro](https://astro.build). No hay CMS ni base de datos: el contenido vive en un JSON versionado y la compilación (`dist/`) se puede servir desde cualquier hosting de archivos estáticos.

## Requisitos

- Node.js 22 (probado con 22.23) y npm.
- Para las pruebas: Chrome/Chromium instalado, o el Chromium de Playwright (`npx playwright install chromium`).

## Uso rápido

```sh
npm ci                 # instala dependencias
npm run dev            # servidor de desarrollo en http://localhost:4321
npm run build          # compila el sitio estático en dist/ (11 páginas)
npm run preview        # sirve dist/ tal como quedará publicado
```

Para exponer el servidor en la red local (probar desde un celular, por ejemplo): `npm run dev -- --host`.

## Pruebas

Las pruebas de navegador (`tests/site.mjs`, con Playwright) se ejecutan contra la compilación servida. En una terminal:

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4327
```

En otra:

```sh
CHROME_BIN=/usr/bin/google-chrome npm test
```

Sin `CHROME_BIN` se usa el Chromium de Playwright. Variables opcionales:

| Variable | Uso |
| --- | --- |
| `SITE_URL` | URL de la vista previa a probar (por defecto `http://127.0.0.1:4327`). |
| `SCREENSHOT_DIR` | Carpeta donde guardar capturas de cada página en escritorio y móvil. |
| `CHROME_BIN` | Ejecutable de Chrome/Chromium a usar. |

Las pruebas recorren todas las rutas en escritorio (1440 × 900) y móvil (iPhone 13) y verifican: respuesta HTTP, imágenes rotas, desbordamiento horizontal, enlaces y anclas internas, fuentes cargadas, y el funcionamiento de menú, acordeón, diálogos, carrusel, formulario de contacto, búsqueda y el alias `/home/`. Las solicitudes a dominios externos se bloquean.

## Estructura

```
src/
  data/site-content.json   Contenido: páginas, secciones globales (cabeceras, pie) y menú
  pages/
    [...slug].astro        Genera una página por cada entrada de pages[]
    buscar.astro           Búsqueda en el navegador (/buscar/?s=…)
    home.astro             Alias /home/ → /
    404.astro              Página de error
  layouts/SiteLayout.astro Cabecera (según la página), <main> y pie
  components/
    ContentBlock.astro     Renderiza recursivamente los bloques del constructor
    Navigation.astro       Menú principal y menú móvil
    Carousel.astro         Carruseles y fondos con diapositivas
    ContactForm.astro      Formulario de contacto (abre un borrador mailto:)
  styles/
    block-style.ts         Traduce los atributos de cada bloque a variables CSS
    site.css               Estilos globales, rejilla y adaptación por tamaño
    fonts.css              Work Sans y Libre Franklin (Fontsource)
public/
  wp-content/uploads/      Imágenes recuperadas, con sus rutas originales
  media/                   Recursos propios (separador gráfico)
tests/site.mjs             Pruebas de navegador
docs/                      Inventario de la migración y notas técnicas
```

## Cómo se arma una página

`src/data/site-content.json` tiene tres claves:

- **`pages`**: cada página con `slug` (vacío para el inicio), `title`, `header` (id de la sección de cabecera) y `blocks`.
- **`sections`**: bloques reutilizables por id de origen en WordPress. `19` es el pie, `17` la cabecera de inicio; el resto son cabeceras interiores y bloques globales referenciados con `{ "kind": "global", "attrs": { "ref": "…" } }`.
- **`nav`**: entradas del menú principal.

Cada bloque es `{ kind, attrs, children }` (o una cadena HTML ya sanitizada). `kind` corresponde a un elemento del constructor de Avada: `builder_container` → `builder_row` → `builder_column`, y dentro `title`, `text`, `button`, `imageframe`, `images`/`slider`, `toggle`, `modal`, `form`, etc. `ContentBlock.astro` decide qué renderizar según `kind`.

### Estilos y adaptación por tamaño

`block-style.ts` convierte los atributos del constructor en variables CSS en línea (`--padding-top`, `--margin-top-medium`, `--column-width-small`, …) que `site.css` aplica según el punto de quiebre:

| Tamaño | Ancho | Sufijo de atributo |
| --- | --- | --- |
| Escritorio | > 1024 px | (ninguno) |
| Tablet | 641–1024 px | `_medium` |
| Móvil | ≤ 640 px | `_small` |

Reglas que conviene conocer antes de tocar estilos:

- Los márgenes, rellenos y tamaños de fuente de escritorio se **escalan con el viewport** (tamaño completo desde 1280 px) cuando el bloque no define un valor `_medium`/`_small` propio.
- Las alturas en `vh` se limitan a `40rem` y se anulan en tablet para no dejar franjas vacías.
- Las columnas avisan a sus hijos si se apilan en tablet (`stack-medium`); así los márgenes verticales grandes que alineaban texto con imágenes se reducen a un ritmo normal.
- El contenido visible en escritorio no se oculta en pantallas pequeñas, aunque el origen lo hiciera.
- Las columnas aceptan `order_small` para reordenarse en móvil (en Funciones, cada foto va antes de su texto).
- Algunas reglas de `site.css` dependen de valores del contenido. Si cambia el contenido, revísalas:
  - la línea de tiempo de Historia se reconoce por fondos en `/uploads/2024/09/`;
  - las secciones que suben sobre la cabecera se reconocen por un `--margin-top` negativo;
  - el texto oscuro del contacto de Historia depende de su fondo `#3ca9ff`;
  - la sección de contacto se reconoce por `id="contacto"`.

## Editar contenido

1. Modifica el bloque correspondiente en `src/data/site-content.json`. Las cadenas HTML se insertan tal cual: revisa etiquetas, enlaces y atributos antes de agregarlas.
2. Las imágenes nuevas van en `public/`; las rutas históricas `wp-content/uploads/…` deben mantenerse para no romper referencias.
3. Para una página nueva, agrega una entrada a `pages` (y a `nav` si debe aparecer en el menú).
4. Ejecuta `npm run build` y las pruebas.

## Publicación

`npm run build` deja todo en `dist/`. Súbelo a cualquier hosting estático y configúralo para:

- servir `404.html` en rutas inexistentes;
- servir `index.html` de cada carpeta (rutas con barra final, p. ej. `/historia/`).

La búsqueda (`/?s=…` → `/buscar/`) y el alias `/home/` funcionan del lado del navegador, sin servidor.

## Limitaciones conocidas

- **Contacto**: el formulario valida los campos y abre el cliente de correo del visitante (`mailto:`); no envía desde la página. Para envío directo hace falta un servicio de formularios.
- **Instagram**: se muestra un enlace al perfil, no la cuadrícula dinámica del plugin original.
- **Paridad visual**: no se pudo comparar contra el sitio original en línea; quedan por cotejar medidas, transiciones y animaciones.

Detalle completo en el [inventario de la migración](docs/inventario.md) y las [notas técnicas](docs/ai/handoff.md).
