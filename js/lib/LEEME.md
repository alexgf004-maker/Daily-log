# Librerías incluidas en la app

Se sirven desde aquí (y no desde un servidor ajeno) para que nadie de fuera pueda cambiar el código que corre
en la pantalla de la oficina. Solo se bajan al exportar un Excel. Son las copias oficiales de npm, sin cambios.

| Archivo | Paquete | Licencia | Para qué |
|---|---|---|---|
| `xlsx-0.18.5.min.js` | `xlsx@0.18.5` (`dist/xlsx.full.min.js`) | Apache-2.0 | Excel de registros (por persona y por mes) |
| `exceljs-4.4.0.min.js` | `exceljs@4.4.0` (`dist/exceljs.min.js`) | MIT | Excel de asistencia con gráficas |
| `html2canvas-1.4.1.min.js` | `html2canvas@1.4.1` (`dist/html2canvas.min.js`) | MIT | Ya no se usa (las gráficas las dibuja `js/asistencia-graficas.js`). Queda por si alguna pestaña sigue abierta con la versión anterior; se puede borrar desde febrero de 2027 |
