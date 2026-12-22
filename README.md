# Jsonium

**A local JSON workbench for the browser. It opens 100 MB files in under a second and never sends your data anywhere.**

[Open Jsonium](https://neomikhe.github.io/Jsonium/) · [Leer en español](#jsonium-en-español)

![Broken JSON is repaired, compared with a second file and converted to YAML and TypeScript](assets/demo.gif)

Format, validate, repair, compare, query, convert and generate types from JSON, all in one page.
Everything runs in your browser, inside Web Workers, and the app keeps working without a connection.

## Contents

- [Why](#why)
- [Features](#features)
- [Performance](#performance)
- [Privacy](#privacy)
- [Other tools](#other-tools)
- [Limits](#limits)
- [Development](#development)
- [Architecture](#architecture)

## Why

Production responses often carry customer data or tokens, and a random "JSON formatter online" is a
poor place to paste them. Many of those pages also stop responding with large files.

Jsonium was built around those two problems: the document never leaves the machine, and the
interface stays responsive with 100 MB loaded.

## Features

**Edit**

- Editor with syntax highlighting, folding and bracket matching.
- Format, minify, sort keys, escape and unescape.
- Repair almost-valid JSON: trailing commas, single and smart quotes, unquoted keys, comments, and
  `True`, `False`, `None`, `NaN` or `undefined`. Every fix is listed.

**Explore**

- Tree that expands on demand and pages through long arrays.
- Search by key, value or path (`$.users[0]`), with a jump to the node.
- Copy the path or the value of any node, or show it in the editor.
- Statistics: node count, depth, types, and which branches take up the most space.

**Query**

- JSONPath with live results: recursive descent, wildcards, and slices as defined in RFC 9535.
- jq 1.8 compiled to WebAssembly, with sample programs.

**Compare**

- Semantic diff, as a list or side by side. Key order does not count as a change.
- Arrays are matched by position or by a key such as `id`, so a reordered list does not hide the real
  changes.
- Export the changes as JSON.

**Convert and generate**

- JSON to YAML, TOML and CSV, with a warning for whatever the target format cannot represent.
- Open YAML, TOML and CSV files directly.
- Types for TypeScript, Go, Python, Rust, Java, C#, Kotlin and Swift.
- JSON Schema (draft-07) inferred from the document.
- Mock data shaped like the document, or generated from a JSON Schema.

**Validate**

- Check the document against a JSON Schema. Each error points to its exact path.
- Supports local `$ref`, `allOf`, `anyOf`, `oneOf`, `not`, `if`/`then`/`else`, tuples and
  `patternProperties`. If the schema uses a rule that is not checked, Jsonium says so.

**Everything else**

- Installable and available offline.
- Recent documents, light and dark themes, English and Spanish.
- Share a document in a link. The content travels in the URL fragment, which browsers do not send to
  the server.
- Shortcuts: `Ctrl/Cmd + Shift` with `F` (format), `M` (minify) and `O` (sort keys).

## Performance

![A 100 MB document with 6.4 million nodes open in Jsonium](assets/screenshot-100mb.png)

Measured on one laptop with a synthetic 100 MB file: 256,098 records and 6.4 million nodes.

| In the browser (Chromium, production build) |       Time |
| ------------------------------------------- | ---------: |
| From picking the file to seeing the tree    | 834–848 ms |
| `JSON.parse`                                | 369–655 ms |
| Count every node, its depth and its type    | 259–311 ms |
| Search text across the whole document       | 692–853 ms |
| Jump to a node by path                      |     3–4 ms |

| The same engines in Node 24          |      Time |
| ------------------------------------ | --------: |
| Size by branch                       |     0.5 s |
| Infer a JSON Schema                  |     1.2 s |
| Compare two 100 MB documents by `id` | 2.3–2.5 s |
| Validate against a JSON Schema       | 2.9–3.1 s |

The app starts with about 220 kB compressed, editor included. jq takes another 494 kB: the service
worker downloads it in the background for offline use, and it runs only when you ask for it.

To repeat the parse and scan measurements in Node:

```bash
node bench/generate.mjs 100
npm run bench
```

## Privacy

- **No requests with your data.** There is no analytics, telemetry, remote font or CDN. The only
  network traffic is the download of the app itself and its updates.
- **Enforced by the browser.** The production build ships a Content Security Policy with
  `default-src 'none'` and `connect-src 'none'`, which also applies to the workers. `fetch`,
  `XMLHttpRequest` and `WebSocket` are blocked. The policy allows `wasm-unsafe-eval` because jq needs
  it, but not JavaScript `eval`.
- **Checked before every release.** Publishing stops if network calls appear in the application code
  or if the service worker lists a file from another origin.

To check it yourself, open the developer tools, go to the Network tab and use the app. You can also
load it once and disconnect.

Two things to know before working with sensitive data:

- **Recent documents are stored unencrypted.** Files up to 5 MB are kept in the browser's IndexedDB so
  that a reload does not lose them. Close a tab to delete its document, or use **Clear saved** to
  delete them all. Other pages under the same `github.io` address share that storage area. If that
  matters to you, host your own copy.
- **A shared link contains the whole document.** Anyone who receives it can read it, including the
  chat or email service you send it through.

## Other tools

| Tool                               | A good choice for                 | Jsonium instead                                                |
| ---------------------------------- | --------------------------------- | -------------------------------------------------------------- |
| [jsoncrack](https://jsoncrack.com) | Seeing JSON as a graph            | Has no graph view; focuses on large files, diff and conversion |
| [jqplay](https://jqplay.org)       | Learning jq and sharing snippets  | Runs jq locally, next to the rest of the tools                 |
| [it-tools](https://it-tools.tech)  | Many small utilities in one place | Covers JSON only, in more depth                                |
| `jq`, `fx` and similar             | Scripts and the terminal          | Needs no installation and has a visual interface               |

## Limits

- The editor and saved documents are available up to 5 MB. Above that, you work with the tree, search,
  JSONPath, diff, conversion and validation.
- jq accepts documents up to 5 MB and stops after 10 seconds.
- JSONPath filters (`[?(@.price < 10)]`) are not supported. Use jq for those.
- Schema validation does not check `format`, `contains`, `propertyNames`, `dependentRequired`,
  `dependentSchemas`, `unevaluatedProperties` or remote references.
- Generated Go, Rust, Java, C# and TypeScript code has been compiled with its own toolchain. Kotlin and
  Swift have not.
- Integers beyond 2^53 lose precision, as with any tool built on `JSON.parse`.

## Development

Requires Node 24 or later.

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command             | What it does                               |
| ------------------- | ------------------------------------------ |
| `npm run typecheck` | Type check                                 |
| `npm run lint`      | ESLint, with no warnings allowed           |
| `npm test`          | Unit and component tests                   |
| `npm run build`     | Production build, with the security policy |
| `npm run preview`   | Serves the production build                |
| `npm run bench`     | Parse and scan benchmark                   |

To host your own copy, publish the `dist` folder on any static server. It works from a subfolder.

Issues and pull requests are welcome. Good places to start are another output language in
`src/core/codegen-languages.ts` or another sample query. Before opening a pull request, run the type
check, the linter and the tests, and include a test for the change. Network calls are not accepted.

## Architecture

```
Main thread                     Parse worker                      jq worker
editor, tree, panels  ──────▶   owns the parsed document  ──────▶ created on first use
                      ◀──────   replies with summaries            stopped if it takes too long
```

The parsed document exists once, inside the worker. The interface receives a short summary of the
nodes on screen and asks for more as you scroll or expand. Traversals use an explicit stack instead of
recursion, so deeply nested documents do not overflow it.

| Folder           | Contents                                                              |
| ---------------- | --------------------------------------------------------------------- |
| `src/core`       | Engines: parse model, diff, queries, conversion, schema, types, mocks |
| `src/workers`    | Worker entry points                                                   |
| `src/lib`        | Hooks, worker client, storage and translations                        |
| `src/components` | Interface                                                             |
| `bench`          | Fixture generator and benchmark                                       |

Built with React, TypeScript, Vite, CodeMirror, virtua, js-yaml, smol-toml and jq-wasm.

## License

[MIT](LICENSE)

---

# Jsonium en español

**Un banco de trabajo JSON para el navegador. Abre archivos de 100 MB en menos de un segundo y nunca envía tus datos a ningún sitio.**

[Abrir Jsonium](https://neomikhe.github.io/Jsonium/) · [Read in English](#jsonium)

Formatea, valida, repara, compara, consulta, convierte y genera tipos a partir de JSON en una sola
página. Todo se ejecuta en el navegador, dentro de Web Workers, y la aplicación sigue funcionando sin
conexión.

## Contenido

- [Por qué](#por-qué)
- [Funciones](#funciones)
- [Rendimiento](#rendimiento)
- [Privacidad](#privacidad)
- [Otras herramientas](#otras-herramientas)
- [Límites](#límites)
- [Desarrollo](#desarrollo)
- [Arquitectura](#arquitectura)

## Por qué

Las respuestas de producción suelen llevar datos de clientes o tokens, y un «JSON formatter online»
cualquiera no es buen sitio para pegarlas. Muchas de esas páginas, además, dejan de responder con
archivos grandes.

Jsonium parte de esos dos problemas: el documento no sale del equipo y la interfaz sigue respondiendo
con 100 MB cargados.

## Funciones

**Editar**

- Editor con resaltado de sintaxis, plegado y emparejado de llaves.
- Formatear, minificar, ordenar claves, escapar y quitar el escape.
- Reparar JSON casi válido: comas finales, comillas simples y tipográficas, claves sin comillas,
  comentarios y `True`, `False`, `None`, `NaN` o `undefined`. Se detalla cada corrección.

**Explorar**

- Árbol que se expande bajo demanda y pagina los arrays largos.
- Búsqueda por clave, valor o ruta (`$.users[0]`), con salto al nodo.
- Copiar la ruta o el valor de cualquier nodo, o mostrarlo en el editor.
- Estadísticas: número de nodos, profundidad, tipos y qué ramas ocupan más espacio.

**Consultar**

- JSONPath con resultados en vivo: descenso recursivo, comodines y rangos según la RFC 9535.
- jq 1.8 compilado a WebAssembly, con programas de ejemplo.

**Comparar**

- Diff semántico, en lista o en paralelo. El orden de las claves no cuenta como cambio.
- Los arrays se emparejan por posición o por una clave como `id`, de modo que reordenar una lista no
  oculta los cambios reales.
- Exportación de los cambios como JSON.

**Convertir y generar**

- JSON a YAML, TOML y CSV, con aviso de lo que el formato de destino no puede representar.
- Apertura directa de archivos YAML, TOML y CSV.
- Tipos para TypeScript, Go, Python, Rust, Java, C#, Kotlin y Swift.
- JSON Schema (draft-07) inferido del documento.
- Datos de prueba con la forma del documento, o a partir de un JSON Schema.

**Validar**

- Comprueba el documento contra un JSON Schema. Cada error señala su ruta exacta.
- Admite `$ref` locales, `allOf`, `anyOf`, `oneOf`, `not`, `if`/`then`/`else`, tuplas y
  `patternProperties`. Si el esquema usa una regla que no se comprueba, Jsonium lo indica.

**Lo demás**

- Instalable y disponible sin conexión.
- Documentos recientes, tema claro y oscuro, español e inglés.
- Compartir un documento en un enlace. El contenido viaja en el fragmento de la URL, que los
  navegadores no envían al servidor.
- Atajos: `Ctrl/Cmd + Shift` con `F` (formatear), `M` (minificar) y `O` (ordenar claves).

## Rendimiento

Medido en un portátil con un archivo sintético de 100 MB: 256.098 registros y 6,4 millones de nodos.

| En el navegador (Chromium, build de producción)  |     Tiempo |
| ------------------------------------------------ | ---------: |
| Desde elegir el archivo hasta ver el árbol       | 834–848 ms |
| `JSON.parse`                                     | 369–655 ms |
| Contar todos los nodos, su profundidad y su tipo | 259–311 ms |
| Buscar un texto en todo el documento             | 692–853 ms |
| Saltar a un nodo por su ruta                     |     3–4 ms |

| Los mismos motores en Node 24              |    Tiempo |
| ------------------------------------------ | --------: |
| Tamaño por rama                            |     0,5 s |
| Inferir un JSON Schema                     |     1,2 s |
| Comparar dos documentos de 100 MB por `id` | 2,3–2,5 s |
| Validar contra un JSON Schema              | 2,9–3,1 s |

La aplicación arranca con unos 220 kB comprimidos, editor incluido. jq ocupa otros 494 kB: el service
worker los descarga en segundo plano para el uso sin conexión y solo se ejecutan cuando lo pides.

Para repetir en Node las medidas de lectura y recorrido:

```bash
node bench/generate.mjs 100
npm run bench
```

## Privacidad

- **Ninguna petición lleva tus datos.** No hay analítica, telemetría, fuentes remotas ni CDN. El único
  tráfico de red es la descarga de la propia aplicación y de sus actualizaciones.
- **Lo impone el navegador.** El build de producción incluye una Content Security Policy con
  `default-src 'none'` y `connect-src 'none'`, que también se aplica a los workers. `fetch`,
  `XMLHttpRequest` y `WebSocket` quedan bloqueados. La política permite `wasm-unsafe-eval` porque jq
  lo necesita, pero no el `eval` de JavaScript.
- **Se comprueba antes de publicar.** La publicación se detiene si aparecen llamadas de red en el
  código de la aplicación o si el service worker incluye un archivo de otro origen.

Para comprobarlo, abre las herramientas de desarrollo, ve a la pestaña Red y usa la aplicación. También
puedes cargarla una vez y desconectarte.

Dos detalles que conviene conocer antes de trabajar con datos sensibles:

- **Los documentos recientes se guardan sin cifrar.** Los archivos de hasta 5 MB se conservan en el
  IndexedDB del navegador para no perderlos al recargar. Cierra una pestaña para borrar su documento, o
  usa **Borrar guardados** para borrarlos todos. Otras páginas de la misma dirección `github.io`
  comparten esa zona de almacenamiento. Si eso te afecta, aloja tu propia copia.
- **Un enlace compartido contiene el documento entero.** Quien lo reciba puede leerlo, incluido el
  servicio de chat o de correo con el que lo envíes.

## Otras herramientas

| Herramienta                        | Buena opción para                      | Jsonium, en cambio                                                        |
| ---------------------------------- | -------------------------------------- | ------------------------------------------------------------------------- |
| [jsoncrack](https://jsoncrack.com) | Ver el JSON como un grafo              | No tiene vista de grafo; se centra en archivos grandes, diff y conversión |
| [jqplay](https://jqplay.org)       | Aprender jq y compartir fragmentos     | Ejecuta jq en local, junto al resto de herramientas                       |
| [it-tools](https://it-tools.tech)  | Muchas utilidades pequeñas en un sitio | Solo cubre JSON, con más profundidad                                      |
| `jq`, `fx` y similares             | Scripts y terminal                     | No requiere instalación y tiene interfaz visual                           |

## Límites

- El editor y los documentos guardados están disponibles hasta 5 MB. Por encima se trabaja con el árbol,
  la búsqueda, JSONPath, el diff, la conversión y la validación.
- jq admite documentos de hasta 5 MB y se detiene a los 10 segundos.
- Los filtros de JSONPath (`[?(@.price < 10)]`) no están disponibles. Para eso está jq.
- La validación no comprueba `format`, `contains`, `propertyNames`, `dependentRequired`,
  `dependentSchemas`, `unevaluatedProperties` ni referencias remotas.
- El código generado para Go, Rust, Java, C# y TypeScript se ha compilado con sus herramientas. El de
  Kotlin y Swift, no.
- Los enteros mayores que 2^53 pierden precisión, como en cualquier herramienta basada en `JSON.parse`.

## Desarrollo

Requiere Node 24 o posterior.

```bash
npm install
npm run dev        # http://localhost:5173
```

| Comando             | Qué hace                                          |
| ------------------- | ------------------------------------------------- |
| `npm run typecheck` | Comprobación de tipos                             |
| `npm run lint`      | ESLint, sin advertencias permitidas               |
| `npm test`          | Pruebas unitarias y de componentes                |
| `npm run build`     | Build de producción, con la política de seguridad |
| `npm run preview`   | Sirve el build de producción                      |
| `npm run bench`     | Medición de lectura y recorrido                   |

Para alojar tu propia copia, publica la carpeta `dist` en cualquier servidor estático. Funciona desde un
subdirectorio.

Se aceptan incidencias y pull requests. Un buen punto de partida es otro lenguaje de salida en
`src/core/codegen-languages.ts` u otra consulta de ejemplo. Antes de abrir una pull request, ejecuta la
comprobación de tipos, el linter y las pruebas, e incluye una prueba del cambio. No se aceptan llamadas
de red.

## Arquitectura

```
Hilo principal                  Worker del documento              Worker de jq
editor, árbol, paneles ─────▶   guarda el documento      ──────▶  se crea al usarlo
                       ◀─────   responde con resúmenes            se detiene si tarda demasiado
```

El documento parseado existe una sola vez, dentro del worker. La interfaz recibe un resumen de los nodos
visibles y pide más al desplazarse o expandir. Los recorridos usan una pila explícita en lugar de
recursión, de modo que los documentos muy anidados no la desbordan.

| Carpeta          | Contenido                                                                           |
| ---------------- | ----------------------------------------------------------------------------------- |
| `src/core`       | Motores: modelo del documento, diff, consultas, conversión, esquemas, tipos y mocks |
| `src/workers`    | Puntos de entrada de los workers                                                    |
| `src/lib`        | Hooks, cliente del worker, almacenamiento y traducciones                            |
| `src/components` | Interfaz                                                                            |
| `bench`          | Generador de archivos de prueba y medición                                          |

Hecho con React, TypeScript, Vite, CodeMirror, virtua, js-yaml, smol-toml y jq-wasm.

## Licencia

[MIT](LICENSE)
