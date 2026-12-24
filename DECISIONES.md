# Decisiones

| # | Decisión | Estado | Responsable | Fecha |
| --- | --- | --- | --- | --- |
| 1 | Lenguaje de la extracción: Node (v24), sin dependencias | Aceptada | Leyni | 17/11/2026 |
| 2 | Sprints por defecto: S1 a S6; los anteriores bajo un filtro | Aceptada | Leyni | 17/11/2026 |
| 3 | Categoría por defecto: campo `Modulo` | Aceptada | Leyni | 17/11/2026 |
| 4 | Frecuencia de actualización en la fase 2: una vez al día (06:00 de Lima), al subir cambios a `main` y con botón manual. Se cambia en `cron`, en `.github/workflows/publicar.yml` | Aplicada; Leyni puede ajustarla | Leyni | 24/12/2026 |
| 5 | Proveedor serverless de la fase 3 | Pendiente | Leyni | — |
| 6 | Nombre y repositorio: `Heimdallr`, repositorio público propio de Leyni | Aceptada | Leyni | 17/11/2026 |
| 7 | ¿Se publican los tableros privados en la fase 3? | Pendiente | Leyni | — |
| 8 | Nombres legibles de las categorías (`nombresCategorias` en el config, p. ej. «ALV» → «Alertas de vencimiento»). Hoy se muestra el código porque el tablero no tiene los nombres y no se inventan | Pendiente | Leyni | — |
| 9 | En modo estricto, los `avisos` copian la línea no reconocida del cuerpo del issue a `data.js`. Aceptable en la fase 1 y 2 (tablero público); revisar en la fase 3 | Pendiente | Leyni | — |
| 10 | Credencial de la fase 2: token clásico con solo `read:project`, en el secreto `HEIMDALLR_TOKEN`. El `GITHUB_TOKEN` no lee proyectos y los tokens de grano fino no admiten proyectos de usuario (documentación de GitHub) | Aplicada | Leyni | 24/12/2026 |
| 11 | Los tableros privados se ven solo en local (`tableros/`, ignorada por git) hasta la fase 3 | Aplicada | Leyni | 24/12/2026 |
