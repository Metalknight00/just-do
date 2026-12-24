# Nouveautes de la v1.8.0 hors du Planifier : plusieurs sports le meme jour,
# fete de la serie a la premiere action du jour, sonneries du Pomodoro (sons
# integres et musique de l'appareil), export en image (suivi et journee).
import base64
import json
import os
import struct
import sys
from cdp import Browser, Report, SHOTS
from outils import J, block_supabase, click, fill, has, plan, start, text

b = Browser(1280, 900)
r = Report()

# telechargements : l'image est gardee dans window.__img au lieu d'aller dans
# un dossier
TELE = r"""
(function () {
  var vrai = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!this.download) return vrai.call(this);
    var nom = this.download;
    fetch(this.href).then(function (r) { return r.blob(); }).then(function (bl) {
      var f = new FileReader();
      f.onload = function () { window.__img = { nom: nom, data: f.result }; };
      f.readAsDataURL(bl);
    });
  };
})();
"""


def image(nom):
    """Image exportee : [nom du fichier, largeur, hauteur], gardee a part."""
    if not b.until("!!window.__img", 8):
        return None
    im = b.ev("window.__img")
    b.ev("window.__img=null;true")
    brut = base64.b64decode(im['data'].split(',', 1)[1])
    with open(os.path.join(SHOTS, nom + '.png'), 'wb') as f:
        f.write(brut)
    ok = brut[:8] == b'\x89PNG\r\n\x1a\n'
    return [im['nom']] + (list(struct.unpack('>II', brut[16:24])) if ok else [])


try:
    block_supabase(b)
    b.call('Page.addScriptToEvaluateOnNewDocument', {'source': TELE})
    start(b, extra="localStorage.setItem('justdo-voeu',JSON.stringify("
          "{text:'Avoir mon bac',at:Date.now()}));"
          "localStorage.removeItem('justdo-fete')")

    print('[Plusieurs sports le meme jour]')
    b.ev("setView('gym');true")
    b.wait(0.5)
    click(b, '#fab')
    b.wait(0.3)
    r.check('fenetre : « Tu peux en choisir plusieurs »',
            'plusieurs' in text(b, '#e-cats'), text(b, '#e-cats'))
    ids = b.ev("Array.from(document.querySelectorAll('#e-cats [data-c]'))"
               ".map(function(e){return e.dataset.c;})")
    click(b, '#e-cats [data-c="%s"]' % ids[0])
    r.check('il reste toujours une activite cochee', b.ev(
        "document.querySelectorAll('#e-cats .chip.on').length") == 1)
    click(b, '#e-cats [data-c="%s"]' % ids[3])
    click(b, '#e-cats [data-c="%s"]' % ids[1])
    b.shot('v180-1-sports')
    r.check('pas encore de fete', not has(b, '#fete-ov'))
    click(b, '#e-save')
    ent = b.ev("(function(){var d=data.gym,k=Object.keys(d)[0];return d[k];})()")
    r.check('3 activites enregistrees, la premiere pour les anciennes versions',
            ent.get('cats') == [ids[0], ids[1], ids[3]] and
            ent.get('cat') == ids[0], ent)

    print('[La fete : premiere action du jour]')
    ok = b.until("!!document.querySelector('#fete-ov.show')", 4)
    b.wait(0.9)
    tx = text(b, '#fete-ov')
    r.check('la serie est fetee', ok and '1' in tx, tx)
    r.check('avec le voeu', 'Avoir mon bac' in tx, tx)
    b.shot('v180-2-fete')
    b.key('Escape', 'Escape', 27)
    r.check('Echap la ferme', b.until("!document.getElementById('fete-ov')", 3))
    r.check('3 seances comptees ce jour-la', '3' in text(b, '#stats'),
            text(b, '#stats')[:120])
    b.ev("setView('sleep');true")
    b.wait(0.3)
    click(b, '#fab')
    b.wait(0.2)
    click(b, '#e-save')
    b.wait(1.2)
    r.check('deuxieme action du jour : pas de nouvelle fete',
            not has(b, '#fete-ov'))

    print('[Exporter mes resultats]')
    b.ev("setView('gym');true")
    b.wait(0.4)
    r.check('bouton « Partager »', text(b, '#export-btn') == 'Partager',
            text(b, '#export-btn'))
    click(b, '#export-btn')
    im = image('v180-3-export-suivi')
    r.check('image PNG 1080 x 1440', im and im[0].endswith('.png') and
            im[1:] == [1080, 1440], im)
    b.ev("setView('plan');true")
    b.wait(0.4)
    click(b, '#plan-view [data-act="mode"][data-v="list"]')
    b.wait(0.3)
    for t in ('Exercices de maths', 'Un titre vraiment tres long pour verifier '
              'que rien ne deborde du cadre', '<b>Chimie</b> & SVT'):
        fill(b, '#plan-view .pl-quick input[name="q"]', t)
        b.ev("document.querySelector('#plan-view .pl-quick').requestSubmit();true")
        b.wait(0.2)
    click(b, '#plan-view [data-act="lTop"]')
    b.wait(0.2)
    click(b, '#plan-view [data-act="lTick"]')
    b.wait(0.2)
    click(b, '#plan-view [data-act="export"]')
    im = image('v180-4-export-journee')
    r.check('ma journee en image', im and im[1:] == [1080, 1440], im)

    print('[Sonneries du Pomodoro]')
    b.ev("setView('pomo');true")
    b.wait(0.4)
    click(b, '#p-cfg-btn')
    b.wait(0.3)
    n = b.ev("[document.querySelectorAll('#ps-sndF option').length,"
             "document.querySelectorAll('#ps-sndB option').length]")
    r.check('un choix pour la fin du focus et un pour la pause',
            n and n[0] == n[1] and n[0] >= 8, n)
    b.shot('v180-5-sonneries')
    b.ev("(function(){var s=document.querySelector('#ps-sndB');s.value='bol';"
         "s.dispatchEvent(new Event('change',{bubbles:true}));return true;})()")
    # une musique de l'appareil : une seconde de son, en WAV
    b.ev("""(async function(){
      var sr=8000,n=sr,ab=new ArrayBuffer(44+n*2),v=new DataView(ab);
      var s=function(o,t){for(var i=0;i<t.length;i++) v.setUint8(o+i,t.charCodeAt(i));};
      s(0,'RIFF');v.setUint32(4,36+n*2,true);s(8,'WAVEfmt ');v.setUint32(16,16,true);
      v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);
      v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);
      s(36,'data');v.setUint32(40,n*2,true);
      for(var i=0;i<n;i++) v.setInt16(44+i*2,Math.sin(i/6)*20000,true);
      var f=document.querySelector('#ps-file');f.click=function(){};
      var sel=document.querySelector('#ps-sndF');sel.value='mine';
      sel.dispatchEvent(new Event('change',{bubbles:true}));
      var dt=new DataTransfer();
      dt.items.add(new File([ab],'ma musique.wav',{type:'audio/wav'}));
      f.files=dt.files;f.dispatchEvent(new Event('change',{bubbles:true}));
      return true;})()""")
    ok = b.until("window.JustDoSons.name('focus')==='ma musique.wav'", 8)
    b.wait(0.2)
    r.check('musique de l\'appareil ajoutee', ok and 'ma musique.wav' in b.ev(
        "document.querySelector('#ps-sndF option[value=\"mine\"]').textContent"))
    r.check('dit que la musique reste sur l\'appareil', b.ev(
        "!document.querySelector('#ps-snd-note').hidden && "
        "document.querySelector('#ps-snd-note').textContent.length>20"),
        b.ev("document.querySelector('#ps-snd-note').textContent"))
    b.ev("""(function(){var f=document.querySelector('#ps-file');f.click=function(){};
      document.querySelector('#ps-chgF').click();var dt=new DataTransfer();
      dt.items.add(new File([new Uint8Array(26*1024*1024)],'gros.mp3',{type:'audio/mpeg'}));
      f.files=dt.files;f.dispatchEvent(new Event('change',{bubbles:true}));return true;})()""")
    b.wait(0.6)
    r.check('fichier trop gros : refuse, l\'ancien reste', b.ev(
        "window.JustDoSons.name('focus')") == 'ma musique.wav' and
        '25' in b.ev("document.querySelector('#ps-snd-note').textContent"),
        b.ev("document.querySelector('#ps-snd-note').textContent"))
    click(b, '#p-dlg-ok')
    b.wait(0.3)
    cf = b.ev("JSON.parse(localStorage.getItem('justdo-pomo-settings')||'{}')")
    r.check('choix enregistres', cf.get('sndF') == 'mine' and
            cf.get('sndB') == 'bol', cf)
    # le minuteur finit 7 s apres le depart de la page : elle a le temps de
    # se recharger, meme quand l'ordinateur est occupe
    b.ev("(function(){var s=JSON.parse(localStorage.getItem('justdo-pomo-state')||'{}');"
         "addEventListener('pagehide',function(){"
         "Object.assign(s,{mode:'focus',run:true,rem:7,endAt:Date.now()+7000});"
         "localStorage.setItem('justdo-pomo-state',JSON.stringify(s));});return true;})()")
    b.reload()
    b.ev("(function(){window.__joue=[];var p=window.JustDoSons.play;"
         "window.JustDoSons.play=function(a,c){window.__joue.push([a,c]);"
         "return p.apply(this,arguments);};return true;})()")
    ok = b.until("window.__joue && window.__joue.length>0", 14)
    r.check('fin du focus : c\'est ta musique qui est jouee', ok and
            b.ev("window.__joue[0]") == ['focus', 'mine'], b.ev("window.__joue"))
    r.check('la musique est toujours la apres rechargement', b.until(
        "window.JustDoSons.name('focus')==='ma musique.wav'", 4))
    st = b.ev("JSON.parse(localStorage.getItem('justdo-pomo-stats')||'{}')")
    r.check('le Pomodoro compte pour cet appareil', st.get('sessions') == 1 and
            st.get('v') == 2 and len(st.get('dev') or {}) == 1, st)
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
