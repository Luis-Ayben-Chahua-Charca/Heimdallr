// Lector de la sección «Depende de» del cuerpo de un issue.
// Módulo puro: no usa gh, fs ni red (se compartirá con la función serverless de la fase 3).
//
// Regla (PROPUESTA.md, 3.4):
// - La sección empieza en la línea `## Depende de` (sin distinguir mayúsculas, con espacios
//   múltiples, `:` final y `##` de cierre opcionales) y termina en la siguiente regla
//   horizontal (`---`, `***`, `___`) o en cualquier encabezado (`# `, `## `, `### `…).
// - Cada dependencia es una línea `- #N` (también se aceptan las viñetas `*` y `+`).
// - Una línea puede llevar varias (`- #117, #118 y #119`) y un comentario detrás, separado por
//   `.`, `,`, `:`, `;` o `(`. Los números del comentario no cuentan: en
//   `- #325 (su PR…). El #314 también lo toca` solo se lee el 325.
// - `#N (PR #M)` es el issue N. `PR #M (#N)` también es el issue N, el que cierra ese PR;
//   `PR #M` a secas es el propio PR.
// - Un texto que presenta una lista (`- Los issues de pruebas: #262, #263 y #264`) cuenta si la
//   línea acaba en la lista y el texto no niega la dependencia.
// - `- Ninguna.`, `- Ninguno` y `- Ningún issue.` declaran que no hay dependencias.
// - Las líneas sin `#` son texto libre y se ignoran.
// - Tolera finales de línea `\r\n`.
// - En modo estricto se devuelven avisos de las líneas no vacías con otro formato.
// - Fuera del modo estricto se avisa de las líneas que parecen una dependencia mal escrita
//   (`- # 53`, `- #12 y algo más`, `- https://github.com/dueño/repo/issues/53`), para no perder
//   dependencias en silencio. Esas líneas NO se convierten en dependencias.

const ENCABEZADO = /^##\s+Depende\s+de\s*:?\s*(?:#+\s*)?$/i;
const ENCABEZADO_CUALQUIERA = /^#{1,6}(?:\s|$)/;
const REGLA_HORIZONTAL = /^(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/;
const VINETA = /^[-*+]\s+/;
// Una referencia: «PR #M (#N)», «PR #M», «#N (PR #M)» o «#N».
const REFERENCIA = String.raw`(?:PR\s+#\d+(?:\s*\(#\d+\))?|#\d+(?:\s*\(PR\s+#\d+\))?)`;
const LISTA = String.raw`${REFERENCIA}(?:(?:\s*,\s*(?:y\s+)?|\s+y\s+)${REFERENCIA})*`;
// La lista al principio, seguida del final de la línea o de un comentario («fusionado» es el
// estado del PR y puede ir antes del separador).
const LISTA_INICIAL = new RegExp(`^(${LISTA})(?:\\s+fusionad[oa]s?)?\\s*(?:$|[.,:;(])`, 'i');
// Un texto sin números, «:» y la lista hasta el final de la línea.
const LISTA_PRESENTADA = new RegExp(`^([^#:]+):\\s*(${LISTA})\\s*\\.?$`, 'i');
const NIEGA = /(?:^|\s)(?:no|sin|ning[uú]n[oa]?|bloquea)(?=\s|$)/i;
const SIN_DEPENDENCIAS = /^ning(?:una|uno|[uú]n\s+issue)\s*\.?$/i;
const PARECE_REFERENCIA = /#\s*\d+|\/(?:issues|pull)\/\d+/i;

const esFinDeSeccion = (linea) => REGLA_HORIZONTAL.test(linea) || ENCABEZADO_CUALQUIERA.test(linea);

/**
 * Devuelve las líneas (sin recortar) de la sección «Depende de», o null si no existe.
 * @param {string} cuerpo
 * @returns {string[] | null}
 */
export function extraerSeccion(cuerpo) {
  if (typeof cuerpo !== 'string' || cuerpo === '') return null;
  const lineas = cuerpo.split(/\r?\n|\r/);
  const inicio = lineas.findIndex((l) => ENCABEZADO.test(l.trim()));
  if (inicio === -1) return null;
  const seccion = [];
  for (let i = inicio + 1; i < lineas.length; i++) {
    const linea = lineas[i];
    if (esFinDeSeccion(linea.trim())) break;
    seccion.push(linea);
  }
  return seccion;
}

/**
 * Números de issue de una línea de la sección, [] si declara que no hay dependencias o null si
 * el formato no se reconoce.
 * @param {string} linea Línea recortada.
 * @returns {number[] | null}
 */
function leerLinea(linea) {
  if (!VINETA.test(linea)) return null;
  const texto = linea.replace(VINETA, '');
  if (SIN_DEPENDENCIAS.test(texto)) return [];
  let lista = LISTA_INICIAL.exec(texto)?.[1];
  if (!lista) {
    const m = LISTA_PRESENTADA.exec(texto);
    if (m && !NIEGA.test(m[1])) lista = m[2];
  }
  if (!lista) return null;
  return lista.match(new RegExp(REFERENCIA, 'gi')).map((ref) => {
    const numeros = ref.match(/\d+/g).map(Number);
    // En «PR #M (#N)» el issue es el segundo número; en los demás casos, el primero.
    return /^PR/i.test(ref) && numeros.length > 1 ? numeros[1] : numeros[0];
  });
}

/**
 * Lee las dependencias declaradas en el cuerpo de un issue.
 * @param {string} cuerpo Cuerpo del issue en Markdown.
 * @param {{ estricto?: boolean }} [opciones]
 * @returns {{ tieneSeccion: boolean, numeros: number[], lineasNoReconocidas: string[] }}
 *   `numeros` sin repetir y en el orden en que aparecen; `lineasNoReconocidas` son las
 *   líneas (recortadas) de las que hay que avisar.
 */
export function leerDependencias(cuerpo, opciones = {}) {
  const estricto = Boolean(opciones.estricto);
  const seccion = extraerSeccion(cuerpo);
  if (seccion === null) return { tieneSeccion: false, numeros: [], lineasNoReconocidas: [] };

  const numeros = [];
  const lineasNoReconocidas = [];
  for (const bruta of seccion) {
    const linea = bruta.trim();
    if (linea === '') continue;
    const leidos = leerLinea(linea);
    if (leidos) {
      for (const n of leidos) if (n > 0 && !numeros.includes(n)) numeros.push(n);
      continue;
    }
    if (estricto || PARECE_REFERENCIA.test(linea)) lineasNoReconocidas.push(linea);
  }
  return { tieneSeccion: true, numeros, lineasNoReconocidas };
}

/**
 * Recorta un cuerpo dejando solo la sección «Depende de» (encabezado incluido), con sus
 * finales de línea originales. Sirve para guardar capturas de prueba sin datos de más.
 * @param {string} cuerpo
 * @returns {string}
 */
export function recortarCuerpo(cuerpo) {
  if (typeof cuerpo !== 'string' || cuerpo === '') return '';
  const fin = cuerpo.includes('\r\n') ? '\r\n' : '\n';
  const lineas = cuerpo.split(/\r?\n|\r/);
  const inicio = lineas.findIndex((l) => ENCABEZADO.test(l.trim()));
  if (inicio === -1) return '';
  const salida = [lineas[inicio]];
  for (let i = inicio + 1; i < lineas.length; i++) {
    if (esFinDeSeccion(lineas[i].trim())) break;
    salida.push(lineas[i]);
  }
  return salida.join(fin) + fin;
}
