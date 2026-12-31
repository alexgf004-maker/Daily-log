# Contexto del proyecto — Registro de Planilla (INNOVA / DELSUR)

> Este documento le da a Claude Code el contexto completo de la app: qué es, cómo
> está construida, las decisiones ya tomadas, las carencias conocidas y las reglas
> de trabajo. Léelo completo antes de tocar código.

---

## 1. Qué es la app

**Registro de Planilla** (también llamada "Daily-log") es una PWA (aplicación web
instalable) de control de actividad diaria para **~30 empleados de campo** de DELSUR
(distribuidora de electricidad), El Salvador. La usa a diario el equipo de servicios
técnicos y comerciales de INNOVA.

**Qué hace hoy:**
- Registro diario de actividades por empleado.
- Marcaje de entrada/salida por GPS (asistencia).
- Asistencia: tardanzas, salidas tempranas, sábados laborales, alertas del día anterior.
- Viáticos y horas extra (con flujo de aprobación).
- Solicitudes de vacaciones (rangos de fecha), permisos e incapacidades.
- Calculadora de descuentos (ISSS/AFP/Renta) para los empleados.
- **Programación**: los admin arman a diario la asignación de personal + vehículos +
  campañas, y generan una imagen para compartir por WhatsApp.
- Reportes mensuales con exportación a Excel.

**Usuarios y roles:**
- **admin**: Madelyn Osegueda (arma programación, aprueba, ve todo).
- **asistentes**: Patrizzia di Carmen, Luis Alfaro (gestionan un subconjunto de empleados).
- **empleados**: ~30 técnicos de campo.
- **desarrollador**: David García (también es empleado; mantiene la app).

---

## 2. Stack y dónde vive

- **Frontend**: HTML + CSS + JavaScript vanilla (sin framework). Módulos ES6 (`type="module"`).
- **Backend**: Firebase Realtime Database (proyecto `daily-e4f86`,
  `https://daily-e4f86-default-rtdb.firebaseio.com`).
- **Hosting**: GitHub Pages. Repo `github.com/alexgf004-maker/Daily-log`,
  publicado en `https://alexgf004-maker.github.io/Daily-log/`.
- **Seguridad**:
  - **Login por servidor** (Cloud Functions en `functions/`, se publican solas con GitHub
    Actions al cambiar `functions/` en `main`; ver `functions/LEEME.md`). El servidor revisa
    usuario + PIN (con límite de intentos) y entrega un token; la app entra con él a
    **Firebase Authentication** (`signInWithCustomToken`, el uid de Auth = la clave en `users`).
    La app ya **no descarga** la lista de usuarios ni los PIN.
  - Funciones: `login`, `cambiarPin` (el propio usuario), `guardarUsuario` (admin crea/edita,
    PIN opcional al editar), `migrarPines` (se llama sola una vez por teléfono al entrar un admin).
  - Los PIN viven en `pins/{uid}` = `{hash, salt, actualizado, largo, anteriores}` (sha256(salt+pin)). Los del formato viejo
    (`users/{uid}/pin` con salt `INNOVA_SALT_2025_`, o `pins_viejos/{uid}`) se convierten al
    primer login correcto. `pins`, `pins_viejos` y `seguridad_intentos` no los debe leer la app.
  - **PIN demasiado fáciles (dic 2026)**: `functions/pin.js` (`pinDebil`) los reconoce: mismo número (1111), seguidos
    (1234/4321), grupo repetido (1212, 123123), parejas (1122, 112233), casi todo el mismo (111112), años 1940–2035 y los
    más usados (2580, 147258…). Son 309 de los 10 000 de 4 dígitos. Al entrar con uno, `login` **no da token**: responde
    `{cambiarPin, motivo, minimo}` y la app muestra «Elige un PIN más seguro» (`pedirPinNuevo`); vuelve a llamar con
    `nuevoPin` (se revisa el PIN actual con los mismos límites, el nuevo no puede ser fácil) y ahí sí entra. `cambiarPin`
    también los rechaza. El admin sí puede ponerle uno fácil a un técnico (temporal): lo cambia al entrar. La app tiene la
    misma regla en `js/pin.js` solo para avisar mientras se escribe; `tests/pin.test.mjs` revisa que las dos coincidan. La
    prueba de despliegue (`functions/prueba-despliegue.test.js`) prueba este flujo con 1234.
  - **En la oficina (admin y asistentes) el PIN lleva de 6 a 8 números; los técnicos siguen con 4 a 8** (`largoMinimo(rol)`
    en los dos `pin.js`; dic 2026). Tampoco sirve una fecha (150890). Se pide en los mismos lugares: al entrar (`login`),
    en Mi Perfil (`cambiarPin`) y en Usuarios (`guardarUsuario`; editar a alguien sin tocarle el PIN no lo exige).
    A quien ya estaba dentro se le pide sin sacarlo: `revisarMiPin` le pregunta al servidor (`cambiarPin({revisar:true})` →
    `{corto, minimo}`) y sale la misma ventana con «PIN actual» y «Ahora no» (vuelve una vez al día hasta que lo cambie,
    `planilla_pin_luego`). A quien ya cumple no le sale nada (`planilla_pin_revisado`): el largo se anota en `pins/{uid}/largo`
    al guardar el PIN, y a los de antes de esta regla el servidor se lo busca una sola vez.
  - **Usuarios repetidos**: un doble toque en "Guardar" llegó a crear dos fichas con el mismo
    usuario. Ahora el botón se bloquea ("Guardando…", un solo guardado a la vez) y `guardarUsuario`
    aparta el nombre con una transacción en `creando_usuario/{sha256(usuario)}` mientras guarda (si
    ya está apartado: "Ese usuario ya existe"; un apartado de más de 1 min se ignora). Si aun así
    hubiera dos fichas con el mismo usuario, `login` usa la activa (`usuarioPorNombre`), así que
    desactivar la copia nunca deja a nadie afuera. `creando_usuario` tampoco lo lee la app.
  - La sesión guardada (`planilla_session`, ver «Una dirección, varias apps») solo vale si además hay sesión de
    Firebase Auth con el mismo uid; si no, pide entrar de nuevo ("La app se actualizó").
  - **Una dirección, varias apps (dic 2026, `js/acceso.js`)**: Planilla, STC-innova y NetTracker viven en
    `alexgf004-maker.github.io`. Para el navegador son **un solo sitio**: comparten `localStorage`, contraseñas guardadas
    y cachés. Por eso a los técnicos les salía «PIN incorrecto» con el PIN que rellenaba el navegador:
    - Planilla y STC guardaban su sesión con el mismo nombre (`innova_session`): entrar a una sacaba de la otra. Planilla
      usa `planilla_session` y solo borra `innova_session` si es suya (tiene `id` y no `uid`). `leerSesion` pasa la sesión
      vieja al nombre nuevo y, una sola vez por teléfono, recupera a quien STC ya había sacado.
    - Chrome guarda un PIN por usuario **y sitio**: entrar a STC cambiaba el de Planilla. Planilla se guarda como
      `carlos.perez (Planilla)`. Ese nombre va en un campo oculto con `autocomplete="username"` (`loginIdent`,
      `maintIdent`), que nadie escribe; el que se ve lleva `autocomplete="off"`. Chrome prefiere lo que la persona
      escribió sobre lo que pone el código, así que la marca **no** se puede poner en el campo visible.
    - Al cambiar el PIN (obligado o en Mi Perfil) y al entrar con uno escrito a mano, `recordarEnNavegador` le pasa el PIN
      bueno al navegador: Chrome corrige el que tenía sin preguntar, aunque la persona ignore el aviso.
    - Regla: las claves nuevas de `localStorage` empiezan con `planilla_`. Si algún día se usan cachés, borrar solo las
      propias (los service workers de STC y NetTracker borran **todas** las del sitio al activarse).
  - **El login explica por qué no entra** (`avisoNoEntra`): el servidor contesta siempre «Usuario o PIN incorrecto» y además
    `{quedan}` (intentos) o `{anterior:{hasta,por}}` si es un PIN que esa persona ya cambió. `guardarPin` conserva los
    últimos 3 (`anteriores`, cifrados igual) solo para eso; un PIN anterior no acerca al bloqueo (`devolverIntento`). Lo
    que rellenó el navegador y no sirvió se borra del campo; lo que escribió la persona, no.
  - **Si se corta la señal al guardar el PIN nuevo**, la app vuelve a mandar lo mismo y el servidor entra si ya estaba
    guardado. Si el nuevo no coincide cuenta como fallo normal: sin eso, con un PIN viejo conocido se podría adivinar el
    de ahora sin límite.
  - **Campos de PIN nuevo**: son `type="text"` tapados con CSS (`PIN_TAPADO`, `.pin-tapado`), no `type="password"`: ahí
    Chrome ofrecía inventar una contraseña con letras y símbolos, que no sirve como PIN. Para vaciarlos, taparlos o
    destaparlos: `taparPin`, nunca `type='password'` a mano (lo revisa `tests/pin.test.mjs`). La mascota se tapa los ojos
    con los dos tipos de campo (`privateField`).
  - El login y el ingreso de mantenimiento son `<form>` de verdad (los navegadores los reconocen) **sin `name`** en los
    campos: así nada puede terminar en la dirección. Un ingreso a la vez (`unIngreso`, «Entrando…»): antes cada toque era
    un intento.
  - **Límite de intentos del PIN** (5 por usuario cada 15 min): `apartarIntento` anota el intento **antes** de revisar el
    PIN, en una sola transacción, y lo borra si era correcto. No volver a «revisar y anotar después»: con muchas
    solicitudes a la vez el límite no frenaba nada (dic 2026). Un PIN nuevo puesto por el admin quita el bloqueo.
  - Firebase App Check con reCAPTCHA v3 (site key `6Lfd1bMsAAAAAGk4puMSgSLebxVqffk-qsouUIie`).
    - **Nunca esperar sin límite (dic 2026, `js/verificacion.js`)**: la base no se conecta hasta tener la clave de App Check,
      y Firebase no reintenta ni avisa si un archivo de Google no baja. Con mala señal bastaba una falla para quedarse en
      la pantalla del logo hasta cerrar la app. `reintentarVerificacion()` (antes de `initializeAppCheck`) lo vuelve a pedir
      e `insistir()` vuelve a preguntar si Google no contesta.
    - Al llamar una función (`fns.contextProvider`) la app espera esa clave 4 s como máximo (después decide el servidor) y
      no espera la identificación de las notificaciones: con los avisos activados, si fallaba, la solicitud nunca salía.
    - `#bootScreen` avisa a los 9 s («Hay poca señal») y, si faltó un archivo de la app, recarga sola hasta 3 veces. Ese
      script no depende de ningún archivo (va en `index.html`, sin `type="module"`).
    - La copia local de pruebas va sin App Check; para probar esto hay que dejarlo e imitar a Google.

---

## 3. Estructura de archivos

La app nació como un `index.html` monolítico y se ha ido modularizando. Estructura actual:

```
/index.html            → HTML + el grueso del JS de la app (dentro de <script type="module">)
/css/styles.css        → todos los estilos (cache-bust con ?v=N, subir N en cada cambio de CSS)
/js/utils.js           → fechas, formato, cálculo de HE, asuetos, mes cerrado
/js/marcaje.js         → marcaje GPS, sedes, estados de marcaje
/js/asistencia.js      → sábados laborales, resúmenes de asistencia, alertas
/js/espejo.js          → lo que la oficina tiene a la mano: registros y marcas de todos, por fechas y siempre al día
/js/calculadora.js     → cálculo de descuentos ISSS/AFP/Renta
/js/programacion.js    → catálogos de campañas/vehículos, CRUD, guardado de programación
/js/musica.js          → música de fondo (login y app): subida del admin, caché en el teléfono, botón de silencio
/js/avisos.js          → avisos al celular (notificaciones): activar/apagar/probar, token del teléfono
/js/acceso.js          → lo que el teléfono guarda para entrar: la sesión y el PIN en el navegador
/js/verificacion.js    → App Check con mala señal: reintentar y no esperar sin límite
/js/pin.js             → PIN demasiado fáciles (la misma regla que functions/pin.js)
/js/espera.js          → lo que se ve mientras algo tarda: ventanita con avance (Excel) y ruedita tranquila (listas)
/js/campos.js          → fechas y listas con el estilo de la app: el calendario o la lista se abre debajo de su campo
/js/preguntas.js       → las preguntas («¿Quitar el grupo?») y los avisos con «Entendido»: una tarjeta con ícono animado
/js/version.js         → «Hay una versión nueva»: compara version.json con la versión de la página y ofrece actualizar
/version.json          → la versión publicada (se cambia en cada publicación, junto con el <meta name="version-app"> de index.html)
/js/atras.js           → el botón «Atrás» del teléfono (y Esc): cierra lo último que se abrió en vez de sacar de la app
/js/comportamiento.js → dibuja la pestaña Asistencia · Comportamiento (todos, una barra por persona) con lo que calcula `agDatos`
/js/horario.js         → horario propio de una persona (desde qué fecha y qué horas); solo cálculo
/js/corregir.js        → corregir un registro (solo admin): qué se escribe, qué queda anotado y qué se borra; solo cálculo
/js/asistencia-graficas.js → dibuja las gráficas del Excel de asistencia en un lienzo fuera de la pantalla
/js/asistencia-excel.js    → arma ese Excel en segundo plano (Web Worker; si el navegador no puede, en la página)
/js/lib/               → librerías de Excel (xlsx, exceljs), se cargan solo al exportar. Van en la propia app y no
                         desde un servidor ajeno; versiones y origen en js/lib/LEEME.md
/tests/                → pruebas (`node --test tests/*.cjs tests/*.mjs`): asistencia, horas extra, calculadora, PIN,
                         sesión, App Check, temas y lo que la oficina tiene en memoria (espejo)
/sw.js                 → service worker: solo muestra los avisos y abre la app al tocarlos (no guarda caché)
/manifest.json, /icono-*.png → app instalable (pantalla de inicio); en iPhone los avisos lo necesitan
/functions/            → servidor (Cloud Functions): login/PIN (index.js) y avisos (avisos.js)
/database.rules.json   → reglas de la base (se publican solas con GitHub Actions)
```

`index.html` sigue siendo grande (~4600 líneas). Modularizar más (separar admin/empleado)
se ha diferido por ser **alto riesgo estando en producción**. Es candidato a auditoría,
pero cualquier split debe hacerse con extremo cuidado y en rama aparte.

---

## 4. Estructura de datos en Firebase (nodos principales)

- `users/{uid}`: `{nombre, nombreCorto?, cargo?, username, role, activo,
  empleadosAsig[], sede, dispositivoId?, avisosVistosEn?, tutoCampanitaV?, creadoEn?}`. `creadoEn` = cuándo se creó el
  usuario (solo los creados desde dic 2026): antes de esa fecha no le cuentan faltas (`altaDe`). `avisosVistosEn` = hasta cuándo
  el técnico vio su campanita de novedades (timestamp); `tutoCampanitaV` = versión del
  recorrido de novedades que ya vio (campanita, calendario y detalle; obligatorio la
  primera vez, sale una vez por versión; `tutoCampanita` y
  `tutoCampanita2` quedaron de versiones anteriores).
- `registros/{uid}/{key}`: registro diario. Campos según tipo: `{fecha, tipoDia, actividades,
  viatico, he, estadoViatico, estadoHE, estadoEspecial, vacIni?, vacFin?, nota?, ...}`.
  `tipoDia` puede ser: `normal`, `vacaciones`, `incapacidad`, `permiso`, `bienestar`,
  `injustificado`, `asueto`. Al revisar se guarda la hora en `revisadoHEEn`, `revisadoViaticEn`
  y `revisadoEspEn`; con eso se arman las novedades de la campanita del técnico.
- `marcajes/{uid}/{fecha}/{entrada|salida}`: marcaje GPS con timestamp de servidor
  (`ts, lat, lng, precision, sedeUsada, estado, horaStr, minDiff`). Puede tener además
  `justificado: {por, nombre, nota, ts}` — ver sección 5, "Justificar tardanzas".
- `config/`: configuración varia (incluye `config/vehiculos`, `config/campanias`,
  `config/sabadosLaborales`, `config/musica` y `config/musicaDatos`).
- `config/salidasGenerales/{fecha}`: `{hora, por, nombre, en}`. Día en que **todos** salieron antes (Asistencia › «Días que
  todos salieron antes», solo admin). `horarioOficial` (app y servidor) baja la hora de salida de ese día a esa, sin tocar
  ninguna marca: vale también para días pasados y, si se quita, todo vuelve a como estaba. La marca se guarda siempre contra
  el horario de siempre (`horarioDeSiempre`). Las **horas extra no cambian** (así se decidió): siguen contra `horarioBase`.
- `config/cierreSesion`: marca (ms) del último "Cerrar sesión a todos" del admin. Al entrar, cada teléfono
  guarda la marca vigente en `localStorage.innova_sesion_cierre`; si en la base aparece otra distinta, la
  sesión se cierra (al abrir la app o al instante con la app abierta) con el aviso "La app se actualizó".
  No compara relojes. Sesiones sin marca guardada (versiones viejas) se cierran si existe un cierre.
  Con la app abierta, después de cerrar la sesión la app **se recarga** (`cerrarSesionForzada`: espera a que
  termine el cierre, máx. 3 s, refresca la copia de la página con `fetch(..., {cache:'reload'})` y recarga),
  así cada teléfono trae la versión nueva sin cerrarla a mano; el aviso se muestra tras recargar
  (`sessionStorage.innova_aviso_cierre`). Sirve para publicar algo importante y que todos lo tengan ya.
  Al salir (`doLogout`) se detiene la escucha en vivo de la programación y se reabre al entrar.
  Al volver a entrar, si hay música que ese teléfono no tiene, el login la espera con una pantalla de
  avance (`retenerParaMusica`; a los 15 s deja "Entrar sin esperar"). El texto no menciona la música:
  con Halloween dice "Preparando la temporada de Halloween" (calabaza); sin tema, "Preparando la app".
- `sesiones/{uid}` = { desde, salvo } (segundos): **al cambiar el PIN se cierran las demás sesiones de esa persona**.
  Lo escribe solo el servidor (`guardarPin` en functions/index.js), si el PIN de verdad cambió. Una sesión vale si
  empezó en `desde` o después, o si es la que hizo el cambio (`salvo`); lo exigen **todas** las reglas de la base
  (una regla nueva debe llevar la misma condición) y `quienLlama`. Si lo cambia el admin, salen todas. La app escucha
  su propia marca (`vigilarMiSesion`): sale al momento y el login dice «Tu PIN cambió». Los demás teléfonos dejan de
  recibir avisos hasta que vuelvan a entrar. Un registro sin enviar NO se pierde: se queda en el celular y sale al
  entrar otra vez (`miPinCambio` en `reenviarPendientes`).
- `config/tema`: tema para todos (ver "Temas de temporada").
- `config/musica`: `{version, nombre, tipo, bytes, partes, activa, subidoPor, subidoEn}` de la música de
  fondo; el audio va en `config/musicaDatos/{version}/{i}` como texto base64 en partes de 512 KB (la app no
  usa Firebase Storage). Cada teléfono la baja una vez y la guarda en IndexedDB (`innova-musica`); solo
  vuelve a bajarla si cambia `version`. Al subir otra se escriben primero las partes, luego `config/musica`
  y al final se borra la versión anterior. Tope 6 MB por archivo.
- `programaciones/{fecha}`: `{grupos:[{campania, area, empleados[], empleadosNombres[],
  vehiculo, vehiculoNombre, zona}], noDisponibles:{personal[], vehiculos[]}, actualizado, por, dev}`
  (`por` = uid de quien guardó; `dev` = id del dispositivo, para que la escucha en vivo ignore lo propio).
- `asuetos/`, `observaciones/`, `suspensiones/`: nodos de apoyo.
- `avisos_tokens/{uid}/{id}`: `{token, actualizado, equipo}` un registro por teléfono con los avisos
  activados (lo escribe la app; solo el dueño lo lee). `avisos_enviados/{fecha}/{uid}/{tipo}_{antes|despues}`: control
  de los recordatorios de marcar (cada aviso una vez al día; solo el servidor). `avisos_prueba/`: solo en el emulador.

**Reglas de Firebase**: por rol, en `database.rules.json` (resumen en la sección 7). Lo que escribe un empleado se revisa
campo por campo: **si la app del técnico guarda un campo nuevo en `registros` o `marcajes`, hay que agregarlo a la lista
de `.validate`** o la base lo rechaza.

---

## 5. Decisiones de diseño ya tomadas (no revertir sin consultar)

- **Marcaje GPS**: sedes con radio 100 m (Plantel Central: 115 m) — Plantel Central
  (13.688409755143281, -89.27993065477382), Plantel Central · Gestión de la
  medida (13.687696, -89.280831), Subestación Cucumacayán
  (13.693570433295193, -89.20564341328895), Subestación Zacatecoluca
  (13.508016211954466, -88.86875891706555), Subestación San Vicente (13.645885, -88.786376;
  radio 110 m). Hora de servidor, no del teléfono.
  Horario: L-J 07:00-17:00, V 07:00-16:00, Sáb 06:00-14:00, Dom sin evaluación.
  Tolerancia 0 min (7:00 en punto). El horario es igual para todas las sedes.
- **Horario propio de una persona** (dic 2026; lo pone solo el admin en Usuarios › Editar datos, opción B «la semana en barras», `hz*` en
  index.html y `.hz-*` en el CSS): `users/{uid}/horarios/{desde}` = `{d1:'06:00-16:00',…,d5:'06:00-15:00'}` o `{normal:true}` (d1 = lunes).
  Cada uno vale desde su fecha hasta la del siguiente: al cambiarlo, lo anterior se queda igual. Sábado y domingo van como todos. Cálculo en
  `js/horario.js`; `horarioBase`, `calcularHE`, `horarioOficial`, `completarMarca`, `marcasDia`/`marcasMes` y `corregir` reciben `horarios` al
  final (en index.html, `horariosDe(uid)`): **todo cálculo nuevo con la hora oficial debe pasarlo**. A quien tiene o tuvo uno propio, tarde/a tiempo
  se saca al leer la marca y no de lo guardado. En el servidor, `functions/horario.js` (lo mismo; valida y guarda en `guardarUsuario`, solo
  desde el mes en curso) y los recordatorios usan la hora de cada quien (tarea cada 5 min de 4 a.m. a 10 p.m.). Los registros ya guardados no se
  recalculan solos.
- **Sedes**: las sedes viven en SEDES (js/marcaje.js) y se listan a mano
  en 3 <select> de index.html (uSede, adPerfilSede, sedeTempSede): agregar una
  requiere tocar los 4 lugares, más la lista `SEDES` de `functions/avisos.js` (recordatorios).
- **Detección automática de sede** (el personal rota): quien tiene sede asignada (fija o
  temporal) puede marcar entrada y salida en CUALQUIER sede oficial; se guarda la que
  detectó el GPS en `sedeUsada` (`ubicarSede` en js/marcaje.js). Si está dentro de dos
  a la vez (Plantel y Gestión de la medida) gana la suya; si no, la más cercana.
  "Prueba" solo vale para quien la tiene asignada. La sede asignada sigue decidiendo
  quién marca y a quién le llegan los recordatorios. En Asistencia se ve dónde marcó
  ("Cucumacayán → Zacatecoluca" si salió de otra) y se resalta si no es la suya.
  Los imports de marcaje.js/asistencia.js llevan `?v=N`: subirlo si cambian sus exports.
- **Vínculo de dispositivo anti-fraude**: cada empleado queda vinculado a un
  `dispositivoId` (UUID en localStorage); si marca desde otro equipo se bloquea. El admin
  puede reiniciar el vínculo.
- **Sesión** en localStorage (`planilla_session`; el empleado sigue logueado aunque cierre la app o entre a STC).
- **Cierre de mes automático**: a partir del día 1 del mes siguiente, el mes anterior
  queda de solo lectura (`mesCerrado`).
- **Calculadora**: solo cálculo en pantalla, no guarda nada en Firebase. Tramos de renta
  fijos en el código.
- **Programación** (sección grande, muy iterada — el diseño actual es el aprobado tras
  varios rechazados):
  - Solo admin arma la sección.
  - **Guardado** (`persistProg`): cada cambio guarda el día completo en segundo plano, en orden (si llega
    otro cambio mientras se guarda, se vuelve a guardar al terminar) y limpiando valores vacíos
    (`limpiarGrupoProg`). Indicador bajo la fecha (`#progGuardado`, `htmlGuardadoProg`): "Guardando…",
    "✓ Guardado · hora", "Guardando… revisa tu señal" a los 6 s, y si falla un aviso rojo con el motivo
    (`motivoErrorProg`: permiso → "sal y vuelve a entrar"; sin internet) + botón **Reintentar** y un toast.
    Si se cierra la app con algo sin guardar, el navegador pregunta. Antes los fallos no se avisaban
    (reporte de la admin: "no guarda los cambios").
  - **En vivo** (`escucharProgEnVivo`): el tablero escucha el día abierto; si otra persona (u otro dispositivo)
    guarda, se actualiza solo y avisa "Actualizado con cambios de X". Antes cada pantalla pisaba a la otra.
    Si se está escribiendo una zona, se aplica al salir del campo.
  - **Carga de un día** (`cargarProgramacionFecha`): el tablero queda bloqueado y no se guarda nada hasta que
    termine (antes un cambio en ese momento guardaba los grupos del día anterior en el nuevo); vale solo la
    última carga; si falla, queda bloqueado con "No se pudo cargar este día · Reintentar".
  - Las campañas ocupan la pantalla (separadas **Campo** / **Plantel**), cada una con
    botón "+ grupo"; los grupos son cajas.
  - Un **botón flotante "Personal libre (N)"** abre un panel deslizable con la lista
    completa de personal + buscador. Flujo: tocar botón → elegir persona → el botón se
    pone verde "Asignar: X" → tocar la caja del grupo. **No usar drag & drop** (se probó
    y se rechazó; en celular no funciona bien).
  - **Ausentes y "Copiar de…"**: quien tiene ausencia ese día (vacaciones —también por rango—,
    incapacidad, permiso, bienestar, injustificado; `ausenciaEnFecha`) no sale en "Libres" y **no se
    copia** al copiar otro día (`quitarAusentesDeGrupos`): sale un aviso "No se copió a X (vacaciones)…".
    Si alguien asignado tiene ausencia (p. ej. se registró después de armar), arriba del tablero sale
    "X está en un grupo pero tiene … este día" con "Quitar" (`progQuitarAusente`). Registrar o quitar
    una ausencia actualiza el tablero sin recargar (`refrescarAusentesProg`). `progAusTipo` = uid → tipo.
    Al copiar se conserva la lista "No disponibles" del día destino (no se trae la del otro día).
  - Vehículo se elige DENTRO del grupo (botón "+ Asignar vehículo"): pick-ups y motos
    disponibles en verde, no-disponibles (mantenimiento/prestado/baja) en rojo y no
    seleccionables.
  - **Zona/detalle**: texto libre, opcional, solo en grupos de campo.
  - **Imagen para WhatsApp**: dibujada en canvas. Cada grupo en tarjeta con fondo suave
    (zona en chip azul, personal al centro, vehículo en chip verde). Campañas con título.
    "Verificación de factibilidad" siempre al final de Campo. Sección "No disponibles"
    con etiquetas: Vacaciones, Incapacidad, Permiso, Día de bienestar, Permiso injustificado.
  - **Ausencias** (sub-pestaña, atajo de admin): registra incapacidad (inicio + días),
    vacaciones (inicio + fin), permiso/bienestar/injustificado (un día). Escribe en la
    planilla del empleado cada día del rango, **respetando meses cerrados y días ya
    registrados** (no duplica ni pisa). Saca a la persona de "Personal libre" esos días.
- **Aprendizaje transversal de diseño**: en celular no caben "personal fijo + campañas"
  a la vez; validar el enfoque antes de construir. La app se usa **mayormente en celular**.
- **Justificar tardanzas/salidas tempranas** (para que no ensucien el recuento del mes):
  solo el **admin** puede justificar (los asistentes ven el detalle pero no el botón).
  Se hace desde el detalle mensual de Asistencia (clic en un empleado → junto a cada
  tardanza/salida temprana hay un enlace "Justificar" / "Quitar justificación"). Guarda
  `justificado:{por, nombre, nota, ts}` dentro del propio `marcajes/{uid}/{fecha}/{tipo}`
  (no se borra ni se mueve el marcaje original — el dato crudo se conserva siempre).
  Una marca justificada **no cuenta** en `diasTarde`/`minTarde`/`salidasTemp`/`minTemp`
  (mensual) ni en las listas/contadores del día (`asistenciaHoy`/`asistenciaDia`), pero
  sigue mostrándose en el detalle y en el Excel exportado con el badge "Justificado", en
  vez de ocultarse — es trazabilidad, no borrado.
- **Asistencia · Comportamiento** (pestaña junto a "Por colaborador"): gráficas del mes hechas con `asistCache`, sin
  lecturas aparte (`js/comportamiento.js`, estilos `.gz-*`, 27 dic 2026).
  - Grupo: fila con todas las personas (el círculo se pone rojo según sus llegadas tarde), los cuatro totales, **una barra
    por persona con su mes adentro** (tarde · sin marcar · a tiempo · ausencia · asueto; primero quien más falla; se cambia
    entre entradas y salidas con `agFoco`), día por día (al tocar, quiénes) y por día de la semana.
  - Persona (`agSel`): sus cuatro totales, a qué hora entró y salió cada día contra su hora oficial, la lista de los días
    que llegó tarde o salió antes, y por día de la semana. Debe conservar la clase `ag-per` (la usa el botón «Atrás»).
  **En la lista salen siempre todos, sin «ver más»**: «me gustaba donde salían todos, el formato de antes era bueno». Se
  probaron calendario de colores, puntos, solo números y dona con barras, y ninguno gustó tanto: si se cambia, rediseñar
  sobre este formato y no inventar otro.
  Mismos colores del calendario de Asistencia (verde a tiempo, rojo tarde, ámbar salió antes). Las marcas justificadas
  cuentan como a tiempo. Los estilos `.ag-*` y `.cp-*` que ya no se usan, y las funciones `contar` y `comparar`, se quedan
  una publicación más para quien tenga la página anterior abierta. La pestaña elegida se recuerda en `localStorage.asistModo`.
- **Corregir y borrar registros: solo el admin** (opción B «Tocar el dato», aprobada, dic 2026; `corPintar`/`corGuardar`/
  `corBorrar` en index.html, cálculo en `js/corregir.js`, estilos `.cor-*`). En el detalle, cada dato con lápiz se corrige ahí
  mismo; lo viejo se ve tachado y nada se escribe hasta «Guardar». Se abre tocando el día completo en Registros › persona (`rgAbrir`; flechita `.rg-cor` a la orilla): opción A elegida por el usuario, sin
  lápiz ni botón y sin hacer más alto el cuadro
  (también tocando el registro en Pendientes). Las horas extra NO se escriben a mano: salen de la fecha y
  las horas, igual que al registrar; si cambian, vuelven a «por aprobar» (si quedan iguales, lo aprobado se conserva).
  - Queda en `registros/{uid}/{key}/correcciones/{ms}` = { en, por, nombre, motivo?, cambios:[{q,a,n}] } (varias si se corrige
    varias veces); se ve en el detalle, también al técnico, y le sale en la campanita (no manda aviso al celular).
  - Lo borrado se copia a `registros_borrados/{uid}/{key}` (con quién y cuándo; `aviso:true` = sale en su campanita). No hay
    pantalla para recuperarlo: se haría desde la consola de Firebase. Unas vacaciones se borran completas (`paraBorrar`).
  - El asueto que anota la app no se corrige aquí: se quita en Asuetos. En un mes cerrado pregunta antes.
  - Reglas: en `registros` el asistente solo escribe días que no son de trabajo (`tipoDia` ≠ normal, p. ej. los asuetos que
    anota la app al abrir el Dashboard); los de trabajo, solo el admin.
- **Aviso de versión nueva** (`js/version.js`, 27 dic 2026): quien tiene la app abierta desde antes de publicar ve abajo una
  tarjetita con «Actualizar». **AL PUBLICAR cambiar `version.json` y el `<meta name="version-app">` de index.html**
  (fecha.número, iguales; lo revisa `tests/version.test.mjs`). Si se olvida, no falla nada: solo no sale el aviso.
  Revisa a los 5 s de abrir, cada 10 min con la app a la vista y al volver a ella; solo avisa si la publicada es más nueva.
  La app nunca se recarga sola. Al tocar «Actualizar»: si la oficina tiene algo guardándose, pide esperar; si hay algo
  escrito sin guardar, pregunta; y sin señal lo dice y deja la app abierta (antes de recargar se baja la página). Con la ×
  se quita y vuelve a salir pasada una hora. En el login no se muestra. Las ventanas la tapan (z-index 44), y el botón de
  música, «Personal libre» y los avisos de abajo se suben con `body.hay-version`.
- **Ventanas (modales)**: todas usan el estilo de hoja de "aprobar horas extra" (`.mo.sx-mo` +
  `.modal.ds.sx`, clases `he-*` y `sx-*`). En celular suben desde abajo y en PC quedan centradas.
  Un `<select class="sx-oculto">` se muestra como tarjetas en su `.sx-ops[data-for]` (`sxPintarOps`,
  se redibuja solo al abrir la ventana). Los atajos de fecha son `.he-chips[data-fecha]` + `sxFecha`.
  Si agregas una ventana nueva, usa ese mismo patrón.
- **Excel de Asistencia** (`exportarAsistencia`): la página prepara los datos, `js/asistencia-graficas.js` dibuja las
  gráficas en un lienzo que nunca entra a la página y `js/asistencia-excel.js` (Web Worker) las comprime y arma el
  archivo con ExcelJS. Hojas: Gráficas, Mapa del mes (celdas de colores con letra T/S/X/J/F y nota con las horas), Por
  persona (frase + gráficas de entrada/salida), Resumen y Detalle. **Nunca volver a fotografiar la página**: antes se
  metían cajas de 900 px en `<body>` y html2canvas copiaba la app entera por cada foto; en el teléfono la pantalla se
  encogía y se congelaba 1–3 s por persona. Sus gráficas tienen el diseño anterior al de la pestaña
  (27 dic 2026); los números son los mismos. Los demás Excel siguen con SheetJS.
- **Ventanita de espera** (`conEspera` + `js/espera.js`): todo Excel la usa. Dice por dónde va, se puede cancelar, avisa
  «Excel listo» y, si falla, lo dice ahí mismo con «Volver a intentar». Mientras está abierta, otro toque no hace nada.

---

- **Música de fondo**: el admin la sube en Perfil → Administración → "Música de la app" (también puede
  apagarla para todos o quitarla). Suena en el login y dentro de la app, en bucle y a volumen bajo, con un
  botón flotante abajo a la izquierda para silenciarla (cada persona; se recuerda en `innova_musica_silencio`).
  Los navegadores no dejan sonar audio sin un toque: si no puede arrancar sola, empieza con el primer toque o
  tecla. Se pausa cuando la app queda en segundo plano.

- **Asistencia, horas de cualquier día**: pestaña "Por día" (elige el día; entrada y salida de todos, ordenados por
  hora de llegada, con estado y sede; tocar a alguien abre su detalle en ese día). En el detalle de cada persona,
  "Día por día" (todos los días con entrada y salida, también días no laborales con marca) o "Solo incidencias".
  Usa los marcajes y registros del mes que ya baja el resumen (`asistCache.marcs`/`regs`): sin lecturas extra.
- **Compañeros del día en un registro** (solo admin y asistente): "Anduvo con" en el detalle de un registro y en
  el día por día del perfil del empleado. Sale del grupo de la Programación de ese día y de los nombres escritos
  en las actividades (nombre + apellido, o solo el nombre si es único y va después de "con"/"y"). Tocar a uno
  abre al momento lo que esa persona registró ese día y su marcaje (`verCompanero`).
- **Actividades prellenadas** (empleado, Nuevo Registro): al elegir el día (Normal o asueto trabajado), si está
  en la Programación de esa fecha, Actividades empieza con "Campaña en zona, con A y B." (`prellenarActividades`,
  `textoDeProgramacion`; "e" antes de i/hi). Solo si el campo está vacío o aún tiene el texto de la app: nunca
  pisa lo que escribió; al cambiar de día se reemplaza (o se vacía si ese día no tiene programación). Aviso
  "Tomado de tu programación" (`#empActsProg`) mientras no lo edite. Se puede guardar tal cual (decisión de
  la admin). Lee la programación con `progDelDia` (caché por fecha): una lectura por día elegido.
- **Viático automático** (mismo momento): si el grupo del técnico en la programación de ese día es de
  `area:'campo'`, el viático viene encendido ("encendido por tu programación de campo"). Si en Actividades
  aparece una de `PALABRAS_OFICINA` (sellado, oficina, bodega, "no salí"; palabra completa, sin importar
  tildes ni mayúsculas) se apaga solo y dice por qué; si la borra, vuelve. Si el técnico toca el interruptor
  (`viatTocado`), manda él en ese registro. "plantel" no apaga a propósito ("salí del plantel a…").
- **Pantalla "Novedades en tu registro"** (`#novReg`, estilo del anuncio de avisos): explica las actividades
  prellenadas y el viático automático; una sola vez por celular (`localStorage.innova_novedad_registro_1`),
  solo técnicos, "Entendido" a los 6 s. Nunca sale encima del anuncio de avisos (cada uno espera al otro).
  Para una novedad futura: cambiar el texto y subir el número de la clave.

### Avisos al celular (notificaciones)
- *(Quitado, nov 2026)* El anuncio a pantalla completa "Ya te pueden llegar avisos al celular" salía muy seguido,
  aun a quien ya los tenía activados (la gente se quejó). Ya no sale; no volver a ponerlo.
- Cada persona los activa en su teléfono: tarjeta "Activa los avisos" en el inicio del empleado
  (se puede posponer 7 días) o fila "Avisos al celular" en Mi Perfil (empleado y admin), con
  "Mandarme un aviso de prueba" y "Apagar". Al cerrar sesión el teléfono deja de recibir los avisos de
  esa persona; al volver a entrar se reactivan solos si el permiso ya estaba dado.
- Avisos (servidor, `functions/avisos.js`):
  1. **Recordatorios de marcar** (`recordatorioMarcaje`, cada 5 min de 5–7 a.m. y 1–9 p.m., lun–sáb):
     dos avisos por marca, 5 min antes de la hora oficial y, si sigue sin marcar, 5 min después.
     - Entrada (6:55 y 7:05 lun–vie; 5:55 y 6:05 sáb): a quien está activo, tiene sede, le toca trabajar
       (sábado solo si está en ese sábado laboral), no es asueto (fijos + `asuetos/`), no tiene
       vacaciones/incapacidad/permiso/bienestar/injustificado ese día (salvo rechazado), no está
       suspendido y no ha marcado entrada.
     - Salida (4:55 y 5:05 lun–jue, 3:55 y 4:05 vie, 1:55 y 2:05 sáb): a quien marcó entrada y no salida.
     Cada aviso una vez al día (`avisos_enviados/{fecha}/{uid}/{entrada|salida}_{antes|despues}`).
     Les llegan a los empleados y también a la admin si tiene "Sede para marcar" (la asistente no marca).
  2. **Aprobaciones/rechazos**: al revisar HE, viático o día especial (cambia `revisadoHEEn`,
     `revisadoViaticEn` o `revisadoEspEn`); mismos textos que la campanita.
  3. **Programación**: botón "Avisar al equipo" en Programar (no se manda sola porque la programación
     se guarda con cada cambio). Avisa a cada asignado su campaña, zona, compañeros y vehículo, y dice
     quiénes no tienen los avisos activados.
  4. **Cierre de mes** (`avisoCierreMes`, todos los días 08:00; solo actúa 3 días antes del último
     día del mes y el último día, p. ej. 28 y 31 de octubre): cuenta horas extra y solicitudes
     pendientes con el mismo criterio que `loadPend` (`contarPendientesCierre`), solo con fecha hasta
     fin de mes (incluye meses anteriores aún pendientes; no las solicitudes de meses futuros). Si hay,
     avisa a cada admin activa: "Faltan revisar 4 días con horas extra y 2 solicitudes. Octubre se
     cierra el sábado 31." (el último día: "se cierra mañana"). Fijo, botón "Ver pendientes", abre
     `./?pend=1` (o con la app abierta el SW manda `ir-pend`) y etiqueta `cierre-YYYY-MM` (el del 31
     reemplaza al del 28). Botón "Probar aviso de cierre" en Mi Perfil del admin (`probarAvisoCierre`:
     solo admin, manda ya y solo a quien lo pide; si no hay pendientes responde "No hay pendientes").
     En la app, Pendientes muestra el aviso fijo "El mes se cierra el [día]…" a la admin en esos mismos
     días (del 3.er día antes del último al último) si quedan pendientes hasta fin de mes; usa los
     datos de `loadPend`, sin lecturas extra.
- Se mandan mensajes "solo datos" y `sw.js` los muestra (igual en Android e iPhone). Los tokens que
  ya no sirven se borran solos.
- Los recordatorios de marcar son más notorios (Android): se quedan en pantalla hasta que los toquen
  (`requireInteraction`), imagen grande (`aviso-entrada.jpg` / `aviso-salida.jpg`), botón "Abrir para marcar"
  (abre `./?marcar=1`, o con la app abierta el SW le manda `ir-marcar`: va a la tarjeta de marcaje y la
  resalta) y vibración fuerte en el segundo aviso. `badge-96.png` = ícono blanco de la barra de arriba.
  Sonido propio y "mostrar en pantalla" no los controla la web: en Mi Perfil hay una ayuda
  ("Que los avisos se noten más") para configurarlo en Android e iPhone.

## 6. Rendimiento (ya optimizado, mantener el patrón)

Historia: al principio se leía `registros/{uid}` empleado por empleado **en cada pantalla** (~30 viajes en fila); después,
el nodo completo de una vez (rápido con pocos datos, pero crecía cada mes hasta tardar 11 s). Hoy (`js/espejo.js`, ver «La
oficina no baja el historial»):
- Se escucha una sola vez por sesión, **todas las personas a la vez** y solo las fechas que hacen falta; después las
  pantallas leen de la memoria. No hay cachés que invalidar al escribir: lo que se guarda (aquí o en otro teléfono) entra solo.
- `getUsers()`: en la oficina siempre al día; el técnico la guarda 15 s.
- Las acciones del tablero (asignar/quitar persona y vehículo, zona, grupos) **renderizan
  de inmediato y guardan en segundo plano** (no esperan la confirmación de Firebase).

**Regla**: nunca leer `registros` o `marcajes` con `get` en bucle ni completos. Pedir las fechas con `cubrir()` y leer con
`de(uid)`. Lo que no dependa de otra cosa, pedirlo junto (`Promise.all`).

**Mi asistencia (técnico, nov 2026)**. RR.HH. aprobó usar el marcaje para descuentos y amonestaciones, así que
el técnico ve sus incidencias con **el mismo cálculo que la oficina** (`resumenMesEmpleado`, vía `incidenciasMes`):
días hábiles sin ninguna marca (sin vacaciones/permiso/incapacidad/asueto/bienestar), llegadas tarde y salidas
antes, con minutos; lo justificado por la oficina se muestra tachado y no cuenta. Hoy sin marcar no cuenta hasta
que termine el día (en la oficina tampoco). Qué justifica un día y qué no: ver «Auditoría general» abajo. Dónde:
- **Mi Historial** con selector «Registros | Asistencia» (`histVista`): Asistencia = boleta (`aiBoletaB`) con
  cada incidencia y totales.
- **Aviso de cierre de mes** (últimos 4 días) y **Resumen del mes** (días 1–3): tarjeta de tres números
  (`aiTarjetaA`) con «Ver cada incidencia» → `verMiAsistencia(mes)`.
- **Marca olvidada** (`olvidoMarca`, RR.HH. pidió que cuente): día pasado con una sola marca (entrada sin salida o
  al revés) y sin permiso/vacaciones registrado. Cuenta igual en la oficina (lista, detalle, frase de
  Comportamiento, Excel «Mapa del mes», «Resumen» y «Detalle»). Hoy no cuenta: todavía puede marcar.
- La oficina puede **justificar** una marca olvidada (mismo botón «Justificar»): se guarda
  `marcajes/{uid}/{fecha}/{lado} = { justificado }` sin `ts`. Por eso una marca **real** es la que tiene `ts`
  (hora del servidor); `resumenMesEmpleado`, `marcaTxt` y el historial del técnico ignoran el lado sin `ts`.
- No se muestra ninguna escala de sanciones (RR.HH. no la ha definido).
- Pruebas: `tests/asistencia.test.mjs` (`node --test tests/*.cjs tests/*.mjs`).
- **Recorrido «Ahora ves tu asistencia»** (técnicos, una sola vez por persona: `users/{uid}/tutoAsistenciaV`, con
  regla propia en `database.rules.json`). Usa el motor del recorrido de la campanita (`TOURS.asistencia`,
  `TOUR_ASIS`): 1) el selector Registros | Asistencia, 2) cada tipo de incidencia, 3) el total y que cuenta para
  planilla. Cada paso espera 8–12 s antes de dejar avanzar (que lo lean de verdad). Sale después del de la campanita.

**Guardado con mala señal (mantenimiento, nov 2026)**. Quejas: «a veces no guarda», «guardé y no aparece».
Causas encontradas (reproducidas en el emulador con un proxy que deja la conexión «colgada»):
- Al volver a la app tras tener el celular bloqueado, la conexión con Firebase puede quedar colgada (parece
  abierta, no pasa nada). Las lecturas previas al guardado (`users/{uid}`, duplicado) no tenían límite: el botón
  se quedaba en «Guardando...» para siempre.
- A los 12 s salía «intenta de nuevo» aunque el registro seguía en camino; si cerraban la app, se perdía.
Arreglo (en `index.html`, junto a `guardarReg`):
- `reconectarFirebase()` (goOffline/goOnline) al volver a la app después de ≥ 1 min oculta y al evento `online`.
- Cada registro se envía con **clave fija** (`push(ref).key` + `set`) y antes se apunta en `localStorage`
  (`innova_reg_pend`: `[{uid,key,datos,en,revisar?}]`). `reenviarPendientes()` lo reenvía al entrar, al reconectar
  (`.info/connected`) y al volver a la app; con la misma clave nunca se duplica (las reglas no dejan escribir dos
  veces; si el rechazo es porque ya está, cuenta como guardado — `enviarRegistro`).
- Si a los 12 s no llegó: el formulario se limpia y el aviso `#empPendEnvio` dice que quedó en el celular y se
  enviará solo; cuando llega, «✓ Tu registro del … ya llegó». Reintentar ese día: «Este día ya lo guardaste».
- Lecturas previas con límite (`conTiempo`, 10 s): si no contestan o no hay internet, el registro queda igual en el
  celular con `revisar:true` y, al volver la señal, se pregunta si ese día ya tenía registro antes de enviarlo
  («Ya habías registrado…»). Antes decía «No hay conexión» y no se guardaba nada. El duplicado se busca solo por esa fecha (consulta con `.indexOn` fecha), no todo el historial.
- Marcaje: si tarda 15 s, el aviso cambia a «Tu señal está lenta… seguimos intentando, no cierres la app».

**La oficina no baja el historial: escucha por fechas (`js/espejo.js`, dic 2026).** Antes, al entrar un admin o asistente
se bajaban TODOS los registros de todos (y todas las marcas la primera vez que se pedían): pasaba de 2 MB, crecía cada mes,
y con poca señal el Dashboard tardaba 11 s. Peor: Firebase compara cada escucha completa al reconectarse, así que al volver
a la app con que UNA persona hubiera marcado se bajaban otra vez todas las marcas. Ahora hay una escucha por persona y por
tramo de fechas, y cada tramo se pide solo cuando hace falta:

| Tramo | Qué trae | Cuándo se pide |
|---|---|---|
| `cerca` | últimos 6 días y todo lo que venga | al entrar (es lo que enseña el Dashboard) |
| siempre | HE por aprobar, solicitudes por aprobar y vacaciones, de cualquier fecha | al entrar |
| `lejos` | hasta 40 días atrás | en segundo plano, con el Dashboard ya puesto |
| `AAAA-MM` | un mes más viejo | al abrir ese mes (si es el perfil de una persona, solo el de ella) |
| `todo` | todo lo anterior | solo la auditoría |

- **Leer algo de la oficina**: primero `await regsVivos.cubrir(desde, hasta)` (o `getAllRegs` / `getRegistrosAll` / `regsDe`,
  que ya lo hacen) y después `regsVivos.de(uid)`. Trae más fechas de las pedidas: **siempre filtrar** por la fecha que se
  quiere, y no modificar lo que devuelve. Sin fechas = historial completo (caro: solo para lo que de verdad lo necesita).
  Las marcas, igual: `marcasVivas`, `marcasDelDia`, `marcasDelMes`.
- **Lo que importa sin fecha va en `siempre`** (`regsVivos`, en `index.html`). Si se agrega otro caso (p. ej. otro estado por
  aprobar), agregarlo ahí **y su índice** en `.indexOn` de `registros/$uid` (`database.rules.json`): sin el índice la
  consulta funciona igual, pero la base manda el historial completo de cada persona. Publicar las reglas **antes** que la app.
- La lista de usuarios también está en vivo (`usuariosVivos`): un usuario nuevo entra solo en lo que ya se escucha.
- Quien ya no tiene ficha pero sí registros se busca aparte (`buscarSinFicha`), sin bajar el historial de los demás.
- Se cierra en `doLogout` (`detenerEspejos`). Los técnicos no usan esto: cada quien lee lo suyo, y sus marcas por mes.

Medido con teléfono mediano y 4G lento, 28 técnicos y 5 meses de datos (antes → ahora): Dashboard con números 11.1 → 3.1 s;
Usuarios 6 → 0.1 s; volver a la app cuando alguien marcó 0.9 MB → 10 KB; sin internet, las pestañas ya vistas siguen
mostrando sus datos (Asistencia y Usuarios quedaban vacías). Lo que se ve es idéntico: se compararon más de 700 pantallas
(meses, personas, días, Excel) entre las dos versiones, con casos raros.

---

## Temas de temporada

> **Login de Navidad en casa: tarjeta «Carta a Santa» (dic 2026).** Reemplaza a la de galleta de jengibre (que queda
> como respaldo si falta el atributo). `<html data-nv-tarjeta="carta">` en `index.html` (fijo, para que no parpadee la
> anterior); estilos al final de `css/temas/navidad.css` (solo con `html.nav-casa`); piezas en `js/navidad-tarjeta.js`:
> «Querido Santa:», el sobre rojo de correo aéreo que asoma ~22 px bajo la hoja y el sello de lacre (se aplasta al
> tocar «Ingresar»). Hoja de cuaderno con renglones y margen rojo; lo escrito en letra manuscrita Caveat 600
> (`assets/fuentes/caveat-600.woff2`, 52 KB, solo se descarga en esta etapa). Se descartaron: postal, regalo, suéter,
> calendario de Adviento y ventana empañada. El sobre se achicó porque tapaba la casita.

> **Movimiento de la mascota (dic 2026, revisión «no se ve natural»).** Medido cuadro a cuadro (posición de cabeza,
> cuerpo, piernas), no a ojo. Hallazgos y arreglos en `js/green-actor.js` y `js/navidad-mascota-escenas.js`:
> - Las escenas del login se arman con pedazos de otras (puntillas → tirar → devolver → registro) y varias desplazan
>   el cuerpo de lado (`dx` hasta ±88). Al cortar un pedazo, el resorte regresaba el cuerpo en ~0.25 s sin pasos
>   («patinaba»). Ahora `dx` tiene su propio resorte (frecuencia 6, sin rebote: ~0.8 s) y, si el cuerpo se desplaza
>   y la escena no trae caminata propia, el motor pone **pasos** (piernas alternadas, brazos y rebote) según la velocidad.
> - Si otro código mueve el contenedor completo (el escondite usa `mount.style.translate`), avisa la velocidad con
>   `actor.moveHint(px/s)` para que también camine. El escondite se alargó (asomarse 1.4 s, salir 1.6 s, volver 2.3 s)
>   con una curva de caminar (`ePaso`: acelera, paso constante, frena).
> - En reposo la cabeza quedaba fija varios segundos: ahora tiene un vaivén lento continuo (y uno más leve durante
>   los gestos). **No en el hielo**: ahí cada gesto debe terminar en la pose exacta de reposo para pausar (prueba).
> - Resultado (misma secuencia, azar fijo): cuerpo a >150 px/s 10 → 0; velocidad máx. 391 → 51 px/s; cuadros
>   patinando 34 → 2; cabeza totalmente quieta 40 % → ~30 %. Escondite: 369 → 95 px/s.
> - Para grabar con el reloj simulado de Playwright: cada captura adelanta la animación (~1.6×); medir velocidades con
>   `actor.motionTime`, no con el número de cuadro.


- **Tema para todos** (Perfil del admin → Administración → "Tema para todos"): Por fecha → Encendido →
  Apagado. Se guarda en `config/tema` (`{modo:'on'|'off', tema, por, en}`; sin nodo = por fecha) y cada
  teléfono lo escucha en vivo, también en el login, y lo copia en `localStorage.innova_tema_global` para
  aplicarlo al abrir sin parpadeo. Prioridad: el modo de ESE dispositivo (Ver ahora / Apagado, `innova_tema`)
  > para todos > por fecha. Al apagarse se quitan del login la escena, la sangre y los ojos (`aplicarTema`).
  Lo "para todos" **vence solo** al terminar la temporada de ese tema (la primera que termina después de
  `en`; `globalVigente` en el `<head>`): un "Encendido" de Halloween no sigue en noviembre. Sin `en`
  (dato viejo) solo vale dentro de su temporada.
- **Temporadas que cruzan el año y etapas** (`enRango`, `etapaDe`, `clasesDe`, `claveDe` en el `<head>`): un tema
  puede ir de `'12-01'` a `'01-04'` y tener `etapas` con sus propias fechas, clases y color de barra. En `<html>` va
  la clase del tema más la de la etapa (`tema-navidad nav-pre`). `aplicarTema` compara por clave (tema + etapa),
  así el cambio de etapa (21→22 dic) se aplica solo. Fuera de temporada ("Ver ahora"), la etapa es la guardada en
  `localStorage.innova_tema_etapa` o la primera.
- **Tema Navidad** (1 dic – 4 ene, `js/navidad.js` + `css/temas/navidad.css`). Login por etapa:
  - `pre` (13–30 nov) invierno mágico: aurora (canvas), copos de cristal, montañas y lago al ancho real de la
    pantalla, pinos con moños y esferas rojas, trineo; cordón de foquitos congelados que prenden más cada día (el
    17 todos); casita a lo lejos que se acerca y enciende ventanas; camino "Rumbo a Navidad" (24 huellitas y el
    trineo en el día de hoy) bajo el nombre de la app; tarjeta envuelta con cinta, moño y "Se abre el 24".
  - `casa` (1–26 dic) «Llegamos a la casita» (`js/navidad-casa.js`, `window.__nvCasa(capa)` lo llama `armarCasa`): es
    el final de la historia de Pre-Navidad. Mismo mundo (aurora, montañas nevadas, lago congelado, pinos escarchados
    con moño rojo); la casita roja que se acercaba, ya de cerca, con humo; el trineo del «Rumbo a Navidad» estacionado
    con regalos; el cordón de foquitos arriba ya todo encendido; y el árbol de Navidad grande (estilo clásico: 8 pisos
    de agujas, luz cálida desde dentro, cuentas doradas, esferas, bastones, moñitos, estrellitas, estrella facetada
    con rayos y falda de terciopelo) junto a la mascota; en teléfono se asoma la mitad por la orilla derecha.
    El cordón es SVG del DOM (`.nv-guirnalda .nv-luz`): lo usa la travesura de la mascota (`js/navidad-historia.js`).
    La mascota no se toca: se lee su posición (piso a la altura de sus pies, su luz, la falda del árbol) y la escena se
    rehace si cambia de lugar o de tamaño.
    Easter eggs al tocar fuera de la tarjeta, campos y mascota: estrella del árbol (destello y lluvia de oro; al tercer
    toque «¡Feliz Navidad!»), chimenea (humo en forma de corazón), puerta (se abre con luz), trineo (confeti) y cualquier
    foquito del cordón (ola de luz por todo el cordón). Ambiente: estrellas fugaces en la aurora y Santa a lo lejos
    cada 40–70 s.
    Rendimiento: la escena pesada se pinta una vez (≈25 ms; ≈100 ms con el procesador 4× más lento); la capa viva usa
    brillos precalculados por color (solo se escalan), resolución tope 1.5×, y se detiene del todo fuera del login o con
    la app en segundo plano (se reanuda sola). Medido: ~57 cuadros/s en teléfono con CPU ÷4. Con movimiento reducido
    queda quieta (los toques siguen funcionando). El 24 se sigue abriendo el regalo de la tarjeta.
    Elegida entre 3 que siguen la historia (afuera de la casita, dentro de la casita, árbol al centro); antes se
    descartaron una versión de dibujos planos, una sala con árbol, el pueblito de jengibre y símbolos sueltos.
  - Login `pre` en tablet y PC: el cordón de foquitos se dibuja al ancho y alto reales (`focos()`, se rehace al
    cambiar el tamaño; antes se estiraba y los focos quedaban aplastados) y lleva más tramos en pantallas anchas. Las
    montañas se repiten alternando el sentido en vez de estirarse; hay bosquecitos de 2–3 pinos hacia el centro (sin
    llegar debajo de la tarjeta ni tapar la casita); la casita crece con el ancho y el trineo va sobre el lago a un
    lado. En pantallas de PC bajas (≤860 px de alto) el panel sube y el logo se achica para que quepa sin moverse.
    El acomodo del personaje del login y del letrero "¿Olvidaste tu PIN?" en teléfono/tablet es de
    `css/navidad-mascota.css` (no se tocó).
  - Detalles del login en `pre`: "Recordar mi usuario" en rojo con copito; campos con borde escarcha y brillo helado;
    avisos (`#loginAlert .mk-av`) escarchados con foquito apagado (error) o copo (info); con un error la tarjeta tiembla
    (`form.animate`, para no reiniciar `.lg-anim`) y un foquito encendido falla; botón con destello y chispitas al
    tocarlo; escarcha en dos esquinas; los foquitos se pueden tocar; al entrar, foquitos y copos de bienvenida sobre la
    app (`.nv-bienvenida`: guirnalda que baja y se enciende, copos y "¡Qué gusto verte, Alex!", ~1.6 s). La cinta va
    por el borde derecho (sin pasar por los campos); la escarcha son helechos de hielo (`escarcha()`). Nada de esto toca
    la lógica del login.
  - Dentro de la app en `pre`: colores generados por `herramientas/tema-colores.py` (bloque AUTO-COLORES-NAVIDAD de
    `css/temas/navidad.css`, `:where(.nav-pre)`): encabezados de azul noche a azul hielo, acentos en rojo navideño,
    datos del calendario en azul noche; estados sin cambiar. A mano: cordón de foquitos arriba de los encabezados,
    barra de la marca roja y nieve suave en las pantallas (`.nv-amb`, la crea `js/navidad.js`; no sale en el login).
  - **Cordón personal de foquitos** (Pre-Navidad, `js/navidad-app.js`, lo pinta `navidadApp()` en index.html): en el
    encabezado de "Registro de actividades" del técnico, un foquito por día hábil de la Pre-Navidad (13–30 nov) (sin domingos ni
    asuetos; sábados solo si le tocan). Encendido si ese día marcó la entrada a tiempo o la justificó; congelado si no;
    tenue si todavía no llega. Una sola lectura de `marcajes/<uid>`. Fuera de diciembre muestra un ejemplo.
  - **Calendario de Adviento** (1–24 dic, técnico y dashboard del admin): 24 puertitas; se abre la de hoy y las pasadas.
    Cada una trae una sorpresa propia (`ADVIENTO` en `js/navidad-app.js`), una línea personal (foquitos) y el mensaje
    que el admin escriba en Mi Perfil → "Mensajes del Adviento" (`config/navidad/adviento/<día>` = {texto, por, en};
    lo permite la regla `config/$otro`). Las puertas abiertas se recuerdan en el teléfono (`innova_adviento_<uid>_<año>`).
  - **Marcaje «Bola de nieve»** (Pre-Navidad; reemplazó a "Escarcha viva", que se sentía "meh"; elegida entre 3
    escenas con el mismo muñeco: se derrite / bola de nieve / en trineo). Escena en `js/navidad-muneco.js`
    (`bolaDeNieveNV`), la llama `escenaMarcajeNV` de `js/navidad-marcaje.js` (en `renderMarcajeCard` y en "Probar
    animaciones"). Un muñeco de nieve original, estilo ilustración (no caricatura, no copia de la escena de Santa:
    la usuaria pidió algo original): bolas con textura de nieve, ojos/boca/botones de carbón, cejas de ramita (para
    los gestos), zanahoria, brazos de rama, bufanda escocesa y sombrero de copa con acebo. Sale de un montículo de
    nieve encima de la tarjeta (un `<svg class="nvm-esc">` que sobresale 250 px hacia arriba; durante la escena la
    tarjeta queda con `overflow:visible` y se restaura al final). A tiempo: te ve, arma una bola, cierra un ojo para
    apuntar y la lanza al punto (estallido de nieve y destellos, aparece la esfera roja) y brinca el sombrero.
    Tarde (que se note que está mal): saca un reloj de bolsillo que suena, frunce las cejas, dice que no, le sale
    vapor del sombrero y lanza fuerte una bola de aguanieve sucia que se embarra en el punto y escurre hasta dejar
    ver la ✕. Dura 4.8 s (tarde 6.2 s). Cuando la bola llega se pinta el tramo nuevo (`.nvp-tr.nuevo` → `.va`); al
    final queda la guirnalda fija. Rendimiento: las bolas de nieve (lo único con filtro `feTurbulence`) se pasan una
    sola vez a imágenes (blob SVG → `<image>`) para no recalcular el filtro en cada cuadro. Con movimiento reducido
    sale directo el estado final. Punto: esfera roja con ✓ o gris con ✕ (`adornoNV`). Línea por tramos (`tramosNV`).
  - **Guirnalda del marcaje** (`canvas.nvp-guir`, `pintarGuirnaldaNV`): prendida si la entrada fue a tiempo y la
    salida no fue antes, congelada si no. Cuelga de dos clavitos dorados con acebo metidos 16 px de las orillas y los
    foquitos van entre ellos (antes el cable y los foquitos de las orillas quedaban mordidos por las esquinas
    redondeadas). El lienzo mide 56 px aunque la guirnalda ocupa ~38 px, para que el brillo de los foquitos se
    apague solo (antes terminaba en una línea recta: "se ven como cortadas").
  - **Etiqueta de estado "de regalo"** (Pre-Navidad, `etiquetaRegaloNV` en `js/navidad-marcaje.js`, `.nvp-et`): en la
    tarjeta del marcaje del técnico, en vez de la píldora: etiquetita de regalo con agujero, colgando de un cordón de
    bastón de dulce (`.nvp-cordel`) y ladeada. A tiempo papel crema y letras rojas (foquito en la entrada; en la salida
    dice "Jornada completa" con estrella); tarde/salida antes escarchada en azul con copo; justificado en gris. Los
    minutos se dicen igual ("12 min tarde"). Elegida entre 3 diseños (regalo, listón, placa). Reportes, Excel y
    pantallas del admin siguen con el texto normal.
  - **"¡Listo, guardado!" — la ventana empañada** (Pre-Navidad, `escenaVentanaNV` en `js/navidad-guardado.js`, clase
    `.fx-ok.nv` + `.fxn`): ventana de madera con foquitos y un pueblito nevado afuera; el vidrio se empaña como con un
    aliento y la mano de la mascota escribe "¡Listo!" trazo por
    trazo (`LETRAS`, en orden de la mano, se levanta entre letras) y una palomita; se limpia el vaho con perlitas en la
    orilla y algunas gotas resbalan a tirones. Al terminar de escribir sale "¡Listo, guardado! · Lo escribiste en tu
    historial" con los datos (`.nv-txt`) y se cierra 3 s después (o al tocar). Elegida tras varias rondas: la usuaria
    pidió ideas planas pero creativas y bien animadas (no 3D). Con movimiento reducido sale la ventana ya escrita.
    **Mano de la mascota (13 nov 2026, opción «Se asoma»)**: el dedo peludo con uña se cambió por la mano del personaje
    (`manoMascota`): los mismos colores y trazo que su SVG en index.html (degradado `furLight` #d4eb84→#608f3d,
    contorno #466c35, rayitas #5a7941, brazo #486c3b), índice estirado en la orilla del puño y pulgar cruzado (no
    debe parecer otro gesto), brazo que entra desde la esquina y sombra suave en el vidrio. Al terminar, la cabeza del
    personaje se asoma por la orilla derecha (`asomar`, lienzo encima del marco): se clona `#nv-green-character`, se le
    pone la sonrisa y el rubor, se quitan accesorios y se le mira hacia el texto; sube, se mece y se esconde (~2.6 s)
    sin tapar el texto ni los datos. Con movimiento reducido no aparece. Elegida entre 3 (A solo la mano, B se asoma,
    C deja su huellita en el vaho).
  - **Interior «Cristal escarchado»** (Pre-Navidad, `js/navidad-dentro.js` + bloque «Cristal escarchado» al final de
    `css/temas/navidad.css`): carámbanos bajo la barra de arriba (`.nvd-car`, de los largos cae una gota de vez en
    cuando), aurora boreal que se mece en los encabezados (`.nvd-au` dentro de `.page-header`, `.dash-hero`, `.rg-hero`,
    `.pg-hero`, `.ps-hero`) y escarcha en helechos que crece desde dos esquinas de las tarjetas (`.fx-card`, `.mk3`,
    `.nvp-adv`, `#dashAsistCard`, `.rban`; blanca en los cuadros de color `.dtile`). Los dibujos de escarcha se generan una
    vez y llegan al CSS como variables en `<html>` (`--nvd-e1…3`, `--nvd-f1…3`, `--nvd-b1/b2`); el CSS decide dónde van.
    Fondo celeste helado, pestaña activa escarchada, botón "Guardar registro" azul hielo. No cambia colores de estado.
    El script vigila la clase `nav-pre` y los encabezados que se vuelven a pintar; al salir del tema quita todo. Cada copia
    de SVG lleva sus propios `id` (un degradado definido en una pantalla oculta no se pinta en otra). Elegida entre 3
    (pueblito nevado, suéter tejido, cristal escarchado) mostradas sobre la app real.
    Actualización: las esquinas de escarcha se cambiaron por adornos de **pino y acebo** (`adornos()` en
    `js/navidad-dentro.js`): 6 variaciones para tarjetas (ramita con esferita dorada; acebo con bastón; solo acebo;
    ramita con piña y moño; ramita que sube desde abajo; ramita con esferas roja y plateada) y 4 en blanco para los
    cuadros de color. `repartir()` le pone a cada tarjeta `data-nvd` (0–5, en orden 0,3,1,5,2,4 para que no se
    repitan seguidas; las que tienen algo arriba a la derecha, `.fx-hd` como «8 h extra», van con uno de abajo) y a
    cada cuadro `data-nvdt` (0–3); el CSS pone la imagen y la esquina. La sección «HOY» del panel (`#dashAsistCard`)
    ya no lleva fondo de tarjeta ni adorno (se veía como recuadro forzado). El cordón de foquitos de los encabezados
    pasó a 34 px de alto (con 24 se cortaban los focos) y se repite encima de la aurora (`.nvd-au::after`, variable
    `--nvp-cordon`).
  - **«Responde al toque»** (Pre-Navidad, mismo `js/navidad-dentro.js`, lienzo `.nvd-toque`): al tocar una tarjeta
    (`.fx-card`, `.mk3`, `.nvp-adv`, `#dashAsistCard`, `.rban`, `.dtile`) florece escarcha donde tocas y se derrite en
    ~2 s (blanca en los cuadros de color); los botones `.mk3-btn`, `.fx-save` y `.btn-p` se hunden y sueltan migajas de
    nieve; al cambiar de pestaña sale un soplo de copos; al deslizar, los foquitos del cordón del encabezado del
    técnico se mecen con un resorte (se envuelven en `g.nvd-mece`). Solo con toques reales (`isTrusted`, no teclado);
    no se activa al tocar campos de texto ni enlaces. El lienzo solo dibuja mientras hay algo animándose. Con
    movimiento reducido no hace nada. Elegida entre 3 (responde al toque, el invierno pasa, lo que haces enciende).
  - **Fondo «Valle nevado»** (Pre-Navidad, `js/navidad-dentro.js`, lienzo fijo `.nvd-valle` con `z-index:-1` y clase
    `html.nvd-con-valle`, que deja `.content` sin fondo propio): cielo celeste con luz cálida, montañas con nieve,
    lomas con pinos y pueblito con humo, banco de nieve con pinos cerca y nieve cayendo. Al deslizar, cada capa se
    mueve a distinta velocidad (con tope). Las 3 capas se dibujan una vez (y al cambiar el tamaño); en cada cuadro solo
    se acomodan y se pintan nieve y humo. Se detiene con la pantalla oculta o en el login (ahí no se ve). Con movimiento
    reducido queda quieto. Elegido entre 3 (valle nevado, noche de invierno, luces detrás del cristal) tras descartar
    cielos según la hora y estilos de letra/tarjetas.
  - **Descuadre horizontal en el teléfono (Dashboard)**: el encabezado con el compañero (`.nv-con-companero`, de
    `css/navidad-mascota.css`) usa `overflow:visible` para que asome el bloque de hielo, y el círculo decorativo
    `::after` de `.dash-hero`/`.ps-hero` (con `right` negativo) empujaba la página ~50 px a la derecha. En `navidad.css`
    se oculta ese círculo cuando hay compañero y `html.tema-navidad body{overflow-x:clip}` evita cualquier otro
    desplazamiento lateral (clip no rompe la barra sticky). No se tocó el CSS de la mascota.
  - **La mascota pisa el suelo en Navidad en casa** (`medir()`/`dibujar()` en `js/navidad-casa.js`): el SVG de la mascota
    trae aire bajo los pies (~17 px en teléfono, ~25 en PC), así que el suelo y la sombra puestos al borde de su recuadro
    la hacían flotar. La escena lee el borde inferior de `#foot-left`/`#foot-right` (solo lectura, sin tocar la mascota)
    y pone ahí el suelo, la falda del árbol y la sombra.
  - **Casita sobre una loma en el teléfono** (`dibujar()` en `js/navidad-casa.js`): en el teléfono la casita queda a la
    altura del horizonte y el suelo (pies de la mascota) mucho más abajo, así que parecía flotar. Ahora una loma nevada
    baja desde la base de la casita hasta el suelo (curva suave, sombra azulada y brillo en la cresta) y los pinitos se
    paran en su ladera. En PC no cambia (ahí la casita ya está sobre el suelo).
  - **Un solo dibujo de Santa**: `santaSVG()` en `js/navidad-casa-marcaje.js` (marcaje, PIN equivocado y bienvenida)
    usa el mismo Santa redibujado de la lista de «¡Listo, guardado!» (banda de piel que abraza la frente, punta del gorro
    con pompón, mechones sobre las orejas, barba con rizos, bigote de dos lóbulos), con sus piezas de gesto (ojos
    felices, guiño, enojo, cejas, boca en y=23, rubor y marquita). Antes el gorro no asentaba en la cabeza.
  - **Login de Navidad en casa: error y bienvenida con Santa** (`window.__nvSantaLogin` en `js/navidad-casa-marcaje.js`;
    los llama `vigilar()` en `js/navidad.js` cuando `armada==='casa'`). PIN equivocado: la tarjeta tiembla y Santa se
    asoma por detrás de ella con el ceño fruncido, niega con la mano y dice «Mmm… ese PIN no es» (SVG
    `.nvc-login-santa` dentro de la tarjeta; ojo: necesita `html.nav-casa #loginScreen .login-form>…{position:absolute}`
    porque `.nav-casa .login-form>:not(.nv-extra)` pone `position:relative`). Al entrar: Santa sale de la esquina de
    abajo, saluda y dice «¡Hola, <primer nombre>!» (de `planilla_session`), guiña y se va (`.nvc-bienvenida-santa`, fijo,
    sin bloquear toques). Movimiento reducido: sin escenas. El 24 de dic el listón y el moño quedan dentro de la tarjeta
    de galleta.
  - **«¡Listo, guardado!» de Navidad en casa: «Enciende el árbol», con la mascota de protagonista** (13 nov 2026;
    `js/navidad-casa-mascota.js`, `escenaMascotaCasaNV(cont,{alTexto})` → `{detener,duracion}`; la llama
    `mostrarGuardadoOK` con clase `.fx-ok.nvl`, frase «Tu foquito ya brilla en el árbol»). Sala cálida (la misma de
    antes: madera, luces desenfocadas, piso y guirnalda, pintada una vez). La mascota es el personaje animado del login
    (con su gorro de Santa): se copia el SVG de `#loginScreen .nv-mascota` con prefijo `nvmg-` (como el compañero) y la
    mueve su propio `GreenActor` (`embedded`, 30 cps). Entra de puntillas (`sneak`) con un foquito encendido en la mano
    derecha (se dibuja en el lienzo siguiendo `hand-right` solo mientras lo carga), lo coloca en el árbol apagado
    estirando la mano (`offer` + `reachFor` al punto del árbol: su brazo llega ~735 unidades del SVG con el paso que
    da), el árbol se enciende en onda desde ese foco, se prende la estrella con chispas y ella lo mira y se sonroja
    (`tap3`). Sombra en el piso como elipse SVG (no `filter` sobre la mascota que se mueve). ~6.8 s; el texto sale a los
    4.2 s. Movimiento reducido: escena final quieta, sin animar a la mascota. Elegida entre 3 (árbol, regalo en la bota
    con su nombre, huellita en el registro). Reemplazó a «Santa lo anota en su lista» (`js/navidad-casa-guardado.js`,
    borrado; está en el historial de git si se quiere volver).
  - **Marcaje de Navidad en casa «Santa se asoma»** (`js/navidad-casa-marcaje.js`, módulo importado por index.html:
    `adornoSantaNV(tono,hora)` para el punto y `escenaSantaNV(card,pt,{tarde,hora,cual})` al marcar; estilos en
    `navidad.css` «Navidad en casa · marcaje»). Santa ilustrado en SVG (lentes, barba, gorro) se asoma por detrás de la
    tarjeta (un clipPath lo corta en su orilla). A tiempo: lanza un regalo girando al punto, se ríe «¡Jo, jo, jo!»,
    saluda y guiña; el punto queda con el regalito. Tarde (o «Saliste antes»): saca el reloj de bolsillo, las manecillas
    corren hasta la hora marcada, se molesta (cejas fruncidas, ojos entrecerrados, boca hacia abajo, rubor y marquita de
    enojo), golpea el reloj, niega con la cabeza y dice «¡Ejem! Llegaste tarde»; deja el reloj (abierto, con la hora) en
    el punto, sin chispas. La escena es un SVG `.nvc-mk-santa` absoluto dentro de la tarjeta (se desplaza con ella;
    ojo: `.nvc-santa` ya es el lienzo de Santa cruzando en `navidad-casa-dentro.js`). Mientras corre (3.8 s), punto,
    hora y etiqueta esperan con `.nvc-espera`. Ids únicos por copia (`propio()`); se detiene sola si la tarjeta se
    vuelve a pintar. «Probar animaciones» ya sale en la etapa casa (solo marcaje: el botón de guardar se oculta hasta
    que tenga su escena). Movimiento reducido: sin escena. Elegido entre Santa, Rodolfo y la botita (y antes entre
    regalo/galleta/bola de nieve, descartadas por «chafas»); la llegada tarde se pidió con Santa molesto.
  - **Login de Navidad en casa «Galleta de jengibre»** (`navidad.css`, bloque del mismo nombre, solo CSS): tarjeta
    crema con glaseado blanco que escurre arriba (sigue las esquinas redondeadas; reemplaza la franja de rayas recta que
    se salía de la tarjeta), campos con borde de galleta tostada y costura de glaseado, botón de galleta con glaseado
    arriba y abajo y cuatro dulces (capas `radial-gradient` del fondo, sin elementos extra) e interruptor de bastón de
    caramelo. El borde de galleta suma 10px por campo, así que el campo por dentro mide 10px menos (40/34/32px según
    la altura) y la tarjeta ocupa lo mismo que antes: cabe completa de 560 a 768px de alto. Elegida entre regalos por
    abrir, galleta y suéter; la tarjeta entre glaseado que escurre, tarjeta-galleta y limpia con muñequito.
  - **Navidad en casa dentro de la app «Noche en la casita»** (`js/navidad-casa-dentro.js`, estilos en `navidad.css`
    «Navidad en casa dentro de la app»): detrás de las pantallas de adentro, la misma noche del login (aurora, luna,
    montañas, la casita con luces, el árbol clásico y el plato de galletas con leche para Santa en la nieve), dibujada
    con el motor de `navidad-casa.js` (expuesto como `window.__nvMotor`). En PC, si sobra margen, la casita y el árbol
    van en los márgenes. Cordón de foquitos encendido arriba del contenido (clases propias `.nvc-guirnalda/.nvc-luz`
    para no chocar con la historia de la mascota). Encabezados rojo terciopelo con gorrito de Santa y la botita con
    el primer nombre de quien entró (de `planilla_session`). Cada 40–70 s Santa y sus renos cruzan con estela dorada en
    su propio lienzo `.nvc-santa` (z-index 90: encima del contenido, debajo de la barra; sin bloquear toques). Para
    probar: `__nvcSanta()` en la consola. Rendimiento: paisaje pintado una vez (y al cambiar tamaño o pantalla); la
    capa viva (luces, nieve, Santa) a ~30 cps solo con una pantalla de adentro a la vista; movimiento reducido: quieto
    y sin Santa. Elegida entre 3 (noche en la casita, junto al árbol y la chimenea, papel de regalo de galletitas)
    después de pedir los elementos clásicos (gorrito, botita, galletas, Santa).
  - **Año Nuevo dentro de la app «Terraza arriba»** (`js/navidad-ano-dentro.js`, estilos en `navidad.css` «Año Nuevo
    dentro de la app»; 27 dic–4 ene). Sigue el login «Pólvora en la terraza»: barra de arriba y pestañas de noche,
    «INNOVA» en dorado, tarjetas crema como la del login, botones principales (`.mk3-btn`, `.fx-save`, `.btn-p`) con el
    naranja de «Ingresar» y lo elegido (día, tipo, Registros/Asistencia) en naranja. Cada encabezado con título
    (`.page-header`, `.dash-hero`) es una ventanita a la terraza de noche: cielo con estrellas, volcán y ciudad
    encendida (SVG por tamaño), pólvora en un lienzo propio, guirnalda de bombillos, baranda y la mesa con las 12 uvas,
    el frasco de estrellitas y la cajita de cohetillos; la mascota queda parada en la terraza (relleno de abajo 84px).
    Los encabezados de herramientas del admin (`.rg-hero`, `.pg-hero`, `.ps-hero`) solo llevan el cielo con pólvora,
    sin terraza, para no crecer. Las capas van con z-index:-1 dentro del encabezado (`isolation:isolate`), así el texto
    y la mascota quedan encima sin tocarlos. Bajo el subtítulo (en el Dashboard, bajo la fila del saludo), cuenta
    regresiva con estrellita, con el mismo texto que el login. Al tocar el cielo sale tu cohete; al estallar avisa a la
    mascota (`navidad:entorno` «destello» en la pantalla, máx. cada 6 s) y ella hace «nye». Rendimiento: un solo ciclo a
    ~30 cps para todos los encabezados, solo los visibles (IntersectionObserver), con la app en primer plano y sin
    reposo; lienzo a 1.25× tope; con movimiento reducido no hay cohetes solos (el tuyo sí). Elegida entre 3 acordes al
    login (la misma noche detrás de todo / terraza en el encabezado / cielo arriba y terraza al final), después de
    descartar 3 que no seguían el login (pólvora morada, gala negro y dorado, serpentinas y 12 uvas).
  - **Login Pre-Navidad «Congelado»** (`navidad.css` bloque «Congelado», `js/navidad.js` `hieloCampos`/`revisarHielo`):
    los campos y el botón empiezan cubiertos de hielo (degradado celeste, grietas y carámbanos colgando). Cada campo se
    descongela al llenarlo (fondo crema, borde dorado, ícono rojo); el botón «Ingresar» está atrapado en hielo (capa
    `.nv-hielo-btn` con `z-index:-1` dentro de `isolation:isolate`, debajo del texto) y se libera rojo y brillante con
    usuario + PIN de 4 o más. Se revisa con `input`/`change`, al volver al login (cerrar sesión limpia los campos sin
    evento) y por el autollenado. Solo en Pre-Navidad; `quitar()` limpia las clases. Elegida entre 3 (carta a Santa,
    suéter navideño, congelado) después de descartar 3 más discretas (foquitos del PIN, hielo que se derrite, nieve).
  - **Carga de Navidad en casa sin «primer tema»** (`comun.css`, `navidad.css`, `js/navidad-casa.js`): la pantalla
    de carga (corona) y el fondo del login de la etapa casa seguían en el café del primer diseño, y la escena del lienzo
    se pintaba hasta ~200-700 ms después de mostrarse el login (esperaba al ResizeObserver o al temporizador de 700 ms).
    Se veía el diseño viejo y luego el nuevo encima. Ahora la carga y el fondo usan la misma noche nevada de la escena, y
    al activarse el login el MutationObserver dibuja la escena en ese mismo cuadro (`if(!C) armar()`).
  - **Login en laptops bajas** (Pre-Navidad y Navidad en casa, `navidad.css`): en una laptop 1366×768 el navegador y
    la barra de tareas dejan ~600px útiles y el login pedía ~730px, así que «Ingresar», la mascota y el suelo de la
    escena quedaban abajo del pliegue (se veía «incompleto»). Dos escalones solo para PC (`min-width:901px`):
    `max-height:760px` achica logo, nombre, camino, rellenos, campos (44px) y botón (46px); `max-height:640px` además
    oculta «Registro de planilla» y aprieta un poco más. Medido sin desplazamiento a 1366×600, 1366×650, 1536×700 y
    1280×560. No toca la mascota: baja junto con el panel porque se ancla a su borde inferior.
  - **"Probar animaciones"** se muestra solo con Halloween, Muertos y Pre-Navidad (regla en `comun.css`; antes vivía en
    `halloween.css` y fuera de Halloween el botón salía sin hacer nada).
  - `casa` (1–26 dic): sala con tapiz, árbol con luces, ventana nevada, guirnalda, chimenea con fuego y medias
    (la primera con el nombre del usuario recordado). El 24 la tarjeta se "abre" (moño y cinta caen, confeti) una
    vez por teléfono (`innova_nav_regalo`).
  - `ano` (27 dic–4 ene): «Pólvora en la terraza» (`js/navidad-ano.js`, `window.__nvAno(capa)`; elegida entre 3:
    gala negro y dorado / terraza / brindis con champán; reemplazó a «ciudad + banderines + borde arcoíris», que a la
    usuaria no le gustaba). Volcán de San Salvador (cima achatada y El Picacho) con la ciudad encendida al pie, pólvora
    continua de colores y un cohete donde se toque el cielo (al estallar avisa a la mascota con `navidad:entorno`
    «destello», máx. cada 6 s). Primer plano: terraza con piso de barro, baranda, guirnaldas de bombillos y mesa con las
    12 uvas, frasco de estrellitas chisporroteando y cajita de cohetillos. El piso queda a la altura de los pies de la
    mascota (la baranda detrás de ella); la escena se rearma si cambian el tamaño, la tarjeta o la mascota. Tarjeta
    crema con cordón de foquitos (`.nva-foquitos`), «Recordar» como estrellita, mecha prendida que recorre «Ingresar».
    CSS en `css/temas/navidad.css` («Año Nuevo: Pólvora en la terraza»). Canvas a 1.5× tope, solo con el login a la
    vista; con movimiento reducido no hay cohetes automáticos (los tuyos sí).
  - Saludo del login con el nombre (de `innova_usuario_recordado`, "alex.gonzalez" → "Alex"); el 24, 25 y 1 de
    enero cambia ("Feliz Nochebuena"…). Cuenta regresiva bajo el nombre de la app en `casa` y `ano`.
  - El canvas solo dibuja con el login a la vista y la app en primer plano; con movimiento reducido no anima.
    Todo vive en `.nv-capa` / `.nv-extra` y se quita al cambiar de etapa o de tema.
- **Pantalla de carga con el tema** (`#bootScreen`, solo CSS en `css/temas/comun.css`): con tema,
  en vez de la ruedita va el logo con un detalle animado: cempasúchil que gira y pétalos (Muertos), copo de nieve
  (Pre-Navidad), corona navideña (Sala), cohete que estalla (Año Nuevo), luna con murciélagos (Halloween). Sin tema,
  presentación de la marca (`.boot-marca`): con los colores del login, el logo se dibuja solo (la I crece, la N se
  traza, el punto verde aparece con una onda), luego "INNOVA" y "Registro de Planilla", y luces suaves que flotan detrás. La pantalla del sistema al tocar el ícono (Android, `manifest.json`) no se puede cambiar por tema.
- **Imagen de la programación con el tema** (`progGenerarImagen` → `armarImagenProg`; mientras se arma, el botón dice
  «Preparando…» y no se puede tocar dos veces): además de Halloween, tiene versión de Día de los
  Muertos y de cada etapa de Navidad (paletas en `PALETAS`; encabezado en `encabezadoTemaProg`, con una franja de
  abajo solo para los adornos para no tapar fecha ni cifras; detalle del pie en `pieTemaProg`). Mismos datos y orden.
  La de Muertos es la más trabajada (`ofrendaProg`): papel picado en dos hileras con recortes de calaverita, flor y
  rombo (`papelPicadoProg`, cada banderita en su propia capa para que los recortes dejen ver el fondo), con su
  propio espacio arriba (`TOPB`, el texto baja), y abajo una ofrenda con arco de cempasúchil (`cempasuchilProg`),
  velas, pan de muerto, floreros, calaverita de azúcar al centro (`calaveritaProg`), mantel con picos y pétalos.
  **Pre-Navidad y Navidad en casa** llevan una ilustración vectorial de encabezado completo (`js/navidad-prog-ilu.js`,
  importado solo al generar la imagen en esas etapas; `encabezadoIluProg` la dibuja, oscurece la izquierda para el
  texto y pone el listón dorado; `BANDA` 236, `TOPB` 0 y las cifras siempre debajo de la fecha):
  Pre-Navidad = paisaje de Nochebuena (casita roja con foquitos, árbol grande, muñeco de nieve, trineo, bastones,
  cerca con luces, faroles, pueblito con iglesia, luna; Santa la cruza con `__nvMotor.trineo`); Navidad en casa = la
  sala por dentro (ventana nevada, árbol con regalos y tren, chimenea con las botitas, leche y galletas, sillón, flor
  de pascua, gatito). Son SVG que se arman al ancho justo: con programación larga la escena se extiende hacia la
  izquierda en vez de estirarse. Si el módulo no carga queda el dibujo anterior (`puebloNocheProg` / la repisa);
  si la ilustración no se puede dibujar, un fondo liso. Cuidado: el SVG va como imagen, así que tiene que ser XML
  válido (un atributo repetido hace que no cargue). Elegidas tras varias rondas (3D descartado: «siempre 2D»).
  La sala lleva además guirnalda con foquitos en el techo, corona sobre la chimenea, cascanueces, banquito con chocolate
  y libros, osito, galleta de jengibre, esfera de nieve y un **gatito naranja con gorrito de Santa** jugando con una esfera.
  Con el texto largo en la imagen de 1080 la sala sale «compacta» (sin la ventana; con un cuadro nevado en la pared).
  Navidad en casa también cambia el cuerpo («acebo y costura»): costura punteada y ramita de acebo en cada tarjeta y en
  las barras de área, y el número de cada grupo es una esfera con tapita dorada (`decoTarjetaCasaProg`,
  `decoRielCasaProg`, `numeroCasaProg`). Mismo acomodo y datos.
- **Imagen de la programación compacta:** con pocos grupos va a 1080 de ancho (campañas de un grupo en 2
  columnas, las demás a todo lo ancho). Si así saldría más de ~1.5 veces más alta que ancha, pasa a 1620 de ancho
  y TODAS las tarjetas van en 3 columnas (`armarTodo(3)`), en orden de lectura columna por columna y repartidas
  para que queden parejas (`repartir`). Los adornos de Muertos se reparten según el ancho.
- **Diseño principal sin señal** (script en el `<head>` junto a `css/styles.css`, `id="cssBase"`): si el archivo no
  llega (se cortó la conexión), antes la app salía sin tamaños ni colores, con todas las pantallas encimadas y la de
  mantenimiento arriba con sus engranes gigantes (le pasó a un técnico el 4 nov con el tema de Muertos). Ahora: un
  `<style>` mínimo garantiza que solo se vea la pantalla activa; el script revisa que exista `--sans` (solo la define
  styles.css), si no, vuelve a pedir el archivo hasta 2 veces y, si no llega, muestra un aviso "No se pudo cargar la
  app" con "Reintentar". Si se cambia `?v=` de styles.css, cambiarlo también en ese script.
- **El tema por fecha se recalcula** (`__temas.recalcular()`) en cada `aplicarTema`: al volver a la app
  (`visibilitychange`), cada 30 min y al cerrar la sesión a todos. Antes se calculaba solo al abrir, y un
  teléfono con la app abierta desde octubre seguía con Halloween en noviembre.

- **Año Nuevo en todas las pantallas** (pedido: «que todo quede acorde al nuevo tema»). Además de los encabezados
  «Terraza arriba», toda la app sigue al login «Pólvora en la terraza»:
  - `herramientas/tema-colores.py` tiene una paleta `nav-ano` que escribe el bloque **AUTO-COLORES-ANO** en
    `css/temas/navidad.css`: los degradados azules (mosaicos de números, «Sin marcar», encabezado de campañas, número de
    Registros, avatares…) pasan a la noche del login (#07061c→#3a1f6b) y los acentos (pestañas, chips, enlaces, días
    elegidos, placas de vehículos, «Personal libre») al naranja de «Ingresar». Los colores de estado no cambian.
    Correrlo con `SOLO=ano python3 herramientas/tema-colores.py`: correrlo completo reescribe el bloque de la
    Pre-Navidad y borra las reglas hechas a mano que tiene adentro (marcaje «Bola de nieve», ventana empañada).
  - Variables `--top/--blue…` de la app en tonos de Año Nuevo bajo `.nav-ano`.
  - Calendario «Cielo de pólvora» (elegido entre 3 opciones con video): el cielo del login con la ciudad abajo; cada día
    registrado es un cohete reventado del color de su tipo (los foquitos eran de Navidad). El cable del historial, dorado.
  - «Revisión de ayer» con cinta de cohetillo (rojo-naranja y dorado; verde y dorado si no hubo incidencias).
  - **Motor de pólvora** `js/navidad-ano-polvora.js` (`window.AnoPolvora`), hecho porque la primera pólvora se veía
    «chafa»: cada estrella deja cola de luz, brillo prerenderizado (núcleo blanco y halo de color) en modo «lighter»,
    esfera proyectada desde 3D, destello que ilumina el cielo, humo tenue y chisporroteo al final. Tipos: peonia,
    crisantemo, sauce (dorado), anillo, doble y fallido. Física por tiempo; tope de 1100 partículas. Lo usan los
    encabezados «Terraza arriba», Mi Marcaje y el guardado.
  - **Animaciones «La hora en pólvora»** (`js/navidad-ano-hora.js`, `window.AnoHora`; elegida entre 3 opciones
    trabajadas con video: «La hora en pólvora», «Medianoche en la plaza» y «Estrellita que escribe»). La llama
    `js/navidad-ano-dentro.js` (`window.__anoMarcaje.llegada` y el observador de `.fx-ok.on`); en index.html `anoTema()`.
    - **Mi Marcaje**: la marca es un estallido (verde con palomita / rojo con «!»). Al marcar, la tarjeta se vuelve noche
      con una terraza al frente (focos que se prenden, baranda, mesa con uvas y un mortero): se quema una mecha desde la
      marca hasta el mortero, este dispara, el cohete revienta y sus chispas forman la hora marcada en el cielo (dorado,
      crema y menta; se muestrean puntos del texto pintado en un lienzo), con cohetes a los lados; luego la hora se derrite
      en escarcha. Tarde: la mecha se traba dos veces, cohete «fallido» con humo y la hora en rojo-naranja, cayéndose.
      Dura 3.7 s (tarde 3.5 s). También en «Probar animaciones» del perfil.
    - **«¡Listo, guardado!»**: la noche con la terraza y tres morteros; disparan uno tras otro y sus chispas arman el
      círculo y la palomita (se esconde el dibujado de siempre y el texto entra a los 1.5 s); desde 1.9 s, remate de 7
      cohetes. Dura 4.3 s en Año Nuevo (antes 3.2).
    - Con movimiento reducido: sin la noche en la tarjeta (la marca aparece de una vez) y el guardado con estallidos
      quietos (`polvoraGuardado`).
    - Clases `nvh-*` en `navidad.css`. El motor recortó la cola de los cohetes que suben (se veía larga).
  - Mi Marcaje: el círculo de «falta marcar» en durazno (se perdía sobre la tarjeta crema).
  - **El contenido vestido de fiesta** (bloque «Año Nuevo · el contenido vestido de fiesta» al final de `navidad.css`,
    solo CSS; antes, fuera de los encabezados, las pantallas se veían como la app normal): confeti tenue de fondo; la
    guirnalda de bombillos de la terraza en las pestañas (empleado y admin en celular); íconos en las etiquetas (Día:
    calendario con estrella, Horario: reloj, Actividades: copa, Mi marcaje: estrellita); la línea de Mi Marcaje es una
    mecha (lo que pasó del día encendido y la chispa en el ahora; sin chispa en 0 % y 100 %); «Guardar registro» y
    «Marcar entrada» con la mecha que recorre la orilla como «Ingresar»; estrellita en el día y tipo elegidos; campos con
    borde punteado; la perilla de los interruptores es una estrella (dorada encendida); cuadros del panel con confeti y
    su dibujo (a tiempo: cohete, tarde: reloj, sin marcar: estrellita, por aprobar: brindis); cinta de confeti arriba de
    las tarjetas. Las chispas se detienen en reposo y no se animan con movimiento reducido. Los SVG en `url("data:…")`
    llevan `#` como `%23` (con `#` sin escapar no se pintan).
  - **Revisión final (ventanas y detalles)**: las ventanas del admin (`.mo .modal`, también la ficha de usuario
    `.us-sheet`) y el «Elige un PIN más seguro» (`.pn-card`, crema) llevan la cinta de confeti arriba; los avisos de
    cierre y resumen del mes tienen cielo estrellado en el encabezado y conservan su urgencia (naranja de mecha si faltan
    días, rojo si cierra hoy; antes salían morados); el día que se toca en el calendario se resalta en durazno con borde
    dorado (`nvaFlash`; era azul); el aviso flotante (`#toastEmp`, con estilo en línea azul) va morado con borde dorado;
    los grises pizarra de controles y bordes (segmentos, flechas de mes, bordes de tarjetas, insignias) pasan a crema/
    arena con `:where(.nav-ano)` (no le ganan a los estados elegido/foco/error). Los cohetes solos de los encabezados
    estallan a la derecha del texto (`finTexto`/`xLibre` en `navidad-ano-dentro.js`; antes podían tapar el subtítulo).
    La imagen de «Compartir imagen» de Programación es «El cielo escribe el año» (`js/navidad-prog-ano.js`, elegida entre
    3: gala negro y dorado / la mascota volando con los globos del 2027 / esta; reemplazó a la terraza): toda la hoja es la
    noche, la pólvora escribe el año nuevo sobre el volcán y se refleja en el lago, y las tarjetas van encima con borde de
    luz (campo rosado, plantel celeste, ausentes morado). El año sale de la fecha de la programación (en diciembre, el que
    viene; en enero, el que empezó) y están dibujados los diez números. El módulo solo dibuja (`fondo`, `tarjeta`,
    `numero`, `riel`, `pie`, `paleta`, `BANDA`); acomodo y datos siguen en `armarImagenProg`. Nada pasa por encima de los
    textos. Pesa más que las otras, así que va aligerado: chispas y olitas por tandas del mismo color, el resplandor del
    agua se pinta en chiquito y se estira, y el de las tarjetas son bordes tenues en vez de `shadowBlur`. Si el módulo no
    carga sale la terraza de antes (`terraza()` en `navidad-prog-ilu.js`, `decoTarjetaAnoProg`, `decoRielAnoProg`): dejarla
    al menos hasta febrero de 2027, por los teléfonos que sigan con la página vieja.
  - **En PC**: la barra lateral del admin es el cielo de la terraza (estrellas y, arriba del usuario, la ciudad con
    ventanas encendidas). Ojo con los grises a crema: solo `.rg-mnav.claro button` (fondo claro); las flechas de mes/día
    de los encabezados oscuros (`.rg-mnav` sin `.claro`: Asistencia, Registros, Programación) son translúcidas con la
    flecha blanca y no deben llevar fondo crema (quedaban como cuadros sin flecha).

`css/temas/<tema>.css` (uno por tema; solo se descarga el del tema activo) + `css/temas/comun.css` (lo que va siempre: pantalla de carga, "Probar animaciones" y reglas compartidas) + un script corto en el `<head>` de `index.html` (lista `TEMAS`, cada tema con `css:`; `TEMAS_V` es el número de versión de esos archivos). Cada tema
tiene fechas `desde`/`hasta` en formato mes-día y se aplica solo cada año poniendo clases en
`<html>` (Halloween: 26 – 31 oct, clases `tema-halloween fuerte`; versión "terror": negro y rojo sangre, luna roja, cementerio, cuervos, sangre en los encabezados.
Día de los Muertos: 1 – 5 nov, clase `tema-muertos`; sencillo: fondo claro de siempre, rosa mexicano en los acentos,
degradados de ciruela a cempasúchil y papel picado en el borde de los encabezados de color. El login tiene su escena
(`__escenaMuertos`, capa `.mu-capa`): dos guirnaldas de papel picado con vaivén, ofrenda abajo con velas que titilan,
flores, pan de muerto y calaverita (en PC va en la esquina), pétalos de cempasúchil cayendo, coronita de flores en el
logo y la leyenda "Día de los Muertos"; sin animación con `prefers-reduced-motion`. Dentro de la app caen
siempre 6 pétalos lentos y transparentes (`.mu-amb`, z-index 90: debajo de la barra, hojas y ventanas; sin toques;
no salen en el login). Marcaje "los pétalos arman tu flor" (`florMarcajeMU`, `petalosLineaMU`, `armarFlorMU`; elegida entre
varias muestras, ni muy sencilla ni muy producida): al marcar llegan pétalos desde las orillas de la tarjeta y la flor
se arma capa por capa; a tiempo, un destello dorado pasa por la hora (`.mu-brillo`). Tarde: llegan pocos y lentos, la
flor queda a medias, se marchita (pierde color y se ladea), se le caen dos pétalos y lleva ✕. La línea se pinta por
tramo (entrada 0–50 %, salida 50–100 %): naranja a tiempo, apagada si fue tarde. La tarjeta recorta los pétalos
(`overflow:hidden`). Con movimiento reducido la flor sale armada directo. "¡Listo, guardado!"
(`ESCENA_GUARDADO_MU`, `confetiGuardadoMU`, clase `.fx-ok.mu`): cae una calaverita, le estampan el sello "✓ GUARDADO"
con un temblor y confeti de papel picado, y guiña; se cierra a los 4.2 s. El xolo (`xoloAdentro`, `.mu-xolo`, el equivalente al
fantasma de Halloween) pasea por la parte de abajo de las pantallas de adentro: llega como perrito normal (capa
`.mx-normal`) y al detenerse se transforma en alebrije (`transformar`: destello y chispas `.mx-chispas`, capa
`.mx-alebrije` de diseño propio con cuerpo de colores, puntos, rayas y lunitas, orejas de distinto color, lengua de
fuera y alas de plumas que brotan y aletean); luego vuela 15–25 s por toda la pantalla (`volar`/`sigVuelo`: 5–8
puntos al azar en el aire, a veces fuera de la pantalla, así que sale y vuelve a entrar), se va y regresa en
25–60 s, otra vez normal. Si lo tocan
brinca y, si aún no, se transforma (sin quitar el toque al botón de abajo); se esconde con ventanas abiertas y no sale en el login ni con "reducir movimiento". No cambia marcaje, "¡Listo,
guardado!" ni colores de estado).
Sus colores los genera `herramientas/tema-colores.py` (bloque `AUTO-COLORES-MUERTOS`, solo azules).
Mi Perfil y "Ver ahora" usan el tema de la fecha o, si no hay, el próximo del año (`__temas.ref`).
"Probar animaciones" (Mi Perfil del técnico y de la admin, solo con tema): vista previa con datos de ejemplo, sin
marcar ni guardar (`probarMarcajeTema`): marcaje a tiempo / tarde, "¡Listo, guardado!" (si la pantalla no lo tiene,
como en la oficina, inserta `FX_OK_HTML`) y, en el Día de los Muertos, "Llamar al xolo" (`__llamarXolo`).
Las barras del celular (hora/batería arriba y navegación abajo) las pinta Android con `<meta name="theme-color">`:
cada tema tiene su `barra` y `__temas.colorBarra` la aplica al abrir y al cambiar de tema (sin tema, `#1e3a5f`). En Mi Perfil del admin,
"Tema de temporada" cambia entre Automático / Ver ahora / Apagado, solo en ese dispositivo
(`localStorage.innova_tema`). Para un tema nuevo: agregar la entrada en `TEMAS` y sus estilos.
Los colores de estado (verde a tiempo, rojo tarde, etc.) no se tocan en los temas.

---

- **Halloween, login y fondo**: el login conserva su escena (luna roja con murciélagos, árbol enraizado en el
  cementerio, figura encapuchada, relámpago) y un fantasma de sábana como el de la opción "La mansión" (`fantasma()` en el script del
  head, `.hw-fantasma`) que pasea por el cielo sin pasar por la tarjeta, el logo ni los textos (en celular solo por el cielo, arriba de la tarjeta); se acerca a donde tocas o
  pasas el mouse, cierra los ojos mientras el PIN tiene el foco y, si lo tocas, se deshace y reaparece en otro
  lado. Con cada relámpago (lee la animación de `.hw-flash`) se asusta, tiembla y se esconde detrás del logo (opaco en el tema);
  al rato regresa. Se apaga con `prefers-reduced-motion` y no dibuja si el login no está activo. Ya no hay telaraña ni araña. La sangre de la tarjeta es un SVG con
  filtro de líquido y brillo que arma `__escenaHalloween` (`.hw-sangre`). Dentro de la app el fondo es negro
  ("Penumbra") y las tarjetas siguen claras.
- Fantasma de las pantallas de adentro (`fantasmaAdentro()`, `.hw-fant-in`): más chico, capa que no recibe toques
  (si lo tocas se desvanece pero el toque llega al botón de abajo), pasea por las orillas y a ratos cruza; aparece a los
  8–15 s, después de 3–6 paradas se va y regresa en 30–90 s; se esconde con ventanas abiertas encima y se asusta si
  mueves la pantalla muy rápido. Se quita al apagar el tema.
- **Programación, vehículo del grupo**: "+ Vehículo" abre una hoja (`progAbrirVeh`, `#moVehGrupo`, estilo sx) con
  tarjetas por pick-up y moto: libres primero, luego los restringidos a otra campaña ("Solo …"), los que ya van en
  otro grupo ("En CPT MT · Grupo 1") y al final los no disponibles con su estado; los de baja no se muestran.
- **Halloween, "¡Listo, guardado!"**: con el tema, `mostrarGuardadoOK` pone la escena `ESCENA_GUARDADO_HW` en
  `#fxOk` (clase `hw`): latido rojo, la Muerte con calavera bajo la capucha da un tajo que abre una herida en forma
  de cheque, salpica y gotea, y la pantalla sangra desde arriba (`sangreTopHW`, armada al ancho de la pantalla). La sangre pasa por un filtro
  de líquido con brillo (`FILTRO_SANGRE_HW`): tallos que se alargan y cabezas que bajan (`chorroHW`) se unen como gotas. Dura ~4.4 s. `#fxOk` se mueve a
  `body` al mostrarse para quedar encima de la barra y la niebla del tema. Estilos `.fxh-*` en `css/temas/halloween.css`.
- **Halloween, coherencia (revisión)**: dentro de la app no hay telarañas ni arañazos en los encabezados (esa
  capa se salía del encabezado y dibujaba arañazos al fondo de la página); la niebla y el oscurecido de orillas
  solo van en el login (encima de la app ensuciaban las tarjetas). Sin morados fuera de estados (perfil, "Ver
  ahora"). El viático apagado usa el tono del tema; encendido sigue verde como el resto de los viáticos.
  Los colores de estado (verde a tiempo, rojo tarde, naranja horas extra) se mantienen; los avisos del
  Dashboard (`.rban`, `.dt-extra`) van en ámbar oscuro.
- **Halloween, colores de estado**: `herramientas/tema-colores.py` también convierte los colores de estado de
  `styles.css` (verde → verde veneno, rojo → sangre, ámbar → calabaza, morado → morado bruja; en degradados el
  primer tono sale de la oscuridad) y `html.tema-halloween` redefine `--green`, `--danger`, `--warn`. Mismo
  significado, paleta del tema. La imagen que se comparte de Programación no cambia (se dibuja en canvas).
- **Halloween, rendimiento del login**: evitar lo que repinta en cada cuadro. Las brasas se mueven con
  `transform` (no `background-position`), la sangre es estática (su filtro de líquido se calcula una vez), los
  murciélagos no llevan `filter` y aletean con CSS (los lejanos no aletean), y el brillo del fantasma es un
  degradado detrás, no `drop-shadow`. El bucle del fantasma solo toca el DOM cuando algo cambia.
- **Halloween, marcaje**: en la tarjeta "Mi marcaje" el punto es una Muerte con guadaña (`parcaMini`, ojos
  pálidos a tiempo y rojos si es tarde o salida antes) y, si fue tarde, la hora queda partida en dos con una
  herida (`horaPartida`). Al marcar, `tajoHalloween` oscurece la tarjeta y cruza una guadaña a la altura de la
  hora: a tiempo la hora se agacha; tarde la parte y la tarjeta tiembla. Estilos `.hw-tajo`, `.hw-parca`,
  `.hw-partida` en `css/temas/halloween.css`. Fuera del tema todo sigue igual (cheque verde / signo de alerta).
  Para verla sin marcar: Perfil (técnico o admin) → "Probar animación de marcaje" (`probarMarcajeTema`, `.tema-probar` solo se ve con el tema activo;
  usa datos de ejemplo y no guarda nada). Al cambiar el tema se vuelve a dibujar la tarjeta de marcaje.
- **Colores del tema sobre lo nuevo**: `herramientas/tema-colores.py` lee `css/styles.css`, toma cada
  regla que usa los azules de la app y escribe su versión en tonos del tema entre las marcas
  `AUTO-COLORES` de `css/temas/halloween.css` y `css/temas/muertos.css` (con `:where(.tema-halloween)` para no subir especificidad).
  **Correrlo después de cambiar styles.css** (`python3 herramientas/tema-colores.py`) y subir `TEMAS_V` en el `<head>` de `index.html`.
  Lo decorativo hecho a mano (login, sangre en encabezados, barra, cementerio) va arriba en `css/temas/halloween.css`.

### Navidad: «Mi programación» y Calendario de Adviento
- **Mi programación** (`.pe` del técnico) en Pre-Navidad y Navidad en casa va «envuelta en listón»: azul noche con listón
  plateado (Pre) o rojo terciopelo con listón dorado (casa), copitos de fondo y un moño arriba; la placa se corre a la
  izquierda del listón. Estilos en `css/temas/navidad.css` («Mi programación envuelta en listón…»).
- **Calendario de Adviento** con el mismo fondo y, bajo el texto, dos cordones de 12 foquitos numerados
  (`cordonesAdviento` en `js/navidad-app.js`): encendidos los días que ya llegaron y el de hoy parpadea. El texto dice
  «Faltan N días para Nochebuena», «¡Mañana es Nochebuena!» el 23 y «¡Hoy es Nochebuena!» el 24 (igual el saludo de
  casa en `js/navidad.js`).
  En pantallas anchas (PC) se ven enormes si se estiran los dos cordones de 12: la tarjeta es contenedor
  (`container-type:inline-size`) y desde 620 px de ancho se muestra un solo cordón de 24 (`.adv-uno`) en vez de los
  dos (`.adv-dos`).
- **Rendimiento de los temas (análisis nov 2026)** — medido en un «celular económico» (Chromium con CPU ×4, pantalla
  390×844 a 2.75×; scripts de medición en el scratchpad de la sesión: ocupado %, cuadros, tareas largas, perfiles).
  Lección general: casi todo el gasto es **repintar/componer**, no JavaScript. Reglas que se aplicaron y que hay que
  seguir en lo nuevo:
  - Nada se anima DENTRO de un SVG grande (cualquier animación de un hijo obliga a repintar el SVG entero en cada
    cuadro). Lo que se mueve va en su propio elemento HTML (ej. las gotas de los carámbanos `.nvd-gota` ahora son
    `<i>` fuera del SVG de 1600 px) o se quita (el trineo del login ya no se mece dentro de las montañas).
  - Los parpadeos que sí van dentro de SVG (halos de las luces `.lz .halo`, `.nvq-halo`, `.nvp-f .vid`, estrellas,
    luces de la ciudad y bombillos de Año Nuevo, `.adv-hoy`) usan `steps(4,jump-none)` y fases en múltiplos del paso
    (`(i*3)%8*.3 s` con ciclo de 2.4 s): todos cambian a la vez unas 3 veces por segundo en vez de 60.
  - Sin `backdrop-filter` ni `filter` animado encima/sobre algo que se mueve: las pestañas de Navidad en casa y la
    tarjeta del login de Pre-Navidad usan fondo más opaco; la aurora de los encabezados trae el desenfoque dentro del
    SVG (`feGaussianBlur`) en vez de `filter:blur` del CSS.
  - Ninguna capa transparente a pantalla completa encima del contenido si no está dibujando: el lienzo de Santa
    (`.nvc-santa`) solo se muestra mientras Santa vuela; la nieve `.nv-amb` no sale cuando ya está el «Valle nevado».
  - Lienzos a 30 cuadros por segundo y resolución tope ≤1.5× (la pólvora de Año Nuevo iba a 60 y 1.5×: ahora 30 y
    1.25×). La mecha del botón de Año Nuevo se mueve con `transform` (usaba `left`).
  - **Entrada limpia**: ver «App fluida» (vale para todos los temas y sin tema). Los adornos se ponen en el mismo cuadro
    en que aparece el encabezado (los módulos `*-dentro.js` decoran sin esperar cuando `falta()`).
  - Resultado (×4, app quieta, ocupado %): Pre login 86→76, Pre adentro 76→~68, Casa login 80→65, Año login 99→97
    (34→44 cps; a ×2: 77→58 %). Con la app en reposo (25 s sin tocar) todo lo nuestro queda en 0 %.
  - **La mascota** (green-actor/navidad-companero, de Codex; cambios mínimos autorizados por la usuaria): animaba a 60 cps
    siempre, también en reposo, y sola consumía 62–64 % (×4) con la app quieta. Ahora: el compañero de adentro se pausa
    en el reposo de la app (`__nvReposo`; su «vida propia» no lanza gestos en reposo y al terminar uno se vuelve a
    regular), y `GreenActor.frame` dibuja a 30 cps siempre en el compañero (`embedded`) y en el login solo en «idle»
    (sus gestos van a 60). En reposo: Casa 64→0 %, Pre 64→6 %. Al tocar la pantalla despierta y sigue con sus gestos.
    Pruebas ajustadas a 30 cps (green-actor-performance y navidad.test) más una nueva que lo comprueba.
  - Escenas en lienzo: los trazos repetidos se juntan en un `Path2D` por color/grosor (agujas y ramitas del árbol de
    `N.arbol`: −40 % de tiempo, se ve igual porque el azar se pide en el mismo orden; copos del valle de Pre-Navidad y
    copos chicos de `vivo` en 3 trazos por brillo) y en lo que corre en cada cuadro no se arman textos «rgba(…)» (colores
    guardados + `globalAlpha`). Al abrir (×4): Navidad en casa login 941→715 ms bloqueado, adentro 709→483 ms; Pre
    login 633→471 ms.
  - **Aurora del login de Pre-Navidad** (`auroraHTML` en js/navidad.js, CSS «Aurora del login»): antes se pintaba en el
    lienzo ~11 veces por segundo (se veía a saltos). Ahora son listones SVG con el desenfoque dentro, que se deslizan y
    respiran (y ondulan: se estiran e inclinan) con transform/opacity, en 11–16 s: fluida a 60 cps y el login de
    Pre-Navidad gasta 75→53 % (×4). La primera versión se movía tan lento (26–39 s) que casi no se notaba.
  - Al abrir aún hay ~1 s de trabajo pesado en Navidad en casa (dibujar el árbol aguja por aguja ~0.3 s ×4 en el login
    y la noche de adentro); idea para después: guardar la escena ya dibujada (Cache Storage) para no rehacerla.
- **Convivencia con el compañero en los encabezados** (`css/temas/navidad.css`, al final; el compañero es de
  `js/navidad-companero.js` y no se toca): su encabezado (`.nv-con-companero`) le reserva 112 px a la derecha en toda la
  altura. En el teléfono eso partía la fecha de Programación en dos renglones y apretaba sus 4 botones, y dejaba corta
  la franja azul del gafete del perfil. Ahora en Programación (≤700 px) la columna solo se reserva abajo: fecha y
  «Guardado» a todo lo ancho, números y botones (2×2) a la izquierda del compañero. En el gafete la franja va completa
  (también en PC) y en el teléfono el avatar, el nombre y la marca se centran en el espacio que queda.
- **Mantenimiento de transición «Una nueva época está llegando»** (`js/navidad-transicion.js`, CSS al final de
  `css/temas/comun.css`): para el cambio de temporada (tema normal → Pre-Navidad). Se prende en el perfil del admin con
  «Pantalla de transición a Navidad» (`config/mantenimientoTransicion = 'navidad'`, lectura pública como
  `config/mantenimiento`); con el modo mantenimiento activo, la pantalla de mantenimiento arranca con el azul de siempre,
  se congela desde las orillas (escarcha en canvas, centro libre), se hace de noche con aurora y nieve, y una luz cálida
  derrite una ventana redonda por la que se ve el mundo de Pre-Navidad (montañas, pinos con moño, casita con humo).
  Título palabra por palabra con «nueva época» en dorado y una línea de estado que cambia («Encendiendo la chimenea…»).
  Elegida entre 3 (cae la noche / escarcha / rumbo a la nueva época). Con movimiento reducido sale el final directo.
- **«Revisión de ayer» en Navidad** (`.rban` del Dashboard admin, CSS al final de `css/temas/navidad.css`): elegida
  entre 3 (etiqueta de regalo / lista de Santa / campanita). Campanita con cinta de bastón de dulce arriba: roja y
  dorada en casa y Año Nuevo, azul y plateada en Pre-Navidad, verde si no hubo incidencias; la campana (icono SVG en
  `background`, el «!» se oculta) se mece cada ~3 s, pausada con `nv-reposo` y sin movimiento con movimiento reducido.

### Navidad en casa · «Todo se enciende» (`js/navidad-casa-luces.js`)
Lo que se usa a diario se ilumina con foquitos de colores según lo que hace la persona (solo con `html.nav-casa`; al salir
del tema se quita todo; no toca la mascota). Estilos en `css/temas/navidad.css` («Navidad en casa · Todo se enciende»).
- Pestañas del técnico: un foquito colgando sobre cada una; se enciende el de la pestaña abierta.
- «Mi marcaje» (técnico y admin): la barra entre entrada y salida es un cordón que se enciende conforme avanza la jornada,
  de la hora de entrada a la salida oficial (`horarioOficial`). index.html deja los datos en la tarjeta: `data-ent` (ts de
  la entrada), `data-fin` (fecha y hora oficial de salida) y `data-sal` (ya marcó salida → todo encendido). Antes de marcar,
  el primer foquito parpadea. Se refresca cada minuto.
- Hoy / Ayer / Antier / Otra: foquito arriba de cada uno; se enciende el elegido.
- Títulos: estrella (Mi marcaje), campana (Día), vela (Horario), esfera (Actividades), apagadas hasta que esa parte está
  lista; se encienden con un saltito.
- Actividades: rodeado de foquitos que se encienden mientras se escribe (todos a los 90 caracteres; entonces titilan más rápido).
- Viático: la perilla del interruptor es un foquito. Guardar registro: cordón encima que se llena con lo escrito; al
  presionarlo las luces corren.
- Admin: menú con un foquito por sección (en compu, cordón vertical a la orilla de la barra lateral; en celular, sobre las
  pestañas); se enciende la sección abierta y parpadea Pendientes/Observaciones si tienen aviso. Tiras con cordón
  (`.lz-tira`): Dashboard «X de N ya marcaron entrada» (un foquito por persona, de las cajas A tiempo + Tarde + Sin marcar),
  Pendientes «Revisaste X de N» (el total del día se guarda en sessionStorage; sin pendientes «¡Todo al día!») y
  Programación «X de N con grupo» (de Asignados y Libres del encabezado). La barra lateral es `position:fixed`: la capa
  de luces solo le pone `position:relative` a contenedores sin posición propia (`fijar()`).
- El contenido también va vestido: Guardar en rojo terciopelo con acebo, «Marcar entrada» verde pino, «Hoy» en rojo,
  campos crema con costura, cajas del Dashboard en verde, rojo, azul noche y dorado con su ícono; el «HOY» del Dashboard se lee.
- Cuidado: el módulo escucha cambios con MutationObserver y **nunca** redibuja desde ahí: lo deja para 120 ms después, o
  para el siguiente cuadro (una vez por cuadro) si cambió la pestaña o si la app volvió a pintar el bloque donde iba una
  tira (`faltaTira()`). Redibujar de inmediato al cambiar una clase de `<html>` hacía un ciclo con otros módulos y
  congelaba la app. No escucha cambios de `style` (la mascota los cambia sin parar). Las luces son SVG con brillo por opacidad (CSS); se
  pausan en reposo y con movimiento reducido quedan fijas. Cada capa SVG tiene sus propios degradados (ids únicos).

### Sorpresas escondidas de Navidad (`js/navidad-sorpresas.js`)
Detallitos que nadie anuncia, para que la gente los descubra y se los cuente. Solo con el tema de Navidad activo y
adentro de la app (técnico o admin); con «reducir movimiento» no salen. Estilos `.nvs-*` en `css/temas/navidad.css`.
1. **Bola de nieve**: agitar el celular (3 tirones fuertes en menos de 1 s; espera 8 s entre una y otra). Toda la pantalla
   se vuelve el vidrio de una bola de nieve (orilla azulada, reflejo) y la nieve gira y se asienta abajo en ~5 s; si la
   vuelven a agitar se alborota más. Solo Android/Chrome: en iPhone el sensor pide permiso con un botón, así que ahí no sale.
2. **Chocolatito**: dejar presionado ~0.65 s el encabezado de la página (`.page-header`, `.dash-hero`, etc., no sus botones
   ni la mascota). Sale una taza con malvaviscos, vapor y un corazón, y un mensaje con el primer nombre que cambia por
   etapa (`MENSAJES.pre/casa/ano`). Se cancela si mueve el dedo o desliza. En los encabezados no sale el menú de copiar.
3. **Barra sacudida**: tres toques seguidos (en menos de 0.7 s) sobre «INNOVA · Registro de Planilla». La barra se sacude y le
   cae nieve (en Pre-Navidad también gotitas de los carámbanos).
4. **Mediodía**: a las 12:00 en punto, si la app está abierta y visible, el trineo (`__nvMotor.trineo`) cruza con
   «🍗 ¡Buen provecho!». Una vez al día (`localStorage.innova_nv_mediodia`); se revisa cada 20 s.
Para probarlas en el navegador: `__nvSorpresa.probar('globo'|'chocolate'|'barra'|'mediodia')`. Lienzos efímeros (se
borran al terminar); no hay nada corriendo mientras no se disparan, salvo el `setInterval` de 20 s del mediodía.

### Navidad: «Mi Perfil» como postal (las tres etapas)
Sin esto «Mi Perfil» se veía como el tema base. Ahora el gafete es una postal: marco por dentro (`box-shadow` inset),
arriba una escena de 66 px (`.pf-gafete-top`, variable `--pf-escena`) y el círculo de las iniciales dentro de una corona
con moño (`.pf-av::before`, variable `--pf-corona`); nombre en Georgia. Las tarjetas de abajo toman el fondo y los
colores de la etapa. Pre-Navidad: marco plateado, aurora y luces congeladas, corona escarchada; Navidad en casa: marco
dorado, techitos con cordón de colores, corona de pino; Año Nuevo: volcán y pólvora, corona dorada con estrellas.
Todo es CSS estático (SVG en data-URI, nada animado) al final de `css/temas/navidad.css`. Las SVG se generan con un
script de Python (`postal.py`, fuera del repo): para cambiarlas, editar los colores/dibujos en el CSS o regenerar.
La escena se repite a lo ancho (`auto 100% repeat-x`) y está hecha para empatar sin costura (aurora con tres copias
desplazadas 400 px), así que en PC no se agranda ni se recorta.

### Mascota: globito de diálogo y textos (13 nov 2026)
Plan pedido por la usuaria (la mascota debe actuar según el escenario, interactuar con él y no ser tan quieta), por
partes: 1) globito y textos (esto), 2) login de Navidad en casa (esferas del árbol, esconderse tras el árbol, hurgar en
el trineo, bola de nieve), 3) Pre-Navidad en el hielo (dibujar en el vaho, raspar un agujerito, golpe y grietas,
tiritar y estornudar), 4) adentro (reaccionar a lo que hace la persona, asomarse al hacer scroll, sacar algo de la
bota, jugar con la guirnalda).
- Globito estilo cómic (`.nv-dialogo` en `css/navidad-mascota.css`): blanco, contorno grueso `--nv-tinta` (azul noche;
  azul hielo en Pre, morado en Año Nuevo, rojo cuando está enojado), letra gruesa, colita curva; aparece con rebote y
  enojado tiembla. Elegido entre 3 (cómic, de la escena, burbuja oscura).
- Adentro (`createDialogue` con `inside`), el globito se monta en la orilla de arriba de la tarjeta de la mascota en vez
  de encima de la cabeza: así no tapa el título de la tarjeta.
- Textos sin groserías (antes decía «Pinche Navidad…»): Pre «¡Sin tocar! Ya bastante tengo con el hielo.», «Brrr… esto no
  se derrite solo.»…; casa «¡Oye, sin tocar!», «Bah… tanta Navidad.»…

### Mascota: escenas con el escenario del login de Navidad en casa (parte 2, 13 nov 2026)
`js/navidad-mascota-escenas.js` (`window.NavidadEscenas.create`), conectado desde `js/navidad-mascota.js` (`escenas`):
- **esfera**: descuelga la esfera del árbol (`tug`), la admira, la vuelve a colgar (`offer`) y la esfera se columpia.
- **escondite** (al tocarla): brinca, corre detrás del árbol, se asoma por la orilla, sale por la izquierda y vuelve. Para
  que quede DETRÁS, `navidad-casa.js` pone encima una copia del árbol recortada con su silueta (`.nv-arbol-frente`, solo
  por debajo del formulario).
- **trineo**: el regalo de arriba del trineo es una pieza aparte (`.nv-regalo-suelto`); lo toma (`mischief`), lo sacude
  junto a la oreja (`lookaround`) y lo regresa. En el teléfono el trineo ahora se estaciona junto a la mascota (a su
  alcance, escala .7).
- **nieve**: junta una bola entre las manos (`plot`), la avienta (`mischief` hacia arriba a la izquierda) por debajo del
  formulario al techo de la casita y se deshace en polvo; se ríe (`scoff`).
El escenario se expone en `login.__nvEscena` (`arbol(on)`, `orilla(y)`, `regalo()`, `moverRegalo(p,giro)`, `casita()`).
La vida autónoma de casa (`navidad-vida.js`) intercala esfera, trineo y nieve; el compañero de adentro ignora esos
nombres. En PC (el escenario queda junto al formulario) solo aplica la esfera. Vista previa:
`__mascotaNavidadHistoria('esfera'|'escondite'|'trineo'|'nieve')`.
- Arreglo: la esfera que puede tomar la mascota nunca aparecía en celulares (la prueba `isPointInPath` se hacía sobre un
  lienzo ya escalado por la densidad de pantalla); ahora se prueba en un lienzo sin escala y mide al menos 6 px.
- Frases nuevas en el globito (tono tranquilo): esfera, trineo, nieve, escondite.

### Mascota: gestos en el hielo de Pre-Navidad (parte 3, 13 nov 2026)
Cuatro escenas nuevas en `js/green-actor.js` (solo con `frozen`), con su efecto en el hielo en `js/navidad-hielo-gestos.js`
(`NavidadHieloGestos.create(mount,actor,{idPrefix})`, escucha `greenactor:scenechange` y dibuja dentro del SVG del hielo,
recortado por `nvice-melt`; un rAF a 30 cps solo mientras dura el gesto):
- **icedraw**: empaña con el aliento y dibuja con el dedo una carita enojada en el vaho (trazo `GreenActor.trazoHielo`,
  compartido: la mano lo sigue y el dibujo usa el mismo trazo).
- **icescrape**: raspa con la uña frente a su ojo derecho; una máscara abre un hueco en la escarcha y el cuerpo del hielo,
  caen virutas y se asoma por el agujerito.
- **icepunch**: golpea la pared; el bloque se sacude (`.nv-hielo-sacudon`), cae escarcha y aparece una grieta que se
  queda el resto del día (`localStorage.innova_nv_grietas`, máximo 4).
- **icesneeze**: tirita, toma aire y estornuda: nube de vaho, sacudón y copitos dentro del hielo.
Se intercalan en la vida autónoma de Pre (`navidad-vida.js`) en el login y en el encabezado de adentro. `puede(nombre)`
evita el gesto si el hielo ya bajó de esa altura (con los días se derrite). Vista previa:
`__mascotaNavidadHielo('icedraw'|'icescrape'|'icepunch'|'icesneeze')`.

### Mascota de adentro: reacciona y juega con lo que tiene alrededor (parte 4, 13 nov 2026)
En `js/navidad-companero.js`:
- **Reacciona a lo que haces**: `index.html` emite `document` → `innova:accion` al marcar (`{tipo:'marcaje',estado}`) y al
  guardar (`{tipo:'guardado'}`). A tiempo asiente (`ack`, «Mmm… a tiempo. Qué raro.»), tarde refunfuña (`grump`, «¡Tarde!
  Lo vi todo.»), al guardar se sonroja (`tap3`). En el hielo mira o resopla. Si hay una ventana encima espera a que se
  cierre (hasta 30 s).
- **Saca algo de su bota** (casa, vida autónoma `bota`): mete la mano (`mischief` hacia la bota, sin moverla), saca un
  bastón de dulce (60 %) o un carbón (`.nv-bota-premio`, sigue a la mano) y reacciona (`tap3` / `grump`).
- **Jala la guirnalda** (casa, `guirnalda`): escena nueva del motor `lights` (alza el brazo derecho junto a la cabeza con
  `upReach`, de puntitas, dos jalones); la guirnalda `.nvc-cordon` se columpia y los focos parpadean (`.nvc-jalada`).
- **Se asoma al bajar**: un IntersectionObserver sobre la tarjeta; cuando sale por arriba, una copia quieta del dibujo
  (`button.nv-asoma`, ids `nvs-`) se asoma por la orilla derecha; al tocarla vuelve arriba. En Pre sale dentro de su hielo.
Vista previa: `__nvCompanero('bota'|'guirnalda')`. Frases nuevas en `navidad-entorno.js`.

### Navidad: calendario y registros «Cordón de luces» (14 nov 2026)
Antes el calendario por colores (`.rg-cal`/`.rg-cd`, Mi Historial, perfil del técnico, Asistencia) y la lista del historial
(`.hl`/`.hl-it`/`.hl-c`) y la de Registros del admin (`.rg-emp`) se veían como el tema base. Ahora (bloque al final de
`css/temas/navidad.css`): Navidad en casa, tablero de noche con guirnalda y días como foquitos encendidos del color de su
tipo, focos apagados para los días por venir; la línea del historial es un cable con un foco por día; los títulos de cada
día van en una píldora oscura (antes eran blancos sobre fondo claro) y el aviso «Toca un día con borde rojo…» también
(antes no se leía sobre el dibujo). Pre-Navidad, «luces escarchadas»: aurora en el tablero, guirnalda congelada, focos con
copete de nieve, vidrio congelado y cable escarchado. Elegido entre 3 (cordón de luces, postal y etiquetas, galleta/hielo).
Colores por tipo en variables (`--c`, `--cl`, `--cd`, `--cg`), sin `color-mix`.
El encabezado del perfil del técnico en el admin (`.rg-ph`, Registros y Asistencia) va en una tarjeta oscura con borde
dorado (plateado en Pre): el nombre salía oscuro sobre la noche.

### Navidad: fechas nuevas de la temporada (desde 2026)
Pedido de la empresa: Pre-Navidad **13–30 nov**, Navidad en casa **1–26 dic**, Año Nuevo **27 dic–4 ene** (el tema entero
va del 13 nov al 4 ene). Se cambian solo en `TEMAS` (index.html). Lo que avanza día a día en Pre-Navidad (el hielo que se
derrite, la casita que se acerca, el camino del trineo) se diseñó en «días 1 a 21»: `__temas.diaPre()` reparte la etapa
real en esos 21 días (`dv`; 13 nov = 1, 21 nov = 10, 30 nov = 21) y da `faltan` (días reales para Nochebuena, el letrero
«Rumbo a Navidad faltan N días») y `fechas` (los días de la etapa hasta hoy, para el cordón personal de foquitos, que lee
los marcajes de noviembre). La mascota se libera el 1 dic (sale la etapa casa). El calendario de Adviento (1–24 dic) ahora
vive en Navidad en casa, con «Faltan N días para Nochebuena»; sus textos se reescribieron para no hablar del hielo ni de la
Pre-Navidad. Si cambian otra vez las fechas, basta con mover los `desde`/`hasta` de las etapas.

### Navidad: aviso «¿Olvidaste tu PIN?» dentro de la tarjeta del login
Con el tema de Navidad, `js/navidad.js` (`pieDentro`/`pieAfuera`) mueve `.login-footer` al final de `.login-form` (bajo el
botón Ingresar, con una llavecita y una línea punteada, `.nv-pie-dentro`) y lo regresa a su sitio al quitar el tema.
Antes flotaba como caja gris sobre el dibujo y en Navidad en casa le quitaba el lugar a la casita. `navidad-casa.js` ya no
usa el aviso para acomodar el horizonte cuando está dentro de la tarjeta.
Arreglo (13 nov): en el teléfono el login de Pre-Navidad se podía correr de lado unos píxeles (el moño `.nv-mono` de la
tarjeta salía 7 px de la pantalla y `#loginScreen` tiene scroll): ahora `#loginScreen` lleva `overflow-x:clip` y el moño
queda en `right:-12px` en pantallas de hasta 480 px.

### Programación: «Qué harán» en los grupos de Plantel (13 nov 2026)
Los grupos de Plantel (oficina, sellado, bodega) ahora tienen su renglón de texto como los de Campo, con otro texto guía:
«📝 Qué harán o comentario» (fondo amarillo claro, `.pg-zona.nota`, hasta 160 letras). Se guarda en el mismo campo
`zona` del grupo, así que se copia de un día a otro y sale en el historial sin más cambios. Donde se muestra: la imagen
para compartir (📝 en plantel, 📍 en campo; si es largo se parte en hasta 3 renglones en vez de cortarse:
`lineasZona`/`zonaDibN`), el historial de programación, la tarjeta «Mi programación» del técnico (`.pe-det`, también
la zona en campo, que antes no salía) y las Actividades prellenadas: en plantel «Campaña: lo que harán, con …», en campo
sigue «Campaña en zona, con …».

### Rendimiento de los temas de Navidad (medido el 10 nov 2026)
Medición en Chromium con un celular de 390×844 (×2.75), app quieta 5 s; «ocupado» = % del hilo principal en uso.
Sin tema la app quieta usa 0 %. Con procesador normal (×1), antes → después de `mejoras/rendimiento`:
Pre-Navidad login 62 → 24 %, Pre-Navidad adentro 33 → 21 % (11 % en reposo), Navidad en casa login 24 → 24 %,
Navidad en casa adentro 33 → 23 % (17 % en reposo). Simulando un celular económico (CPU ×4) todo sale cerca del
100 % (el simulador no tiene tarjeta gráfica: exagera el pintado, pero el orden de lo que pesa es el mismo).
- Lo que pesa: los lienzos animados de pantalla completa (aurora, nieve, luces) y **la mascota**: con la app quieta y en
  reposo, casi todo lo que queda es `js/green-actor.js` (pide ~115 cuadros por segundo sin descanso, también adentro).
  Escondiendo la mascota, adentro en reposo baja a ~3–4 %. Las animaciones CSS decorativas pesan poco.
- Hecho: lienzos de Pre-Navidad y de la casita a 30 cps (el movimiento depende del tiempo; la nieve del login usa
  `ritmo`); la aurora del login se pinta a media resolución ~11 veces por segundo en un lienzo aparte; las capas vivas
  (nieve, luces, humo) a resolución 1×; el valle de adentro en dos lienzos (el paisaje solo se repinta al deslizar);
  el ciclo del login de Pre se detiene con el login oculto; **reposo** (`window.__nvReposo`, clase `html.nv-reposo`):
  tras 25 s sin tocar, los fondos de adentro se detienen y las animaciones decorativas se pausan; al primer toque
  siguen. Visualmente igual (comparado con capturas).
- Pendiente (de la mascota, otro asistente): limitar su ciclo a 30 cps, no animar cuando no se ve y escuchar
  `window.__nvReposo.escuchar(q=>…)` para quedarse quieta en reposo.
- Carga: `index.html` pesa 580 KB (169 KB comprimido; casi todo es el módulo principal en línea) y no se guarda en
  caché (el service worker no cachea); los scripts de Navidad (~100 KB comprimidos) se descargan aunque no sea
  temporada. El login aparece igual de rápido con o sin tema.

### Auditoría general (25 dic 2026)
Seguridad, funcionamiento y estética, probados en una copia local con emuladores. Reglas que quedaron y hay que respetar:

**Al escribir código**
- Todo lo que venga de la base y se pinte con `innerHTML` pasa por `escHtml`. Lo que vaya **dentro de comillas de un
  `onclick`** pasa por `escJs` (no por `escHtml`: el navegador lo convierte de vuelta antes de ejecutarlo).
- Un `onclick="…"` escrito en el HTML no ve las variables ni funciones del módulo: solo lo que esté en `window`. Asignar
  ahí una variable (`asistDiaSel=…`) no da error y no hace nada; usar una función en `window` (`asistDiaElegir`).
- En la oficina, la clave, el dueño y el nombre de un registro no salen del registro (los escribe el celular): `getAllRegs`
  pone los de la base y `nombreDe(uid)` da el nombre de la lista de usuarios.
- Los cambios de la oficina se guardan con `enviarCambio(promesa)`: a los 5 s sin respuesta avisa que hay poca señal, avisa
  cuando llega y dice por qué si falla. Después, `refrescarVista()` repinta la pantalla abierta.

**Qué cuenta en la asistencia** (`js/asistencia.js`, igual para la oficina y el técnico)
- Una ausencia **rechazada** no justifica el día (`ausenciaVale`); pendiente sí, mientras la revisan.
- El **asueto** sale del calendario (`getAllAsuetos`), no de que exista el registro automático. En asueto no se evalúan las
  marcas (ni tarde ni salida antes ni marca olvidada), como un domingo; la tarjeta dice «Registrada».
- Las **vacaciones** aprobadas justifican los días de su rango. La solicitud se guarda con la fecha en que se pidió, pero
  ese día no es de vacaciones (`solicitudFuera`): se trabaja y se registra normal.
- El día de hoy sin marcar no cuenta. A quien entra a mitad de mes no le cuentan los días de antes de `creadoEn`.
- Una marca que se cortó antes de guardar su resultado se completa al leerla (`completarMarca`). Si el día u hora con que se
  guardó no cuadra con la hora del servidor, la oficina ve «⚠ Llegó HH:MM» (`marcaNoCuadra`). Las marcas completas no se
  recalculan (hay viejas corregidas a mano).
- La «Revisión» del Dashboard se va al último día hábil, saltando asuetos (`diasHabilesAnteriores`).

**Registrar un día**
- `ocupaDia(r, fecha)` decide si un registro ocupa el día. **No** lo ocupan: la solicitud de vacaciones, una ausencia
  rechazada ni un asueto (quien trabaja en asueto tiene que poder registrarlo aunque la oficina ya haya abierto el
  Dashboard; al registrarlo, el asueto automático de ese día se quita).
- `autoRegistrarDiasEspeciales` revisa solo los últimos 40 días, desde `creadoEn`, con claves fijas (`asueto-AAAA-MM-DD`,
  `vac-AAAA-MM-DD`): dos Dashboards abiertos a la vez no duplican.
- Quitar un asueto personalizado borra también los que la app anotó ese día (mes abierto). Quitar vacaciones ya empezadas
  las termina ayer (`quitarVacaciones`).
- La app abierta de un día para otro se pone sola en el día nuevo (`revisarCambioDeDia`) sin borrar lo escrito. Con la
  fecha del celular cambiada no se marca ni se registra (`fechaCelularMal`, compara con la hora del servidor).
- `calcularHE` cuenta solo dentro de la jornada: 18:00–22:00 son 4 h (antes contaba desde las 17:00).

**Estética y accesibilidad**
- Colores base: `--green #047857`, `--text2 #5b6a80`, `--danger #d92020`, `--warn #b45309`; calendario verde `#00875a`,
  ámbar `#fbb034` **con letra oscura**, morado `#7c3aed`, rojo `#dc2626`. Letra de al menos 10 px y contraste 4.5:1.
- En pantallas táctiles los botones miden al menos 32 px de alto (bloque «CELULARES» al final de `css/styles.css`). Las 4
  pestañas del técnico tienen que caber en 360 px.
- Todo campo lleva `<label for>` o `aria-label`.
- Año Nuevo: el cielo no dibuja estrellas ni luces encima de textos ni botones (`zonasTexto` en `js/navidad-ano-dentro.js`).

### App fluida (25 dic 2026)
Queja: «que la app se vea fluida, que no se vean errores». Se filmó cada botón en tamaño de teléfono y se quitó lo que
parpadeaba, brincaba o se armaba por pedazos. Cómo funciona ahora (casi todo en `index.html`, junto a `screen()`):

- **Entrar y reabrir** (`entrarSuave`): la pantalla de antes (logo o login) se queda encima (`.encima`) hasta que la de
  adentro está completa, y se funde. Lo que pinte algo al abrir se anota con `alAbrir(promesa)`; si no, aparece tarde y
  empuja lo demás. Espera 1.6 s como máximo: con poca señal entra igual y lo que falta deja su hueco (`.armando`,
  `.hueco`). Lo que abra ventanas al entrar espera `entradaLista` y revisa `hayEncima()`. Solo puede haber una
  `.screen.active` (los temas la buscan así).
- **Lo que se lee al entrar se pide junto, no en fila** (la ficha con el cierre de sesión general; suspensión, historial,
  asueto y programación en el formulario): con señal de celular cada pregunta a la base son 0.15 s o más, y eran ocho
  seguidas.
- **Los adornos de los temas** decoran en el instante en que la app avisa con el evento `innova:vista` (`seVe()`): cambió
  la vista, o ya llegó todo al entrar (`detail.armada`). Lo demás lo miran una vez por cuadro, nunca en cada cambio de la
  página: con el tema puesto eso trababa los teléfonos medianos.
- **Nada de `html:has(…)` ni `body:has(…)` en el CSS**: con una sola de esas reglas el navegador revisa los estilos de
  toda la página (2,300 elementos) cada vez que algo cambia. La pantalla en que se está va en `body[data-pantalla]` (lo
  pone `screen()`) y si hay una ventana abierta, en `body.con-ventana` (lo pone `fondoQuieto()`).
- **Antes del logo** (`html.abre`, lo quita `screen()`): la página ya trae el fondo del tema; antes salía un cuadro casi blanco.
- **Pestañas** (`cambiarVista`): primero se pinta el botón marcado y hasta el siguiente cuadro se cambia lo demás (todo
  junto, un teléfono mediano tardaba 0.3 s en dar señales); la primera vez, el contenido cambia cuando ya está dibujado
  (o a los 200 ms). Los botones pasan `1` como último dato (`tocada`); llamadas desde el código, sin él.
- **Listas que cargan** (`cargando(el)`): deja lo que se veía y pone la ruedita solo si pasa un cuarto de segundo; a los
  5 s dice que hay poca señal. No escribir `<div class="spin">` a mano antes de leer.
- **Quitar algo de la página** (`quitar(el)`): se desvanece. **Avisos que abren espacio** (`conAlto`): empujan suave.
- **Ventanas** (`.mo`): solo poner o quitar `open`; entran y salen solas. Con una abierta, lo de atrás no se desliza (táctil).
  Los desenfoques de pantalla completa van solo en computadora.
- **Nada puede ensanchar la página**: el teléfono encoge toda la pantalla. `#employeeScreen` y `#adminScreen` llevan
  `overflow-x:clip`; lo que se mida o dibuje aparte, en un lienzo que no esté en la página.
- **Al publicar conviven archivos viejos y nuevos por unos minutos** (cada archivo caduca por su cuenta en GitHub Pages). Si
  la página de antes pide a un `js/` algo que el archivo nuevo ya no trae, ese teléfono no pasa del logo. Por eso: subir la
  `?v=` de todo archivo que cambie y **no quitar un `export` en la misma publicación en que se deja de usar** (dejarlo un par
  de meses, como `obtenerMarcajesMes`).
- **Escenas del login**: miden la tarjeta sin su animación de entrada (`subida()`) y antes de dibujarse (`encuadrar`).

Al agregar algo: tocarlo en tamaño de teléfono, con y sin tema, y mirar el **movimiento**, no solo cómo queda.

### Errores: una sola familia en toda la app (26 dic 2026)

Pedidos: «ese error que sale de el pin … no va con la UI» y después «que todos los temas de errores tengan una UI similar en
cualquier otra área». De tres opciones se eligió la **A, «En el campo»**, y con ella se rehízo lo demás. Antes convivían un
recuadro rojo arriba del formulario (con la ventana corrida hacia abajo quedaba fuera de la vista y parecía que «Guardar» no
hacía nada), ventanitas del navegador, globos azules con ⚠️ y textos rojos sueltos.

Todo vive junto en index.html (buscar «Errores: una sola familia»); el estilo, en css/styles.css. **Lo nuevo usa esto:**

| Qué pasó | Se usa | Cómo se ve |
|---|---|---|
| Falta un dato o está mal | `errorCampos(['uNom','Escribe el nombre'],…)` | El campo y su rótulo en rojo, debajo qué pasa; la pantalla va al primero |
| Un mensaje para dos campos | `errorCampos([['empEntrada','empSalida'],'…'])` | Los dos en rojo y un solo mensaje debajo |
| Está mal mientras escribe | `errorVivo('pnNuevo',texto o '')` | Igual, sin mover la pantalla |
| No hay un campo culpable | `errorGeneral(raiz,texto)` | Tira roja con «!» junto al botón |
| No hay formulario a la vista | `avisoError(texto)` | La misma tira, flotando abajo; se queda lo que toma leerla y al tocarla se quita |
| No se pudo traer una lista | `noCargo(texto,'funcion()')` | La misma tira con «Reintentar» |

- Cada error de campo se quita solo cuando su dato cambia, también con los atajos («Hoy», «Todos», + y −).
  `quitarErrores(raiz)` va al abrir cada ventana. Lo que rechaza el servidor también cae en su campo.
- **`enviarCambio` ya dice el error donde toca:** en la ventana abierta (junto al botón) o flotando. Devuelve `false` y quien
  llama **no debe cerrar la ventana**: antes aprobar, rechazar u observar se cerraban aunque no se guardara y se perdía lo
  escrito. Catálogos y sábado laboral también pasan por ahí (antes, si fallaba, no se veía nada).
- `traer(ruta)` lee lo que hace falta para abrir una ventana; sin señal lo dice (antes se tocaba y no pasaba nada).
- El motivo sale de `motivoErrorProg(e)`; nunca se enseña el texto en inglés de Firebase.
- Registro del técnico: `errForm(['fecha','…'],…)` con los nombres de `CAMPOS_REG`; marca todo lo que falte de una vez.
- Login: el dato vacío va en su campo; «Usuario o PIN incorrecto» sigue en su tarjeta (los temas la usan: Santa, la escarcha)
  con el mismo «!» redondo. Los avisos de marcar entrada (`avisoMarcaje`) llevan el ícono redondo por lo mismo.
- `.alert` queda solo para avisos sueltos («PIN actualizado», asueto, registros esperando señal). Para preguntar o contar
  un resultado está la tarjeta de la sección siguiente.
- Los textos van cortos: en «Usuario» y «PIN» el espacio es media pantalla.

### Preguntas y avisos: la tarjeta (26 dic 2026)

Elegida entre tres opciones (B, «La tarjeta»). Sustituye a todas las ventanitas del navegador (`confirm`, `prompt` y
`alert`): 23 preguntas, el motivo al justificar una marca y los avisos de resultado. **No se usa `confirm()`, `prompt()` ni
`alert()` en la app.**

- `if(!await preguntar({ico,tono,titulo,texto,si})) return;` · con `campo:{rotulo,ejemplo}` devuelve lo escrito, o `null` si
  se cancela · `contar({ico,tono,titulo,texto,lista})` solo tiene «Entendido». Todo en `js/preguntas.js`, estilos en el
  bloque «Preguntas y avisos» de `css/styles.css`.
- **Cómo se escriben**: el título nombra lo que se toca («¿Quitar el Grupo 1 de AMI?»), el texto dice qué pasa después y el
  botón dice la acción («Quitar grupo»), nunca «Aceptar». El otro botón es «No, dejar como está» («Todavía no» cuando se
  puede hacer más tarde).
- **Tono**: `r` rojo = quitar, o algo que afecta a todos; `g` verde = aprobar o listo; `b` = lo demás (toma el color del tema).
  Cada ícono se mueve una sola vez y con «menos movimiento» sale quieto.
- **Mascota**: en las tres etapas de Navidad se asoma detrás de la tarjeta y la mira (`NavidadCompanero.asomar()`; en
  Pre-Navidad, dentro de su hielo). Llega un instante después de la tarjeta para no retrasarla en teléfonos lentos, y
  mientras tanto la del encabezado se esconde (`body.pq-vino`): nunca se ven dos.
- **Es un `<dialog>` modal**: lo de atrás no se toca; Esc, «Atrás» de Android y tocar afuera responden que no y no cierran
  la ventana de atrás. Los textos entran con `textContent`. Teléfonos sin `<dialog>`: salen las del navegador, como antes.
- Detalles que hay que conservar: los primeros 350 ms no se aceptan toques (el segundo golpe de un toque doble caería sobre
  el botón); solo hay una a la vez, y un aviso que llega con una pregunta abierta espera su turno; si algo le quita la clase
  `open` (al cerrarse la sesión) se cierra de verdad, porque escondida seguiría bloqueando la pantalla; con el teclado del
  teléfono abierto se centra en lo que queda a la vista.
- **Programación en vivo**: mientras se contesta «¿Quitar el grupo?» puede llegar un cambio de otra persona. Se vuelve a
  buscar ese mismo grupo; si ya no está igual, se dice y no se quita otro. «Vaciar» y «Copiar de…» comparan con
  `progSigueIgual`. Las ventanitas del navegador congelaban la app y la tarjeta no: cualquier pregunta nueva sobre algo que
  se actualiza solo debe revisarlo otra vez después del `await`.

---

### Botón «Atrás» del teléfono (26 dic 2026)

- «Atrás» cierra **una cosa por toque, de la de más encima a la de más abajo**: pregunta → ventana → detalle de la persona →
  lista. Con nada abierto sale de la app, como siempre. En la computadora hace lo mismo la tecla Esc.
- Todo está en `js/atras.js`: una lista `CAPAS` con [qué se abre, cómo se cierra]. **Una ventana nueva que no sea `.mo` se
  agrega ahí** (y su clase en el observador de `index.html`, junto a `fondoQuieto()`, si se abre poniendo una clase).
- Se usa `CloseWatcher`, lo que ofrece el navegador para esto (Chrome y Edge de Android desde la 126). **No se toca el
  historial** (`pushState`): deja entradas de más y a veces saca de la app igual. Donde no existe, todo queda como antes; el
  iPhone no tiene botón «Atrás».
- Las preguntas son `<dialog>` y el navegador ya las cierra: «Atrás» cuenta como «No». Lo obligatorio no se salta: el
  recorrido de la primera vez solo regresa un paso, y mientras un aviso espera sus segundos no se cierra.
- Las vistas que se muestran con `show()/hide()` (detalle de asistencia, perfil de una persona, gráficas de una persona) se
  enteran por `seVe()`: si se agrega otra, hay que llamarlo al abrirla y al cerrarla.

### Repaso de estilo: fechas, listas, avisos e íconos (28 dic 2026)

- **Fechas y listas** (`js/campos.js`, opción A elegida por David): en vez del calendario o la lista de cada teléfono, un
  botón con la fecha en palabras y, debajo, el calendario o las tarjetas. Uso: `<input type="date" data-cal>` (con
  `data-min="hoy"` o `"#otroCampo"`, `data-max`, `data-dia="6"` para solo sábados) y `<select data-lista="sede|personas">`
  («personas» lleva buscador sin tildes). El `<input>`/`<select>` sigue ahí, escondido, y guarda el valor: el código lo lee,
  le pone `.value` y escucha `input`/`change` como siempre. `vestirCampos()` se llama al pintar cada pantalla; si algo se
  pinta después, hay que volver a llamarlo. Los errores pintan el botón (`partesCampo`).
- **Botones que ya muestran la fecha** («Otra» de Nuevo registro, la fecha de Programación, «Por día» de Asistencia,
  corregir un registro y «Otra fecha» del horario propio): `data-pon="función" data-valor="fecha" data-tras="selector"` y
  `onclick="tocarFecha(this)"`. Como esas pantallas se vuelven a dibujar solas (entra una marca, alguien cambia la
  programación), al final de cada dibujo va `seguirFecha()`: el calendario sigue abierto donde iba. En la app ya no se abre
  ningún calendario ni reloj del teléfono.
- **Horas** (ruedas, opción A elegida por David): Nuevo registro (`<input type="time" data-hora="Salida">`), corregir un
  registro y horario propio (`onclick="tocarHora(this)"`). La hora se aplica sola al detenerse la rueda; «Listo» la cierra.
  Abrir y cerrar sin mover no cambia nada. Si se toca «Guardar» con la rueda girando, queda la que se ve en ese momento.
- **Personal libre** (opción A): hoja con buscador y renglones `filaPersona` (los mismos de la lista de empleados). El
  recorrido no cambió: tocar a la persona y después el grupo, o «+ Persona» para agregar directo.
- **Sin emojis en la interfaz**: `icoTx('pin'|'nota'|…)` pone el ícono de línea. Quedan solo en los mensajes de temporada y
  en la imagen para compartir.
- **Avisos del día** en Nuevo registro (mes cerrado, suspendido, vacaciones, asueto): `avisoDia(tono,ico,titulo,texto)`.
- **Observaciones**: la misma `tarjetaObs` en Inicio (las 2 más nuevas y «Ver las N») y en su pestaña.
- El detalle del día usa `.det-acts` y no `.he-acts`, porque `errorGeneral` se pega al primer `.he-acts` que encuentra.

## 7. Carencias conocidas / deuda técnica (buenos objetivos de auditoría)

1. *(Resuelto)* Reglas de la base por rol en `database.rules.json` (se publican solas con
   GitHub Actions, con respaldo de las anteriores y prueba después). Resumen:
   - Sin sesión solo se lee `config/mantenimiento`, `mantenimientoTransicion`, `cierreSesion`, `tema`, `musica`, `musicaDatos`.
   - Empleado: lee `users`, `programaciones`, `asuetos`, `config` y solo SUS `registros`,
     `marcajes` y `suspensiones`. Crea sus registros (no los edita ni borra; no puede crearlos
     con HE aprobadas ni con vacaciones/permiso/incapacidad aprobados). Marca entrada/salida
     una sola vez con hora del servidor (`ts` = `now`) y solo completa `estado/horaStr/minDiff`
     una vez. En su ficha solo escribe `avisosVistosEn`, `tutoCampanitaV`, `tutoAsistenciaV` y `dispositivoId`
     (este solo si no tenía). Cada campo que escribe tiene su formato y tamaño (`.validate`), sin `<` en los textos
     cortos; no puede crear registros de tipo `asueto`, `bienestar` ni `injustificado`.
   - Oficina (admin y asistente): lee todo y escribe `registros` (los días de trabajo, solo el admin), `marcajes`, `observaciones`,
     `suspensiones`, `asuetos`, `programaciones` y el resto de `config`.
   - Solo admin: `users` y `config/mantenimiento|mantenimientoTransicion|cierreSesion|tema|musica|musicaDatos`.
   - `pins`, `pins_viejos`, `seguridad_intentos`: nadie desde la app (solo el servidor).
   - `sesiones/{uid}`: la lee esa persona, la escribe solo el servidor. `registros_borrados`: solo admin (cada quien lee lo suyo).
   - Usuario inactivo = sin acceso aunque tenga sesión.
   Si una función nueva lee o escribe otra ruta, **hay que agregarla a las reglas** o fallará.
2. *(Resuelto)* Login con Firebase Authentication vía servidor (ver §2 Seguridad).
3. **`index.html` demasiado grande** (~4600 líneas). Difícil de mantener. Modularizar más
   (separar admin/empleado) es deseable pero de alto riesgo en producción.
4. **Truncamiento al descargar `index.html`**: históricamente, al bajarlo/subirlo por
   GitHub se truncaba (llegaban menos líneas de las reales). Por eso se prefiere entregar
   por zip o pegar fragmentos. Verificar siempre el número de líneas tras subir.
5. **Marcaje: la gente olvida marcar, sobre todo la salida.**
   - *(Hecho)* **Avisos al celular** (Firebase Cloud Messaging, ver §5 "Avisos al celular").
     En iPhone solo llegan con la app agregada a la pantalla de inicio (iOS 16.4+).
   - Marcaje automático por GPS en segundo plano: **imposible en PWA** (el navegador no
     deja leer GPS con la app cerrada; requeriría app nativa).
   - Opciones viables no implementadas aún: recordatorio fuerte al abrir la app, alarma
     local del teléfono a la hora de salida, panel de "quién no marcó" + aviso por WhatsApp.
   - Nota: convertir a **app nativa** resolvería marcaje automático y notificaciones, pero
     es un proyecto aparte.
6. **Marcajes viejos** guardados con la tolerancia anterior (5 min) no se recalcularon al
   cambiar a tolerancia 0; se corrigen a mano en Firebase si hace falta.
7. **Optimización de marcajes** en el dashboard (lectura día-por-día) aún pendiente (ver §6).

---

## 8. Reglas de trabajo para Claude Code (IMPORTANTE)

Esta app está **en producción con ~30 personas usándola a diario**. Un cambio malo la
puede tumbar. Por eso:

1. **Nunca hagas commit directo a `main`.** Trabaja en una rama aparte (ej.
   `mejoras/<tema>`) y deja que David revise antes de fusionar.
2. **Muestra los cambios antes de aplicarlos.** Explica qué vas a tocar y por qué; espera
   el OK. Cambios quirúrgicos, de uno en uno — no reescrituras masivas.
3. **No cambies las decisiones de diseño de la sección 5** sin consultar; costaron muchas
   iteraciones.
4. **Verifica sintaxis** antes de entregar. Para el JS embebido en `index.html`, extraer el
   `<script type="module">`, quitar/stubear los imports y correr `node --check`.
5. **CSS**: si cambias `css/styles.css`, sube el número de cache-bust (`?v=N`) en el link
   del `index.html`, o el cambio no se verá.
   **Barras de desplazamiento**: la barra delgada personalizada (`::-webkit-scrollbar`, 5 px) es solo para
   computadora. En pantallas táctiles (`pointer:coarse`) se oculta: en Chrome de Android una barra personalizada
   deja de flotar y ocupa 5 px fijos, y todo lo que se desplaza (el login, las pantallas de adentro) quedaba
   corrido a la izquierda (dic 2026). Las pruebas con Playwright esconden las barras: para verlas, lanzar con
   `ignoreDefaultArgs:['--hide-scrollbars']`.
6. **Cuida el rendimiento** (sección 6): usa los cachés, no leas Firebase en bucle por
   empleado.
7. **Respeta meses cerrados** al escribir en `registros`.
8. **Verifica que `index.html` no se truncó** tras subirlo (compara número de líneas).
   Después de fusionar, confirma que GitHub Pages publicó ese commit (Actions → «pages build and
   deployment» con el mismo SHA). En nov 2026 una fusión no disparó el despliegue y la app siguió con la
   versión anterior; se resolvió subiendo otro commit a `main`.
9. Tras cualquier cambio en el tablero de programación, probar en **vista de celular**
   (es el uso principal).
10. **Propuestas de diseño: siempre 3 opciones, con ejemplos** (video o imágenes de cada una), nunca solo
    texto. Lo que se aprendió con los temas: la idea y el encanto pesan más que la técnica (3D/perspectiva no
    fue lo que se buscaba); cuidar la animación (anticipación, inercia, rebote, trazos en orden, ritmo); en
    Navidad el nivel tiene que ser alto, pero sin saturar ("demasiado producido" tampoco gustó en Muertos).
    Cuando se elige una, la duración aprobada no se cambia sin preguntar.

---

## 9. Sobre este documento

Lo mantiene David. Si cambias algo estructural (un nodo nuevo de Firebase, un archivo
nuevo, una decisión de diseño), **actualiza este `Contexto.md`** para que siga siendo la
fuente de verdad del proyecto.
