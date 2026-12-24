# Heimdallr

Visor de tableros de GitHub Projects con dependencias entre tarjetas, inspirado en una malla curricular: columnas por sprint, tarjetas por issue, flechas de «depende de» y el estado de cada una.

La especificación completa está en [PROPUESTA.md](PROPUESTA.md) y las decisiones tomadas o pendientes en [DECISIONES.md](DECISIONES.md).

| Fase | Resultado | Estado |
| --- | --- | --- |
| 1 | Script `node scripts/actualizar.mjs` y página `web/index.html` que se abre con doble clic | Hecha |
| 2 | Sitio público en GitHub Pages con el tablero de Farmasil | Workflow listo; falta activarlo (ver [Sitio público](#sitio-público-fase-2)) |
| 3 | Inicio de sesión con GitHub, varios repositorios, cada persona ve solo lo suyo | Pendiente |

## Cómo correrlo (fase 1)

### 1. Requisitos

| Herramienta | Versión | Comprobar |
| --- | --- | --- |
| Node.js | 24 o superior | `node --version` |
| GitHub CLI (`gh`) | 2.x | `gh --version` |

No hay paquetes de npm: no hace falta `npm install`.

### 2. Obtener el código

```bash
git clone https://github.com/Luis-Ayben-Chahua-Charca/Heimdallr.git
```

```bash
cd Heimdallr
```

### 3. Iniciar sesión en `gh` con permiso para leer proyectos

Solo la primera vez. El script usa la sesión de `gh` ya iniciada; nunca pide ni guarda un token.

```bash
gh auth login
```

```bash
gh auth refresh -s project
```

Para comprobarlo, `gh auth status` debe mostrar la cuenta y, entre los permisos, `project`. Para leer un tablero hay que tener acceso a él en GitHub (los tableros privados exigen invitación al proyecto, no solo al repositorio).

### 4. Generar los datos

```bash
node scripts/actualizar.mjs
```

Lee el tablero configurado en `heimdallr.config.json` (hoy el proyecto #3 de `Luis-Ayben-Chahua-Charca`) y escribe `web/data.js` y `web/data.json`. Tarda unos segundos y al final muestra los conteos y los avisos. Esos dos archivos no se suben a git: se regeneran cada vez que se quiera ver el tablero actualizado.

Para otro tablero, sin tocar el config:

```bash
node scripts/actualizar.mjs --owner Luis-Ayben-Chahua-Charca --project 3
```

### 5. Abrir la página

Abrir `web/index.html` con doble clic. No hace falta servidor: los datos llegan por `data.js`. La cabecera muestra cuándo se generaron los datos y avisa si tienen más de 24 horas; para refrescarlos se repite el paso 4 y se recarga la página.

### Si algo falla

| Mensaje | Qué hacer |
| --- | --- |
| «No se encontró el programa gh» | Instalar GitHub CLI desde https://cli.github.com/ y repetir el paso 3 |
| «gh no tiene una sesión válida» | `gh auth login` y después `gh auth refresh -s project` |
| «A la sesión de gh le falta el permiso «project»» | `gh auth refresh -s project` |
| «No se encontró el proyecto…» | Revisar `--owner` y `--project`; si el tablero es privado, pedir acceso a él |
| La página dice que no hay datos | Falta el paso 4, o se abrió una copia de `index.html` sin `data.js` al lado |
| Los datos no cambian | Volver a ejecutar el paso 4 y recargar la página |

### Opciones del script

| Opción | Uso |
| --- | --- |
| `--owner <dueño>` | Dueño del tablero (usuario u organización) |
| `--project <n>` | Número del proyecto |
| `--config <ruta>` | Otro archivo de configuración |
| `--todos` | Actualiza el tablero por defecto y los de la carpeta `tableros/` |
| `--publico` | Se detiene si el tablero o alguno de sus repositorios es privado; lo usa el workflow |
| `--estricto` | Avisa de toda línea de «Depende de» con formato no reconocido |
| `--ayuda` | Muestra la ayuda |

El script es **solo lectura**: nunca modifica issues, tarjetas ni proyectos, y no lee ni guarda tokens. Toda llamada a `gh` pasa antes por una lista blanca (`scripts/lib/solo-lectura.mjs`) que rechaza cualquier subcomando, opción o consulta GraphQL que pueda escribir.

## Varios tableros

`heimdallr.config.json` es el tablero por defecto y el único que se publica. Para ver otros **solo en este equipo**, se crea un archivo por tablero en la carpeta `tableros/`, que git ignora porque puede haber proyectos privados. Ejemplo, `tableros/mi-tablero.json`:

```json
{
  "id": "mi-tablero",
  "dueno": "mi-usuario",
  "proyecto": 7,
  "campos": { "Status": "estado", "Sprint": "columna", "Area": "categoria", "Horas": "estimacionDias", "Hito": "hito" },
  "unidadEstimacion": "horas",
  "tablasDependencias": ["../../mi-repo/docs/sprints/*.md"]
}
```

```bash
node scripts/actualizar.mjs --todos
```

Con más de un tablero, la cabecera de la página muestra un selector y recuerda el último elegido.

- **`id`** (obligatorio aquí): minúsculas, números y guiones. Los datos se escriben en `web/tableros/<id>.js`, también ignorado por git.
- **`campos`**: un campo que el modelo no conoce (`hito` en el ejemplo) aparece en el detalle de la tarjeta con el nombre que tiene en el tablero.
- **`unidadEstimacion`**: `dias` (por defecto) u `horas`.
- **`tablasDependencias`**: archivos Markdown con el plan del proyecto, relativos al archivo de configuración. Se lee toda tabla que tenga una columna «Issue» y otra «Depende de», y se suma a lo que digan los issues. Se admite `#12`, el número de otra fila de la tabla y «todo lo anterior»; lo que va entre paréntesis es comentario.

## Sitio público (fase 2)

El workflow [publicar.yml](.github/workflows/publicar.yml) genera los datos de `heimdallr.config.json` y publica `web/` en GitHub Pages. Se ejecuta cada día a las 06:00 de Lima, al subir cambios a `main` y con el botón **Run workflow** de la pestaña *Actions*. No hace commits, y si falla sigue en línea el último sitio publicado.

Para activarlo, una sola vez:

1. **Pages:** en *Settings → Pages → Build and deployment*, elegir **GitHub Actions** como *Source*.
2. **Token:** crear un [token clásico](https://github.com/settings/tokens/new) con el único permiso `read:project` y fecha de vencimiento. El `GITHUB_TOKEN` de Actions no puede leer proyectos, y los tokens de grano fino no admiten proyectos de una cuenta personal.
3. **Secreto:** en *Settings → Secrets and variables → Actions*, guardarlo como `HEIMDALLR_TOKEN`.
4. **Primera ejecución:** *Actions → Publicar tablero → Run workflow*.

El sitio queda en https://luis-ayben-chahua-charca.github.io/Heimdallr/.

- **Tableros privados:** no se publican. El workflow usa `--publico`, que se detiene si el tablero o alguno de sus repositorios es privado.
- **Token vencido:** el workflow falla y GitHub avisa por correo; se crea otro y se reemplaza el secreto.
- **Repositorio sin actividad:** GitHub desactiva los workflows programados tras 60 días sin actividad en un repositorio público. Se reactivan desde la pestaña *Actions*.

## Vista desplegada por sprint

El botón «Desplegar» de la cabecera de cada sprint abre ese sprint a lo ancho y contrae los demás a franjas (pestañas en pantallas estrechas):

- **Pasos:** las tarjetas se ordenan de izquierda a derecha según sus dependencias dentro del sprint (paso 1 = no depende de nada del sprint; paso N = después de la más tardía de sus predecesoras). Una arista que cierra un ciclo se dibuja discontinua y no cuenta para los pasos.
- **Independientes:** las tarjetas sin relaciones dentro del sprint van en un carril aparte abajo.
- **Viene de / Habilita:** a la izquierda, las predecesoras que están en otros sprints o fuera del tablero; a la derecha, las sucesoras en otros sprints. Al pulsar una se despliega su sprint con esa tarjeta fijada.
- Los filtros atenúan en lugar de ocultar, para que el grafo no cambie de forma.
- El sprint desplegado queda en la URL (`index.html#S1`). Escape o «Contraer» vuelven a la vista normal.

## Configuración

`heimdallr.config.json` define el dueño, el proyecto, el mapeo de los campos del tablero a los del modelo (`campos`), el patrón de las columnas que se muestran por defecto (`columnas.patronPorDefecto`, hoy `^S\d+$`), estados extra (`estadosExtra`), nombres opcionales de categorías (`nombresCategorias`) y la zona horaria con la que se calcula el sprint actual (`zonaHoraria`, por defecto `America/Lima`). El script valida la configuración antes de llamar a `gh`. Los nombres de campos cambian entre tableros: se ajustan aquí, no en el código.

## Dependencias

Se leen de la sección `## Depende de` del cuerpo de cada issue, en líneas con el formato `- #N`. La sección termina en el siguiente encabezado (`#`, `##`, `###`…) o separador (`---`, `***`, `___`). Las líneas de texto libre se ignoran (con `--estricto`, se avisan). Las que parecen una dependencia mal escrita (`- # 53`, una URL al issue, un `#N` en medio de una frase) no se cuentan y siempre generan un aviso. El cuerpo del issue no se guarda en los datos generados.

También se aceptan estas formas:

| Línea | Se lee |
| --- | --- |
| `- #117, #118 y #119, porque prueba esos módulos` | 117, 118 y 119 |
| `- #262: el job de CI.` / `- #124 (instalador).` | Solo el número inicial; el comentario no cuenta |
| `- #216 (PR #235): …` / `- PR #235 (#216) fusionado` | El issue, 216 |
| `- Los issues de pruebas: #262, #263 y #264` | 262, 263 y 264 |
| `- #198`, si 198 es un PR | El issue del tablero que tiene enlazado ese PR |
| `- Ninguna.` / `- Ningún issue.` | Sin dependencias |

## Estructura

```text
heimdallr.config.json   configuración del tablero
scripts/actualizar.mjs  extracción (llama a gh)
scripts/lib/            lógica pura reutilizable: dependencias, tablas, ciclos, columnas, colores, modelo
tableros/               configuración de otros tableros (local, ignorada por git)
.github/workflows/      publicación en GitHub Pages
web/                    página estática (index.html, styles.css, cargar.js, script.js) y datos generados
tests/                  pruebas con node:test y captura del tablero #3
```

## Pruebas

```bash
node --test tests/
```

Incluyen el lector de dependencias, el modelo construido desde la captura real del tablero #3 (`tests/fixtures/tablero-3.json`, con los cuerpos recortados a la sección «Depende de»), una prueba que falla si el código contiene comandos de escritura en GitHub y otra que busca tokens en los datos generados.

## Diferencias del modelo con la sección 4 de la propuesta

- `estados` (raíz): opciones del campo `Status` en su orden.
- `enCiclo` (tarjeta): la tarjeta forma parte de un ciclo de dependencias. La página recalcula los ciclos por su cuenta.
- La columna «Sin sprint» tiene id `sin-sprint` y solo aparece si alguna tarjeta no tiene sprint.
- Una dependencia a un issue que no existe se descarta y queda en `avisos`.
- Una dependencia a un PR enlazado a tarjetas del tablero se guarda como dependencia de esas tarjetas. Si el PR no tiene tarjeta, queda como nodo fuera del tablero con `esPr: true` y la página lo muestra como «PR #N».
