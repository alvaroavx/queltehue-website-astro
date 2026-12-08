# Fundación Queltehue en Astro

El sitio se compila en modo estático. Usa `npm run build` y las pruebas de navegador que describe el [README](../../README.md).

- `src/data/site-content.json` contiene las rutas, el menú y los bloques públicos normalizados del respaldo. Las cadenas HTML representan el contenido público ya filtrado. Si incorporas nuevas cadenas, revisa las etiquetas, los enlaces y los atributos antes de renderizarlas.
- `src/pages/` genera las rutas y las páginas especiales. `src/layouts/` aplica la cabecera seleccionada y el pie.
- `src/components/` implementa los bloques y sus interacciones. `src/styles/` concentra los estilos y la adaptación por tamaño.
- `public/wp-content/uploads/` conserva las rutas históricas de los medios recuperados. Agrega recursos a partir de referencias públicas verificadas.
- `tests/site.mjs` comprueba rutas e interacciones desde la compilación servida localmente.
- El [inventario](../inventario.md) describe la evidencia disponible, las limitaciones de paridad y los servicios externos.

El respaldo SQL se mantuvo fuera del proyecto. Al recuperar contenido adicional, limita el acceso a los campos públicos necesarios y conserva únicamente el resultado filtrado.
