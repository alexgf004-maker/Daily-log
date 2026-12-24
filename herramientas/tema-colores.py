# Genera los colores de los temas (Halloween, Día de los Muertos, Pre-Navidad y Año Nuevo) a partir de css/styles.css.
# Día de los Muertos es más sencillo: solo cambia los azules (a rosa mexicano, y los degradados de
# ciruela a cempasúchil); no toca los colores de estado.
# Busca cada regla que usa los azules de la app (y los colores de estado: verde, rojo, ámbar y
# morado) y escribe su versión en tonos del tema: azul → rojo sangre/negro, verde → verde veneno,
# rojo → sangre, ámbar → calabaza, morado → morado bruja. En degradados, el primer tono sale de la
# oscuridad para que los bloques de color no se vean planos sobre la noche.
# Escribe
# entre las marcas AUTO-COLORES de css/temas/halloween.css y css/temas/muertos.css. Correr después de cambiar styles.css:
#   python3 herramientas/tema-colores.py
# Se usa :where(.tema-halloween) para no subir la especificidad: así las reglas más
# específicas de la app (p. ej. .pd-av.v morado) y las hechas a mano del tema siguen ganando.
import re,sys,os
# SOLO=ano (u otro: halloween, muertos, pre) escribe solo ese bloque. OJO: el bloque AUTO-COLORES-NAVIDAD (Pre)
# tiene reglas hechas a mano adentro (marcaje «Bola de nieve», ventana empañada…); correrlo completo las borra.
SOLO=os.environ.get('SOLO','')
def toca_escribir(k): return not SOLO or SOLO==k
RAIZ=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
css=open(os.path.join(RAIZ,'css/styles.css')).read()
css=re.sub(r'/\*.*?\*/','',css,flags=re.S)
# parse into (prelude, body) with nesting
def parse(s,i=0):
    out=[]; buf=''
    while i<len(s):
        c=s[i]
        if c=='{':
            pre=buf.strip(); buf=''
            if pre.startswith('@media') or pre.startswith('@supports'):
                kids,i=parse(s,i+1); out.append((pre,kids))
            else:
                j=i+1; depth=1
                while depth:
                    if s[j]=='{': depth+=1
                    elif s[j]=='}': depth-=1
                    j+=1
                out.append((pre,s[i+1:j-1])); i=j; continue
        elif c=='}':
            return out,i+1
        else: buf+=c
        i+=1
    return out,i
tree,_=parse(css)
AZ=re.compile(r'#(2563eb|1d4ed8|3b82f6|60a5fa|93c5fd|bfdbfe|dbeafe|eff6ff|1e3a5f|1e40af|1e3a8a|081428|12284a)\b|rgba\(\s*37\s*,\s*99\s*,\s*235',re.I)
PLANO={'2563eb':'#b91c1c','1d4ed8':'#991b1b','3b82f6':'#dc2626','60a5fa':'#f87171','93c5fd':'#fca5a5','bfdbfe':'#fecaca','dbeafe':'#fee2e2','eff6ff':'#fef2f2','1e3a5f':'#450a0a','1e40af':'#7f1d1d','1e3a8a':'#7f1d1d','081428':'#0b0306','12284a':'#1a0509'}
GRAD={'1e3a5f':'#050307','2563eb':'#3b0a10','1d4ed8':'#2a070b','3b82f6':'#5c0d14','1e40af':'#1a0509','1e3a8a':'#1a0509','60a5fa':'#7f1d1d','081428':'#050307','12284a':'#1a0509'}
# colores que son dato (calendario / leyendas): oscuro, no rojo, para no confundir con "tarde"
DATO=re.compile(r'rg-cd\.ok|rg-cal-ley i\.ok|dot\.b\b')
# Colores de estado: mismo significado (verde bien, rojo mal, ámbar atención, morado ausencia),
# en la paleta de Halloween
EST_PLANO={
 '10b981':'#3a9d23','059669':'#2f7f1b','047857':'#26661a','065f46':'#1d4f15','34d399':'#6cc24a','6ee7b7':'#9ad77c',
 'a7f3d0':'#c9ecb3','d1fae5':'#ddf5cc','ecfdf5':'#f1fbea',
 'ef4444':'#c81e1e','dc2626':'#a31515','f87171':'#e05252',
 'f59e0b':'#e8650c','d97706':'#c2510a','b45309':'#9a3d08','92400e':'#7a2e06','a16207':'#8a3a07','fbbf24':'#f28c28',
 'fcd34d':'#f7ae5e','fde68a':'#fbd0a3','fef3c7':'#fde4cc','fffbeb':'#fff5ea',
 '8b5cf6':'#8040c0','7c3aed':'#6d2fb0','6d28d9':'#5a2396','a78bfa':'#a874d9','ddd6fe':'#e6d3f7','ede9fe':'#efe3fa','f5f3ff':'#f7f0fd'}
EST_GRAD={'059669':'#10240a','047857':'#10240a','10b981':'#3a9d23','dc2626':'#3b0609','b91c1c':'#3b0609','991b1b':'#2a0406','ef4444':'#b31b1b',
 'd97706':'#3b1503','b45309':'#2b0e02','f59e0b':'#d4590a','6d28d9':'#1f0a33','7c3aed':'#2a0d45','8b5cf6':'#6b2fa8'}
ES=re.compile(r'#('+'|'.join(sorted(set(EST_PLANO)|set(EST_GRAD),key=len,reverse=True))+r')\b',re.I)
TEMA='tema-halloween'; CON_ESTADOS=True; RGBA='rgba(185,28,28'; DATO_COLOR=('#3f0d12','rgba(63,13,18')
def mapear_estado(decl):
    if not CON_ESTADOS: return decl
    g='gradient' in decl
    return ES.sub(lambda m:(EST_GRAD.get(m.group(1).lower()) if g else None) or EST_PLANO.get(m.group(1).lower()) or m.group(0),decl)
def toca(t): return AZ.search(t) or (CON_ESTADOS and ES.search(t))
def mapear(decl,sel):
    decl=mapear_estado(decl)
    if DATO.search(sel): return AZ.sub(lambda m:DATO_COLOR[0] if m.group(1) else DATO_COLOR[1],decl)
    g='gradient' in decl
    def f(m):
        if not m.group(1): return RGBA
        k=m.group(1).lower()
        return (GRAD.get(k) or PLANO[k]) if g else PLANO[k]
    return AZ.sub(f,decl)
def split_decls(body):
    # split by ; not inside parentheses or quotes
    out=[];buf='';d=0;q=None
    for c in body:
        if q:
            buf+=c
            if c==q: q=None
            continue
        if c in '"\'': q=c
        elif c=='(': d+=1
        elif c==')': d-=1
        if c==';' and d==0: out.append(buf); buf=''
        else: buf+=c
    if buf.strip(): out.append(buf)
    return [x.strip() for x in out if x.strip()]
def pref(sel):
    parts=[]
    for s in re.split(r',(?![^(]*\))',sel):
        s=s.strip()
        if s.startswith(':root') or s.startswith('html'): continue
        parts.append(':where(.'+TEMA+') '+s)
    return ','.join(parts)
def emit(nodes):
    res=[]
    for pre,body in nodes:
        if isinstance(body,list):
            inner=emit(body)
            if inner: res.append(pre+'{'+''.join(inner)+'}')
            continue
        if pre.startswith('@') or not toca(body): continue
        if 'url(' in body and toca(re.sub(r'url\([^)]*\)','',body)) is None: continue
        ds=[mapear(d,pre) for d in split_decls(body) if toca(re.sub(r'url\([^)]*\)','',d)) and not d.lstrip().startswith('--')]
        if not ds: continue
        p=pref(pre)
        if not p: continue
        res.append(p+'{'+';'.join(ds)+'}')
    return res
ruta=os.path.join(RAIZ,'css/temas/halloween.css'); t=open(ruta).read()
def escribir(t,A,B,reglas):
    bloque=A+'\n'+'\n'.join(reglas)+'\n'+B
    return t[:t.index(A)]+bloque+t[t.index(B)+len(B):] if A in t else t.rstrip('\n')+'\n\n'+bloque+'\n'
reglas=emit(tree)
t=escribir(t,'/* AUTO-COLORES:INICIO (no editar a mano: herramientas/tema-colores.py) */','/* AUTO-COLORES:FIN */',reglas)
if toca_escribir('halloween'): open(ruta,'w').write(t)
ruta=os.path.join(RAIZ,'css/temas/muertos.css'); t=open(ruta).read()
# Día de los Muertos: azul → rosa mexicano; degradados de ciruela a cempasúchil
TEMA='tema-muertos'; CON_ESTADOS=False; RGBA='rgba(219,39,119'; DATO_COLOR=('#4a044e','rgba(74,4,78')
PLANO={'2563eb':'#db2777','1d4ed8':'#be185d','3b82f6':'#ec4899','60a5fa':'#f472b6','93c5fd':'#f9a8d4','bfdbfe':'#fbcfe8','dbeafe':'#fce7f3','eff6ff':'#fdf2f8','1e3a5f':'#4a044e','1e40af':'#701a75','1e3a8a':'#4a044e','081428':'#2e0530','12284a':'#4a044e'}
GRAD={'1e3a5f':'#4a044e','2563eb':'#ea580c','1d4ed8':'#c2410c','3b82f6':'#f97316','1e40af':'#701a75','1e3a8a':'#4a044e','60a5fa':'#fb923c','081428':'#2e0530','12284a':'#4a044e'}
reglas_m=emit(tree)
t=escribir(t,'/* AUTO-COLORES-MUERTOS:INICIO (no editar a mano: herramientas/tema-colores.py) */','/* AUTO-COLORES-MUERTOS:FIN */',reglas_m)
if toca_escribir('muertos'): open(ruta,'w').write(t)
# Navidad · Pre-Navidad (1–21 dic): noche de invierno y cinta roja. Los encabezados (degradados) van de
# azul noche a azul hielo; los acentos (botones, chips, pestañas) en rojo navideño. Los datos del calendario
# en azul noche, para no confundirlos con "tarde". No toca los colores de estado.
TEMA='nav-pre'; CON_ESTADOS=False; RGBA='rgba(196,21,44'; DATO_COLOR=('#0b3a6a','rgba(11,58,106')
PLANO={'2563eb':'#c4152c','1d4ed8':'#a3132a','3b82f6':'#e3263c','60a5fa':'#f26b7a','93c5fd':'#f7a8b2','bfdbfe':'#fbd0d6','dbeafe':'#fde4e7','eff6ff':'#fff4f5','1e3a5f':'#0a2d55','1e40af':'#8a0f22','1e3a8a':'#0a2d55','081428':'#031428','12284a':'#0a2d55'}
GRAD={'1e3a5f':'#031428','2563eb':'#0b3a6a','1d4ed8':'#0a2d55','3b82f6':'#155f96','1e40af':'#0a2d55','1e3a8a':'#031428','60a5fa':'#1b84c9','081428':'#031428','12284a':'#0a2d55'}
reglas_n=emit(tree)
ruta=os.path.join(RAIZ,'css/temas/navidad.css'); t=open(ruta).read()
t=escribir(t,'/* AUTO-COLORES-NAVIDAD:INICIO (no editar a mano: herramientas/tema-colores.py) */','/* AUTO-COLORES-NAVIDAD:FIN */',reglas_n)
if toca_escribir('pre'): open(ruta,'w').write(t)
# Navidad · Año Nuevo (27 dic–4 ene): sigue el login «Pólvora en la terraza». Los degradados (encabezados,
# bloques de color) van de la noche del login (azul tinta a morado); los acentos (botones, chips, pestañas,
# enlaces) en el naranja-rojo de «Ingresar». Los datos del calendario en azul tinta (no morado: ese es
# «Ausencia»). No toca los colores de estado.
TEMA='nav-ano'; CON_ESTADOS=False; RGBA='rgba(232,67,58'; DATO_COLOR=('#24305e','rgba(36,48,94')
PLANO={'2563eb':'#dc4a26','1d4ed8':'#c2410c','3b82f6':'#f0642e','60a5fa':'#ff9a5c','93c5fd':'#ffc29a','bfdbfe':'#ffd9c0','dbeafe':'#ffe9da','eff6ff':'#fff5ee','1e3a5f':'#2b1a55','1e40af':'#9a3412','1e3a8a':'#2b1a55','081428':'#07061c','12284a':'#14113a'}
GRAD={'1e3a5f':'#07061c','2563eb':'#3a1f6b','1d4ed8':'#2b1a55','3b82f6':'#5a2a7a','1e40af':'#14113a','1e3a8a':'#07061c','60a5fa':'#7a3a8a','081428':'#07061c','12284a':'#14113a'}
reglas_a=emit(tree)
t=open(ruta).read()
t=escribir(t,'/* AUTO-COLORES-ANO:INICIO (no editar a mano: herramientas/tema-colores.py) */','/* AUTO-COLORES-ANO:FIN */',reglas_a)
if toca_escribir('ano'): open(ruta,'w').write(t)
print(f'{len(reglas)} reglas de Halloween (css/temas/halloween.css), {len(reglas_m)} del Día de los Muertos (css/temas/muertos.css), {len(reglas_n)} de la Pre-Navidad y {len(reglas_a)} de Año Nuevo (css/temas/navidad.css)')
