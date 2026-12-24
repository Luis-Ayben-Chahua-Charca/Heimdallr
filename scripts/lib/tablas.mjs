// Lector de dependencias escritas en tablas Markdown (p. ej. el plan de un sprint).
// Módulo puro: recibe el texto; quien llama lee los archivos.
//
// Cuenta toda tabla con una columna «Issue» y otra «Depende de»:
//
//   | # | Issue                 | Depende de         |
//   |---|-----------------------|--------------------|
//   | 1 | #10 diseño            | —                  |
//   | 2 | #11 datos · #12 vista | #5 ✅ (ya existe)  |
//   | 3 | #13 informes          | 2                  |
//   | 4 | #14 entrega           | todo lo anterior   |
//
// - Una fila puede llevar varios issues, separados por «·»; cada uno recibe las dependencias.
// - Un número sin «#» es el número de otra fila de la misma tabla (columna «#»).
// - Lo que va entre paréntesis es comentario. «—» o la celda vacía: sin dependencias.

const normalizar = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[*_`]/g, '').toLowerCase().trim();
const esFila = (linea) => /^\s*\|.*\|\s*$/.test(linea);
const esSeparador = (linea) => /^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/.test(linea);
const celdas = (linea) => linea.trim().slice(1, -1).split(/(?<!\\)\|/).map((c) => c.trim());

function issuesDeCelda(celda) {
  return celda.split('·').map((s) => /^\s*[*~_]*#(\d+)\b/.exec(s)?.[1]).filter(Boolean).map(Number);
}

/**
 * @param {string} markdown
 * @returns {{ dependencias: Map<number, number[]>, noReconocidas: string[] }}
 *   `dependencias`: issue → issues de los que depende, sin repetir y sin incluirse a sí mismo.
 */
export function leerTablasDependencias(markdown) {
  const dependencias = new Map();
  const noReconocidas = [];
  const lineas = String(markdown ?? '').split(/\r?\n/);
  for (let i = 0; i + 1 < lineas.length; i++) {
    if (!esFila(lineas[i]) || !esSeparador(lineas[i + 1])) continue;
    const cabecera = celdas(lineas[i]).map(normalizar);
    const colIssue = cabecera.indexOf('issue');
    const colDepende = cabecera.indexOf('depende de');
    const colNumero = cabecera.indexOf('#');
    i += 2;
    const filas = [];
    for (; i < lineas.length && esFila(lineas[i]); i++) filas.push(celdas(lineas[i]));
    i--;
    if (colIssue === -1 || colDepende === -1) continue;

    const porNumero = new Map();
    for (const f of filas) if (colNumero !== -1 && /^\d+$/.test(f[colNumero] ?? '')) porNumero.set(f[colNumero], issuesDeCelda(f[colIssue] ?? ''));
    const anteriores = [];
    for (const f of filas) {
      const issues = issuesDeCelda(f[colIssue] ?? '');
      const celda = (f[colDepende] ?? '').replace(/\([^)]*\)/g, ' ');
      const deps = [];
      if (normalizar(celda).startsWith('todo lo anterior')) deps.push(...anteriores);
      else {
        for (const parte of celda.split(/,|·|\sy\s/)) {
          const t = parte.replace(/[^\p{L}\p{N}#\s]/gu, ' ').trim();
          if (t === '') continue;
          const issue = /^#(\d+)$/.exec(t);
          if (issue) deps.push(Number(issue[1]));
          else if (porNumero.has(t)) deps.push(...porNumero.get(t));
          else noReconocidas.push(parte.trim());
        }
      }
      for (const n of issues) {
        const suyas = new Set([...(dependencias.get(n) || []), ...deps]);
        suyas.delete(n);
        dependencias.set(n, [...suyas]);
      }
      anteriores.push(...issues);
    }
  }
  return { dependencias, noReconocidas };
}
