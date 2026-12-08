# Migración del sitio público

## Rutas recuperadas

El respaldo del 21 de julio de 2026 identifica siete páginas y una entrada con estado publicado y acceso público. Se mantuvieron los slugs y los fragmentos enlazados desde el menú o el contenido.

| Ruta | Contenido | Elementos principales |
| --- | --- | --- |
| `/` | Inicio | Cabecera de imágenes, presentación, servicios, trayectoria, Instagram y contacto. |
| `/somos-queltehue/` | Somos Queltehue | Acordeón, equipo y seis perfiles en diálogos. |
| `/servicios/` | Servicios | `#produccion`, `#funciones`, `#formacion`, galerías y contacto. |
| `/funciones-de-circo/` | Funciones de circo | Presentación, galerías, carruseles y contacto. |
| `/historia/` | Historia | Cronología, imágenes, carpeta documental y contacto. |
| `/contact/` | Contact | Página publicada, con formulario y contenido de la plantilla original. |
| `/sample-page/` | Sample Page | Página publicada de ejemplo. El texto conserva la referencia al dashboard como texto plano. |
| `/hello-world/` | Hello world! | Entrada publicada de ejemplo. |
| `/home/` | Alias de inicio | Redirige a `/` y conserva la consulta y el fragmento con JavaScript. |
| `/?s=…` | Búsqueda pública | Abre `/buscar/?s=…`. La búsqueda recorre el contenido migrado en el navegador. |
| `/404.html` | Página de error | Conserva los textos de la plantilla 404. El hosting debe servirla para rutas inexistentes. |

El menú publicado contiene INICIO, QUELTEHUE, SERVICIOS, FUNCIONES, HISTORIA y CONTACTO. CONTACTO apunta a `#contacto` en las páginas que incluyen ese bloque y a `/#contacto` desde las demás.

## Fuentes y componentes

- El SQL se leyó localmente para recuperar el contenido publicado, los bloques de cabecera y pie asociados, los campos públicos del formulario, el menú y las referencias a medios. Se filtraron borradores, revisiones y contenido protegido. El repositorio contiene los datos públicos normalizados en `src/data/site-content.json`.
- El índice del respaldo registra 1.851 archivos en `wp-content/uploads/`. Se extrajeron 84 recursos referenciados por el contenido público y se conservaron sus rutas. En las páginas recuperadas, el vínculo documental de Historia apunta a una carpeta externa de Google Drive.
- Avada y las 19 hojas compiladas sirvieron de referencia para el ancho de 1.200 px, los puntos de quiebre de 640 y 1.024 px, la paleta, la tipografía y el separador gráfico. El separador reproduce la forma incluida en el respaldo. Work Sans y Libre Franklin se sirven desde la compilación mediante Fontsource.
- La navegación, los carruseles, el acordeón, los diálogos y el contacto son componentes Astro con interacciones en el navegador. La cabecera de Inicio conserva la secuencia de cinco imágenes del respaldo.

## Diferencias y servicios externos

| Aspecto | Implementación y verificación disponible |
| --- | --- |
| Comparación visual | Se revisó el resultado estático en Chromium a 1.440 × 900 y 390 × 844. El dominio original no resolvió desde el entorno de trabajo y el archivo de WordPress no traía HTML público renderizado. Queda pendiente cotejar medidas, recortes, espaciado, animaciones y estados visuales con capturas o una instancia navegable del sitio original. |
| Contacto | Se conservan Nombre, Correo, Mensaje y la validación de campos. Enviar abre un borrador en el cliente de correo con `mailto:`. La entrega depende del cliente del visitante y queda pendiente un servicio de formulario si se requiere envío desde la página. |
| Instagram | La portada enlaza al perfil público. La cuadrícula dinámica del plugin requiere una integración externa. El respaldo de archivos incluye el directorio de caché de imágenes vacío. |
| Carruseles y transiciones | Se reconstruyeron los controles, el avance automático donde se recuperó esa opción, el deslizamiento táctil y la pausa. Las transiciones y la presentación exactas de Avada quedan pendientes de cotejo. |
| Búsqueda y páginas generadas | La búsqueda usa los ocho contenidos migrados. Los archivos automáticos, comentarios, feeds y endpoints de WordPress dependen del CMS original y no forman parte de la compilación estática. |
| Vínculos externos | Drive, redes sociales, correo, teléfono y AVX Informática conservan su destino. Las pruebas locales no validan disponibilidad, permisos ni entrega de servicios de terceros. |

## Verificación reproducible

`npm run build` genera 11 salidas. `npm test` recorre las páginas y sus enlaces internos en los dos tamaños, comprueba imágenes, anclas y desbordamiento horizontal, y prueba menú, acordeón, diálogo, carrusel, validación de contacto, búsqueda y alias. Las instrucciones están en el [README](../README.md).

## Adaptación por tamaño

Después de la migración se ajustó el comportamiento en tablet (641–1.024 px) y móvil (≤ 640 px), con diferencias deliberadas respecto del original:

- Márgenes, rellenos y fuentes de escritorio se escalan con el ancho de pantalla cuando el bloque no define valores propios para tablet o móvil.
- Las secciones de altura de pantalla completa se limitan a 40 rem y se anulan en tablet.
- El contenido visible en escritorio se mantiene en pantallas pequeñas. El original ocultaba la presentación de Inicio en móvil y las fotos del circo en tablet, lo que dejaba marcos vacíos.
- En móvil, el texto se alinea a la izquierda, el pie se centra y en la cronología de Historia cada año muestra primero la foto.

Estos ajustes se verificaron con la compilación. Queda pendiente revisarlos visualmente en tablet y móvil en cada página.
