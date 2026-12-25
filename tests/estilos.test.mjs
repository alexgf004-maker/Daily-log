// Reglas de estilo que vuelven lenta la app sin que se note a simple vista
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const raiz=new URL('../',import.meta.url), leer=f=>fs.readFileSync(new URL(f,raiz),'utf8');
const hojas=['css/styles.css','css/navidad-mascota.css',...fs.readdirSync(new URL('css/temas/',raiz)).filter(f=>f.endsWith('.css')).map(f=>'css/temas/'+f)];

test('ninguna regla vigila la página completa con :has() en html o body',()=>{
  // Con una sola, el navegador revisa los estilos de todo cada vez que algo cambia (cada toque costaba el doble)
  for(const f of hojas){
    const css=leer(f).replace(/\/\*[\s\S]*?\*\//g,'');
    const malas=css.match(/(?:^|[\s,}])(?:html|body)(?:[.#:[][^\s{,]*)?:(?:has\(|not\(:has\()[^{]*/g);
    assert.equal(malas,null,`${f}: ${malas?.[0]}`);
  }
});

test('la pantalla en que se está queda anotada en el body, desde el logo',()=>{
  const html=leer('index.html');
  assert.match(html,/<body data-pantalla="bootScreen">/);
  assert.match(html,/nueva\.classList\.add\('active'\); document\.body\.dataset\.pantalla=id;/);
  assert.equal(html.match(/s\.classList\.remove\('active'\)/g).length,1,'solo screen() cambia de pantalla');
});
