// ── MÓDULO DE MARCAJE GPS ──────────────────────────────
// Control de entrada/salida por geolocalización.
// Este módulo recibe `db` y las funciones de Firebase (ref, get, set, update)
// desde index.html — no inicializa su propia conexión a Firebase.

import { horarioBase } from './utils.js?v=3';

export const SEDES = {
  plantel:      { nombre:'Plantel Central',                     corto:'Plantel',      lat:13.688409755143281, lng:-89.27993065477382, radio:115 },
  gestionmedida:{ nombre:'Plantel Central · Gestión de la medida', corto:'Gestión de la medida', lat:13.687696, lng:-89.280831, radio:100 },
  cucumacayan:  { nombre:'Subestación Cucumacayán',             corto:'Cucumacayán',  lat:13.693570433295193, lng:-89.20564341328895, radio:100 },
  zacatecoluca: { nombre:'Subestación Zacatecoluca',            corto:'Zacatecoluca', lat:13.508016211954466, lng:-88.86875891706555, radio:100 },
  sanvicente:   { nombre:'Subestación San Vicente',             corto:'San Vicente',  lat:13.645885, lng:-88.786376, radio:110 },
  prueba:       { nombre:'Prueba — no usar',                    corto:'Prueba',       lat:13.828394851402207, lng:-89.26711982035171, radio:100 },
};

// ── Distancia entre dos puntos GPS (fórmula de Haversine) ──
export function haversineMetros(lat1,lng1,lat2,lng2){
  const R=6371000;
  const toRad=d=>d*Math.PI/180;
  const dLat=toRad(lat2-lat1), dLng=toRad(lng2-lng1);
  const a=Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLng/2)**2;
  return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}

// ── Determina la sede efectiva de un usuario (fija o temporal vigente) ──
export function sedeEfectiva(user, hoy){
  if(!user) return null;
  if(user.sedeTemporal && user.sedeTemporal.hasta && user.sedeTemporal.hasta>=hoy && user.sedeTemporal.sede && SEDES[user.sedeTemporal.sede]){
    return { key:user.sedeTemporal.sede, ...SEDES[user.sedeTemporal.sede], temporal:true, hasta:user.sedeTemporal.hasta };
  }
  if(user.sede && SEDES[user.sede]) return { key:user.sede, ...SEDES[user.sede], temporal:false };
  return null;
}

// ── Detección automática de sede ──
// El personal rota entre sedes: quien tiene sede asignada puede marcar (entrada o salida) en
// cualquiera de las oficiales. 'prueba' solo cuenta para quien la tiene asignada.
function sedesParaMarcar(user, hoy){
  const propia=sedeEfectiva(user, hoy);
  return Object.entries(SEDES).filter(([k])=>k!=='prueba'||propia?.key==='prueba').map(([key,s])=>({key,...s}));
}
// { dentro: sede en la que está (o null), cercana: la más cercana con su distancia }
// Si está dentro de dos a la vez (Plantel y Gestión de la medida), gana la suya; si no, la más cercana.
export function ubicarSede(user, hoy, lat, lng){
  const propia=sedeEfectiva(user, hoy);
  const lista=sedesParaMarcar(user, hoy).map(s=>({...s, dist:haversineMetros(lat,lng,s.lat,s.lng)})).sort((a,b)=>a.dist-b.dist);
  const dentro=lista.filter(s=>s.dist<=s.radio);
  return { dentro:dentro.find(s=>s.key===propia?.key)||dentro[0]||null, cercana:lista[0]||null };
}

// ── Horario oficial de entrada/salida por día ──
// Días en que la oficina dejó salir antes a todos (config/salidasGenerales: {fecha: {hora}}). Solo cambia la hora de salida con
// que se comparan las marcas; las horas extra (horarioBase) siguen contra el horario de siempre.
let _salidas={};
export const ponerSalidasGenerales=m=>{ _salidas=m||{}; };
export const salidaGeneral=fecha=>_salidas[fecha]?.hora||'';
export function horarioOficial(fecha, horarios){
  const h=horarioDeSiempre(fecha, horarios), antes=salidaGeneral(fecha);
  return h&&antes&&antes<h.salida&&antes>h.entrada?{...h,salida:antes}:h;
}
export function horarioDeSiempre(fecha, horarios){
  const d=new Date(fecha+'T12:00:00');
  const dow=d.getDay();
  if(dow===0) return null; // domingo: sin horario oficial de marcaje
  if(dow===6) return {entrada:'06:00',salida:'14:00'}; // sábado
  const b=horarioBase(fecha, horarios);   // el suyo, si la oficina le puso uno propio
  return {entrada:b.ini,salida:b.fin};
}

const TOLERANCIA_MIN = 0;

// Fecha y hora de El Salvador (UTC−6, sin horario de verano) de un momento dado: así no depende de la zona
// horaria que tenga puesta el celular
const SV_MS=6*3600*1000;
export const fechaSV=ms=>new Date(ms-SV_MS).toISOString().slice(0,10);
export const horaSV=ms=>new Date(ms-SV_MS).toISOString().slice(11,16);

function horaAminutos(horaStr){
  const [h,m]=horaStr.split(':').map(Number);
  return h*60+m;
}

function calcularEstado(tipo, horaStr, fecha, horarios, horario=horarioOficial(fecha, horarios)){
  if(!horario) return {estado:'normal', minDiff:0};
  const min=horaAminutos(horaStr);
  if(tipo==='entrada'){
    const oficial=horaAminutos(horario.entrada);
    const limite=oficial+TOLERANCIA_MIN;
    if(min<=limite) return {estado:'a_tiempo', minDiff:0};
    return {estado:'tarde', minDiff:min-oficial};
  } else {
    const oficial=horaAminutos(horario.salida);
    if(min>=oficial) return {estado:'a_tiempo', minDiff:0};
    return {estado:'salida_temprana', minDiff:oficial-min};
  }
}

// Al marcar se guarda primero la hora del servidor (ts) y enseguida el resultado (hora, tarde o a tiempo). Si la
// señal se corta entre los dos pasos, la marca queda sin resultado: antes salía como «— A tiempo» y no contaba.
// Se completa al leerla, con la misma regla.
// A quien tiene (o tuvo) horario propio, y las salidas de un día en que todos salieron antes, se les vuelve a sacar: la
// marca pudo guardarse antes de que la oficina lo pusiera.
export function completarMarca(m, tipo, fecha, horarios){
  if(!m||m.ts==null) return m;
  if(m.estado) return (horarios||tipo==='salida'&&salidaGeneral(fecha))&&m.horaStr&&m.estado!=='normal'?{ ...m, ...calcularEstado(tipo, m.horaStr, fecha, horarios) }:m;
  const horaStr=horaSV(m.ts);
  return { ...m, horaStr, ...(fechaSV(m.ts)===fecha?calcularEstado(tipo, horaStr, fecha, horarios):{estado:'normal',minDiff:0}) };
}
// La hora del servidor (ts) no la puede cambiar nadie; el día y la hora con que se guarda la marca los pone el celular.
// Devuelve cuándo llegó de verdad si no cuadran ('AAAA-MM-DD HH:MM' si fue otro día, 'HH:MM' si es otra hora), o ''
export function marcaNoCuadra(m, fecha){
  if(!m||m.ts==null||!m.horaStr) return '';
  const min=h=>{ const [a,b]=h.split(':').map(Number); return a*60+b; }, real=horaSV(m.ts);
  if(fechaSV(m.ts)!==fecha) return `${fechaSV(m.ts)} ${real}`;
  return Math.abs(min(real)-min(m.horaStr))>2?real:'';
}
function completarDia(dia, fecha, horarios){
  if(!dia) return dia;
  const out={...dia};
  for(const tipo of ['entrada','salida']) if(out[tipo]) out[tipo]=completarMarca(out[tipo], tipo, fecha, horarios);
  return out;
}

// ── Ubicación para marcar ───────────────────────────────
// Antes se pedía UNA lectura de alta precisión sin aceptar nada guardado
// (maximumAge:0): el celular tenía que conseguir una señal GPS nueva, que en
// interiores o con mala señal tarda muchos segundos.
// Ahora, apenas se muestra la tarjeta de marcaje, se empieza a seguir la
// ubicación (watchPosition): las primeras lecturas (red/wifi o la última que
// tenga el celular) llegan casi al instante y luego se van afinando. Al tocar
// "Marcar" se usa la mejor lectura reciente y solo se espera si todavía no
// alcanza para decidir.
let _watchId=null, _mejor=null, _errGps=null, _watchHasta=0, _avisar=[], _alUbicar=null;
const SEGUIR_MS=3*60*1000;   // seguir la ubicación hasta 3 min sin marcar
const LECTURA_VIGENTE_MS=60*1000;
const ESPERA_MAX_MS=15000;   // espera máxima al tocar "Marcar"
const ESPERA_AFINAR_MS=6000; // si ya hay lectura pero imprecisa, esperar un poco a que mejore

function detenerSeguimiento(){
  if(_watchId!==null&&navigator.geolocation){ try{ navigator.geolocation.clearWatch(_watchId); }catch(_){} }
  _watchId=null;
}
function iniciarSeguimiento(){
  if(!navigator.geolocation||!navigator.geolocation.watchPosition) return false;
  _watchHasta=Date.now()+SEGUIR_MS;
  if(_watchId!==null) return true;
  _errGps=null;
  _watchId=navigator.geolocation.watchPosition(pos=>{
    const ahora=Date.now();
    // Se queda con la más precisa; una lectura vieja se reemplaza aunque sea menos precisa
    if(!_mejor||pos.coords.accuracy<=_mejor.pos.coords.accuracy||ahora-_mejor.at>20000) _mejor={pos,at:ahora};
    _errGps=null;
    _avisar.slice().forEach(f=>f());
    if(_alUbicar) try{ _alUbicar(_mejor.pos); }catch(_){}
    if(ahora>_watchHasta) detenerSeguimiento();
  }, err=>{
    _errGps=err;
    _avisar.slice().forEach(f=>f());
    if(err.code===1) detenerSeguimiento();
  }, { enableHighAccuracy:true, maximumAge:30000, timeout:20000 });
  return true;
}

export function prefetchUbicacion(){ iniciarSeguimiento(); }
// La tarjeta de marcaje se entera de cada lectura nueva (para decir en qué sede está); null deja de avisar
export function alUbicar(fn){ _alUbicar=fn; if(fn&&_mejor&&(Date.now()-_mejor.at)<LECTURA_VIGENTE_MS) try{ fn(_mejor.pos); }catch(_){} }

function errorGps(err){
  return new Error(err&&err.code===1?'PERMISO_DENEGADO':(err&&err.code===3?'GPS_TIMEOUT':'GPS_ERROR'));
}

// Devuelve una posición suficiente para decidir si está dentro del radio de alguna sede
function ubicacionParaMarcar(user, hoy){
  if(!navigator.geolocation) return Promise.reject(new Error('SIN_GPS'));
  if(!iniciarSeguimiento()){
    // Navegador sin watchPosition: una lectura que acepta una posición reciente
    return new Promise((res,rej)=>navigator.geolocation.getCurrentPosition(res,e=>rej(errorGps(e)),{enableHighAccuracy:true,timeout:ESPERA_MAX_MS,maximumAge:30000}));
  }
  const inicio=Date.now();
  return new Promise((resolve,reject)=>{
    let listo=false, timer=null;
    const fin=(fn,v)=>{ if(listo) return; listo=true; clearInterval(timer); _avisar=_avisar.filter(f=>f!==revisar); fn(v); };
    const revisar=()=>{
      const espera=Date.now()-inicio;
      if(_errGps&&_errGps.code===1) return fin(reject,errorGps(_errGps));
      const c=_mejor&&(Date.now()-_mejor.at)<LECTURA_VIGENTE_MS?_mejor.pos:null;
      if(c){
        const {dentro,cercana}=ubicarSede(user,hoy,c.coords.latitude,c.coords.longitude);
        const precisa=c.coords.accuracy<=Math.max(60,cercana?.radio||100);
        // Dentro de una sede, o lectura precisa (para bien o para mal), o ya se esperó lo razonable
        if(dentro||precisa||espera>=ESPERA_AFINAR_MS) return fin(resolve,c);
      }
      if(espera>=ESPERA_MAX_MS) return fin(reject,_errGps?errorGps(_errGps):new Error('GPS_TIMEOUT'));
    };
    _avisar.push(revisar);
    timer=setInterval(revisar,500);
    revisar();
  });
}

// ── Marcar entrada o salida ──
// ── Vínculo de dispositivo ──────────────────────────────
// Genera/recupera un identificador único para este celular, guardado localmente.
function obtenerDispositivoId(){
  let id=localStorage.getItem('innova_device_id');
  if(!id){
    id=(crypto?.randomUUID)?crypto.randomUUID():('dev-'+Date.now()+'-'+Math.random().toString(36).slice(2));
    localStorage.setItem('innova_device_id',id);
  }
  return id;
}

// tipo: 'entrada' | 'salida'
// opciones (valores o promesas): asueto (true si hoy es asueto: la marca se guarda pero no se evalúa, igual que un
// domingo) y fechaMal (la fecha de hoy según el servidor si la del celular no coincide, o '')
// Lanza errores con código: SIN_SEDE, FECHA_CELULAR, DISPOSITIVO_NO_COINCIDE, SIN_GPS, PERMISO_DENEGADO, GPS_TIMEOUT, GPS_ERROR, FUERA_DE_RANGO, YA_MARCADO
export async function marcarAsistencia(db, fns, user, tipo, hoy, {asueto=false, fechaMal=''}={}){
  const {ref,get,set,update}=fns;
  const sede=sedeEfectiva(user, hoy);
  if(!sede){ const e=new Error('Sin sede asignada'); e.code='SIN_SEDE'; throw e; }

  const deviceId=obtenerDispositivoId();
  const path=`marcajes/${user.id}/${hoy}`;

  // Estas tres operaciones no dependen entre sí, así que se disparan juntas
  // en vez de esperarlas una por una — el GPS (lo que más tarda) se solapa
  // con las lecturas de Firebase en vez de empezar después de ellas.
  let dispSnap, snap, pos, fechaReal, esAsueto, horarios;
  try{
    [dispSnap, snap, pos, fechaReal, esAsueto, horarios]=await Promise.all([
      get(ref(db,`users/${user.id}/dispositivoId`)),
      get(ref(db,path)),
      ubicacionParaMarcar(user, hoy),
      fechaMal, asueto,
      get(ref(db,`users/${user.id}/horarios`)).then(s=>s.val()).catch(()=>user.horarios),   // su horario de ahora: se lo pudieron cambiar con la app abierta
    ]);
  }catch(err){
    if(err instanceof Error && ['PERMISO_DENEGADO','GPS_TIMEOUT','GPS_ERROR','SIN_GPS'].includes(err.message)){
      const e=new Error('No se pudo obtener tu ubicación'); e.code=err.message; throw e;
    }
    throw err;
  }

  // La marca se guarda en el día de hoy. Si el celular tiene otra fecha (mal puesta o cambiada a propósito), la marca
  // caería en un día que no es: se pide corregirla
  if(fechaReal){ const e=new Error('La fecha de tu celular no es la de hoy'); e.code='FECHA_CELULAR'; e.fecha=fechaReal; throw e; }

  // Verificar vínculo de dispositivo — evita que alguien marque desde otro celular en tu nombre
  const dispositivoRegistrado=dispSnap.exists()?dispSnap.val():null;
  if(!dispositivoRegistrado){
    // Primera vez que esta cuenta marca — queda vinculada a este dispositivo
    await set(ref(db,`users/${user.id}/dispositivoId`),deviceId);
  } else if(dispositivoRegistrado!==deviceId){
    const e=new Error('Esta cuenta ya está vinculada a otro celular. Contacta a Madelyn para reactivarla.');
    e.code='DISPOSITIVO_NO_COINCIDE'; throw e;
  }

  const {dentro,cercana}=ubicarSede(user,hoy,pos.coords.latitude,pos.coords.longitude);
  if(!dentro){
    const dist=cercana?cercana.dist:Infinity, lejos=cercana||sede;
    let msg=`Estás a ${Math.round(dist)}m de ${lejos.nombre} — debes estar a menos de ${lejos.radio}m.`;
    if(dist>500){
      msg+=' Si estás físicamente en el lugar, tu celular puede estar dando una ubicación imprecisa. En iPhone: Configuración → Privacidad y seguridad → Localización → busca esta app → activa "Ubicación exacta".';
    }
    const e=new Error(msg); e.code='FUERA_DE_RANGO'; e.distancia=Math.round(dist); e.sede=lejos.nombre; e.radio=lejos.radio; throw e;
  }

  const existente=snap.exists()?snap.val():{};
  if(existente[tipo]){ const e=new Error('Ya marcaste tu '+tipo+' hoy'); e.code='YA_MARCADO'; throw e; }

  // Escribir con marca de tiempo del servidor — el celular no puede alterar esto
  await set(ref(db,`${path}/${tipo}`),{
    ts:{ '.sv':'timestamp' },
    lat:pos.coords.latitude,
    lng:pos.coords.longitude,
    precision:Math.round(pos.coords.accuracy||0),
    sedeUsada:dentro.key
  });

  // Releer para obtener la hora real que asignó el servidor
  const releido=await get(ref(db,`${path}/${tipo}`));
  const datos=releido.val();
  const horaStr=horaSV(datos.ts);
  const {estado,minDiff}=esAsueto?{estado:'normal',minDiff:0}:calcularEstado(tipo,horaStr,hoy,horarios);

  // Se guarda contra el horario de siempre: si la oficina quita después la salida temprana de ese día, la marca vuelve sola a como era
  await update(ref(db,`${path}/${tipo}`),{ horaStr, ...(esAsueto?{estado,minDiff}:calcularEstado(tipo,horaStr,hoy,horarios,horarioDeSiempre(hoy,horarios))) });
  detenerSeguimiento(); // ya marcó: no hace falta seguir usando el GPS

  return { estado, horaStr, minDiff, sede:dentro.nombre, tipo };
}

// ── Obtener el marcaje del día actual para un usuario ──
export async function obtenerMarcajeDia(db, fns, uid, fecha, horarios){
  const {ref,get}=fns;
  const snap=await get(ref(db,`marcajes/${uid}/${fecha}`));
  return snap.exists()?completarDia(snap.val(),fecha,horarios):null;
}

// ── De las marcas de una persona ({fecha: {entrada, salida}}), las de un día o las de un mes (YYYY-MM) ──
export const marcasDia=(todas, fecha, horarios)=>completarDia(todas?.[fecha], fecha, horarios)||null;
export const marcasMes=(todas, mes, horarios)=>Object.entries(todas||{})
  .filter(([fecha])=>fecha.startsWith(mes))
  .map(([fecha,v])=>({...completarDia(v,fecha,horarios),fecha}))
  .sort((a,b)=>b.fecha.localeCompare(a.fecha));

// Ya no la usa la app. Se queda para quien tenga la página de antes (al publicar, por unos minutos puede llegar la página
// vieja con este archivo nuevo, y si le falta algo que pide no pasa del logo). Se puede quitar desde febrero de 2027.
export async function obtenerMarcajesMes(db, {ref,get}, uid, mes){
  return marcasMes((await get(ref(db,`marcajes/${uid}`))).val(), mes);
}

// ── Texto y color según estado y minutos de diferencia ──
// Formato corto para badges/chips en listas
// Minutos en texto corto: "45 min", "2 h", "7 h 13 min"
export function fmtMin(m){
  m=Math.max(0,Math.round(m||0));
  if(m<60) return `${m} min`;
  const h=Math.floor(m/60), r=m%60;
  return r?`${h} h ${r} min`:`${h} h`;
}

export function chipEstado(marc){
  if(!marc||!marc.estado) return {texto:'—',color:'bn'};
  if(marc.justificado) return {texto:'Justificado',color:'bn'};
  const {estado,minDiff}=marc;
  if(estado==='tarde') return {texto:`${fmtMin(minDiff)} tarde`,color:'br'};
  if(estado==='salida_temprana') return {texto:`${fmtMin(minDiff)} antes`,color:'br'};
  if(estado==='a_tiempo') return {texto:'A tiempo',color:'ba'};
  return {texto:'—',color:'bn'};
}

// ── Justificar (o quitar justificación de) una tardanza/salida temprana ──
// Solo debe llamarse desde la UI de admin (el permiso se controla ahí, no aquí).
// datos: { por:uid, nombre, nota } para marcar, o null para quitar la justificación.
export async function justificarMarcaje(db, fns, uid, fecha, tipo, datos){
  const {ref,update}=fns;
  const justificado = datos ? { ...datos, ts:{ '.sv':'timestamp' } } : null;
  await update(ref(db,`marcajes/${uid}/${fecha}/${tipo}`), { justificado });
}

// Frase completa para el mensaje de confirmación al marcar
export function mensajeMarcaje(tipo, estado, minDiff){
  const dur=minDiff<60?`${minDiff} minuto${minDiff===1?'':'s'}`:fmtMin(minDiff);
  if(estado==='tarde') return `Entraste ${dur} tarde`;
  if(estado==='salida_temprana') return `Saliste ${dur} antes de tu hora de salida`;
  if(estado==='a_tiempo') return tipo==='entrada' ? 'Entraste a tiempo' : 'Cumpliste tu jornada completa';
  return tipo==='entrada' ? 'Entrada registrada' : 'Salida registrada';
}

// Mantenido por compatibilidad — mapea estado a texto/color sin minutos (fallback)
export const ESTADO_LABELS={
  a_tiempo:{texto:'A tiempo',color:'ba'},
  tarde:{texto:'Tarde',color:'br'},
  salida_temprana:{texto:'Salida temprana',color:'br'},
  normal:{texto:'—',color:'bn'}
};

export const NOMBRE_SEDES = Object.fromEntries(Object.entries(SEDES).map(([k,v])=>[k,v.nombre]));
