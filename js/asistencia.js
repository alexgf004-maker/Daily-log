// ── MÓDULO DE ASISTENCIA ───────────────────────────────
// Cálculo de tardanzas, salidas tempranas y ausencias por mes.
// Recibe `db` y las funciones de Firebase desde index.html.
// Depende de sedeEfectiva y chipEstado de marcaje.js (se pasan como argumentos
// donde hace falta) para no duplicar lógica.

// ── SÁBADOS LABORALES ──────────────────────────────────
// config/sabadosLaborales/{fecha}: { empleados: [uid, ...] }

// Caché corta del nodo completo: el dashboard lo pide 3 veces seguidas
// (bloques, revisión de ayer y mes anterior). Se invalida al guardar/quitar.
let _sabCache=null, _sabAt=0, _sabVuelo=null;
const SAB_CACHE_MS=30000;
async function leerSabados(db, fns){
  if(_sabCache && Date.now()-_sabAt<SAB_CACHE_MS) return _sabCache;
  if(_sabVuelo) return _sabVuelo;
  const {ref,get}=fns;
  _sabVuelo=get(ref(db,'config/sabadosLaborales')).then(snap=>{
    _sabCache=snap.exists()?snap.val():{}; _sabAt=Date.now(); return _sabCache;
  }).finally(()=>{ _sabVuelo=null; });
  return _sabVuelo;
}
export function invalidarSabadosCache(){ _sabCache=null; _sabAt=0; }

export async function obtenerSabadosLaborales(db, fns, mes){
  const todos=await leerSabados(db, fns);
  if(!mes) return {...todos};
  // Filtrar solo los del mes pedido (YYYY-MM)
  const out={};
  Object.entries(todos).forEach(([fecha,v])=>{ if(fecha.startsWith(mes)) out[fecha]=v; });
  return out;
}

export async function guardarSabadoLaboral(db, fns, fecha, empleados){
  const {ref,set}=fns;
  await set(ref(db,`config/sabadosLaborales/${fecha}`), { empleados });
  invalidarSabadosCache();
}

export async function quitarSabadoLaboral(db, fns, fecha){
  const {ref,set}=fns;
  await set(ref(db,`config/sabadosLaborales/${fecha}`), null);
  invalidarSabadosCache();
}

// ¿Este empleado trabaja este sábado concreto?
export function empleadoTrabajaSabado(sabadosLaborales, fecha, uid){
  const s=sabadosLaborales[fecha];
  if(!s||!Array.isArray(s.empleados)) return false;
  return s.empleados.includes(uid);
}

// ── DÍAS HÁBILES DEL MES ───────────────────────────────
// Devuelve array de fechas 'YYYY-MM-DD' que son días laborales para un empleado:
// lunes a viernes SIEMPRE; sábados solo si está en la lista de ese sábado laboral.
// Nunca domingos. No incluye fechas futuras (más allá de hoy) ni, si se pasa `alta`, los días de antes de esa fecha.
// altaDe: día en que se creó el usuario ('' en los de antes de dic 2026, que no lo tienen guardado). A quien entra a
// mitad de mes no se le cuentan como «no marcó» los días en que todavía no tenía usuario.
export const altaDe=u=>u&&u.creadoEn?new Date(u.creadoEn-6*3600*1000).toISOString().slice(0,10):'';
export function diasHabilesEmpleado(mes, uid, sabadosLaborales, hoy, alta=''){
  const [y,m]=mes.split('-').map(Number);
  const ultimoDia=new Date(y,m,0).getDate();
  const dias=[];
  for(let d=1; d<=ultimoDia; d++){
    const fecha=`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    if(fecha>hoy) break; // no contar días futuros
    if(fecha<alta) continue;
    const dow=new Date(fecha+'T12:00:00').getDay();
    if(dow===0) continue;              // domingo: nunca
    if(dow===6){                       // sábado: solo si está asignado
      if(empleadoTrabajaSabado(sabadosLaborales, fecha, uid)) dias.push(fecha);
      continue;
    }
    dias.push(fecha);                  // lun-vie: siempre
  }
  return dias;
}

// ── ASUETOS ────────────────────────────────────────────
// Acepta la lista del calendario ([{fecha,nombre}]), un Set de fechas o nada
const fechasAsueto=a=>a instanceof Set?a:new Set((a||[]).map(x=>x&&x.fecha||x));

// ── QUÉ JUSTIFICA UN DÍA (vacaciones/incapacidad/permiso/bienestar/asueto) ──
const AUSENCIAS=['vacaciones','incapacidad','permiso','bienestar'];
// Una ausencia que la oficina RECHAZÓ no justifica el día (pendiente sí, mientras la revisan)
export const ausenciaVale=r=>!!r&&AUSENCIAS.includes(r.tipoDia)&&r.estadoEspecial!=='rechazado';

// La solicitud de vacaciones se guarda con la fecha en que se pidió, pero solo es ausencia dentro de su rango
export const solicitudFuera=r=>!!r&&r.tipoDia==='vacaciones'&&!!r.vacIni&&!!r.vacFin&&(r.fecha<r.vacIni||r.fecha>r.vacFin);

// Registros de una persona indexados por fecha para el resumen del mes. Recibe TODOS sus registros: unas vacaciones
// aprobadas cubren todos los días de su rango aunque la app todavía no haya creado los registros de cada día (eso
// pasa cuando un admin abre el Dashboard). Si un día tiene varios registros, manda la ausencia que vale.
export function regsDelMes(regs, mes){
  const out={};
  for(const r of (regs||[])){
    if(!r||!r.fecha||!r.fecha.startsWith(mes)) continue;
    if(solicitudFuera(r)) continue;
    if(!out[r.fecha]||(!ausenciaVale(out[r.fecha])&&(ausenciaVale(r)||out[r.fecha].estadoEspecial==='rechazado'))) out[r.fecha]=r;
  }
  for(const r of (regs||[])){
    if(!r||r.tipoDia!=='vacaciones'||r.estadoEspecial!=='aprobado'||!r.vacIni||!r.vacFin) continue;
    for(let d=1; d<=31; d++){
      const f=`${mes}-${String(d).padStart(2,'0')}`;
      if(f>=r.vacIni&&f<=r.vacFin&&!ausenciaVale(out[f])) out[f]=r;
    }
  }
  return out;
}

// Devuelve qué justifica ese día ('' si nada: cuenta como ausencia). El asueto sale del calendario, no de que exista
// el registro automático; el registro de asueto solo vale si lo creó la oficina o si no se pudo leer el calendario.
function queJustifica(r, fecha, asuetos){
  if(ausenciaVale(r)) return r.tipoDia;
  if(asuetos&&asuetos.has(fecha)) return 'asueto';
  return r&&r.tipoDia==='asueto'&&(r.autoGenerado||!asuetos)?'asueto':'';
}

// ── RESUMEN MENSUAL DE UN EMPLEADO ─────────────────────
// marcajesPorFecha: { 'YYYY-MM-DD': { entrada:{...}, salida:{...} } }
// regsPorFecha:     { 'YYYY-MM-DD': { tipoDia, ... } }  (ver regsDelMes)
// asuetos:          calendario de asuetos ([{fecha}] o Set). En asueto no se evalúan las marcas: quien fue a
//                   trabajar no tiene hora oficial, igual que un domingo
// Devuelve { diasTarde, minTarde, salidasTemp, minTemp, noMarco, olvidoMarca, detalle:[...] }
// olvidoMarca: días con una sola marca (marcó la entrada y no la salida, o al revés). Cuenta como incidencia
// (lo pidió RR.HH., nov 2026). El día de hoy no cuenta: todavía puede marcar. Si hoy no tiene ninguna marca, en el
// detalle va con tipo 'hoy'.
export function resumenMesEmpleado(mes, uid, marcajesPorFecha, regsPorFecha, sabadosLaborales, hoy, asuetos, alta=''){
  const dias=diasHabilesEmpleado(mes, uid, sabadosLaborales, hoy, alta);
  const asu=asuetos?fechasAsueto(asuetos):null;
  let diasTarde=0, minTarde=0, salidasTemp=0, minTemp=0, noMarco=0, olvidoMarca=0;
  const detalle=[];

  for(const fecha of dias){
    const justificado=queJustifica(regsPorFecha[fecha], fecha, asu);
    const marc=marcajesPorFecha[fecha];
    // Marca real = la que hizo la persona (lleva hora del servidor, ts). Si la oficina justificó una marca
    // olvidada, ese lado queda solo con { justificado } y no es una marca.
    const real=x=>!x||x.ts==null?null:asu&&asu.has(fecha)?{...x,estado:'normal',minDiff:0}:x;
    const entrada=real(marc?.entrada), salida=real(marc?.salida);

    // Ausencia: día hábil, no justificado, sin ninguna marca
    if(!entrada && !salida){
      if(justificado) detalle.push({ fecha, tipo:'justificado', tipoDia:justificado });
      else if(fecha===hoy) detalle.push({ fecha, tipo:'hoy' });
      else { noMarco++; detalle.push({ fecha, tipo:'no_marco', justificado:false }); }
      continue;
    }

    const item={ fecha, entrada:entrada||null, salida:salida||null, ...(asu&&asu.has(fecha)?{asueto:true}:{}) };
    // Una tardanza/salida temprana justificada por el admin no cuenta en el recuento del mes,
    // pero se sigue mostrando en el detalle (chipEstado la marca como "Justificado").
    if(entrada?.estado==='tarde' && !entrada.justificado){ diasTarde++; minTarde+=(entrada.minDiff||0); }
    if(salida?.estado==='salida_temprana' && !salida.justificado){ salidasTemp++; minTemp+=(salida.minDiff||0); }
    // Una sola marca: si ese día tiene permiso/vacaciones/etc. registrado no cuenta
    if((!entrada||!salida) && fecha<hoy && !justificado){
      item.olvido=!salida?'salida':'entrada';
      if(marc?.[item.olvido]?.justificado) item.olvidoJust=true; else olvidoMarca++;
    }
    detalle.push(item);
  }

  return { uid, diasTarde, minTarde, salidasTemp, minTemp, noMarco, olvidoMarca, detalle };
}

// ── RESUMEN DE TODOS LOS EMPLEADOS ─────────────────────
// empleados: array de usuarios (ya filtrados por sede y por asignación de asistente)
// getMarcajesMes(uid) y getRegsMes(uid): funciones async que devuelven datos por fecha
export async function resumenMesTodos(mes, empleados, getMarcajesEmpleado, getRegsEmpleado, sabadosLaborales, hoy, asuetos){
  const filas=await Promise.all(empleados.map(async u=>{
    const [marcajesPorFecha, regsPorFecha]=await Promise.all([
      getMarcajesEmpleado(u.id),
      getRegsEmpleado(u.id)
    ]);
    const r=resumenMesEmpleado(mes, u.id, marcajesPorFecha, regsPorFecha, sabadosLaborales, hoy, asuetos, altaDe(u));
    return { ...r, nombre:u.nombre, sedeFija:u.sede||null, sedeTemp:u.sedeTemporal||null };
  }));
  // Ordenar: primero los que más incidencias tienen
  const inc=f=>f.diasTarde+f.salidasTemp+f.noMarco+f.olvidoMarca;
  filas.sort((a,b)=>inc(b)-inc(a) || a.nombre.localeCompare(b.nombre));
  return filas;
}

// ── ASISTENCIA DE UN DÍA ESPECÍFICO ────────────────────
// Igual que asistenciaHoy pero para cualquier fecha (para el selector de día).
// marcajesDia: { uid: { entrada, salida } }
export function asistenciaDia(empleados, marcajesDia, fecha, sabadosLaborales, asuetos){
  return asistenciaHoy(empleados, marcajesDia, fecha, sabadosLaborales, asuetos);
}

// ── DÍAS HÁBILES ANTERIORES ────────────────────────────
// Dado hoy, devuelve las fechas a revisar: el último día hábil (lunes a viernes que no fue asueto) y los sábados
// laborales que haya en medio. Un lunes son viernes y sábado (si fue laboral); después de un asueto, el día anterior
// al asueto. No incluye domingos.
export function diasHabilesAnteriores(hoy, sabadosLaborales, asuetos){
  const asu=fechasAsueto(asuetos), fechas=[], d=new Date(hoy+'T12:00:00');
  for(let i=0; i<15; i++){
    d.setDate(d.getDate()-1);
    const f=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`, dow=d.getDay();
    if(dow===0||asu.has(f)) continue;
    if(dow===6){ if(sabadosLaborales[f]) fechas.push(f); continue; }
    fechas.push(f); break;
  }
  return fechas.sort();
}

// Devuelve listas con uid y nombre: tarde, salidaTemprana, noMarcoEntrada, noMarcoSalida, aTiempo, ingresos
export function asistenciaHoy(empleados, marcajesHoy, hoy, sabadosLaborales, asuetos){
  const dow=new Date(hoy+'T12:00:00').getDay();
  const esDomingo=dow===0||fechasAsueto(asuetos).has(hoy);   // un asueto no es día laboral para nadie
  const esSabado=dow===6;
  const tarde=[], salidaTemprana=[], noMarcoEntrada=[], noMarcoSalida=[], aTiempo=[], ingresos=[];

  for(const u of empleados){
    if(altaDe(u)>hoy) continue;   // ese día todavía no tenía usuario
    // ¿Hoy es día laboral para este empleado?
    let esLaboral;
    if(esDomingo) esLaboral=false;
    else if(esSabado) esLaboral=empleadoTrabajaSabado(sabadosLaborales, hoy, u.id);
    else esLaboral=true;
    if(!esLaboral) continue;

    const m=marcajesHoy[u.id];
    // Ingresos: todos los que marcaron entrada, con hora y estado
    if(m?.entrada){
      ingresos.push({uid:u.id, nombre:u.nombre, hora:m.entrada.horaStr, estado:m.entrada.estado, min:m.entrada.minDiff||0, justificado:!!m.entrada.justificado});
    }
    // Una tardanza/salida temprana justificada no cuenta en las listas/contadores del día.
    if(m?.entrada?.estado==='tarde' && !m.entrada.justificado) tarde.push({uid:u.id, nombre:u.nombre, min:m.entrada.minDiff||0, hora:m.entrada.horaStr});
    else if(m?.entrada?.estado==='a_tiempo') aTiempo.push({uid:u.id, nombre:u.nombre, hora:m.entrada.horaStr});
    if(m?.salida?.estado==='salida_temprana' && !m.salida.justificado) salidaTemprana.push({uid:u.id, nombre:u.nombre, min:m.salida.minDiff||0, hora:m.salida.horaStr});
    if(!m?.entrada) noMarcoEntrada.push({uid:u.id, nombre:u.nombre});
    if(!m?.salida) noMarcoSalida.push({uid:u.id, nombre:u.nombre});
  }
  return { tarde, salidaTemprana, noMarcoEntrada, noMarcoSalida, noMarco:noMarcoEntrada, aTiempo, ingresos };
}
