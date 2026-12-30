# Fundación Queltehue — sitio público

[AVX Astro Standard 1.0 · arquitectura, pruebas y publicación](docs/ESTANDAR.md) es la guía vigente.

Fundación Queltehue. Editar directamente src/pages/*.astro y src/data/navigation.json. SiteLayout contiene la portada compartida, el slot banner y el pie. Las páginas componen Navigation, Carousel y ContactForm. site.css gobierna columnas, fondos y modificadores timeline, sky, overlap y padded. Conservar WebP y URLs wp-content. El buscador extrae texto de páginas al compilar, comprobar términos tras cambiar la estructura. history solo conserva el modelo previo. No activar teléfono sin confirmación. tests/site.mjs también verifica búsqueda, destinos, paneles y gestos.

Las rutas /home/ y /?s= se conservan. Las páginas de muestra requieren decisión editorial antes de retirarlas. Las instrucciones antiguas están archivadas en history.
