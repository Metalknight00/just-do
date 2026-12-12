# @reseau
# Emploi du temps en photo : une image est dessinee dans la page, puis lue
# par Tesseract.js (telecharge depuis jsDelivr). L'image ne quitte jamais
# l'appareil : seul jsDelivr doit etre contacte.
import sys
import time
from cdp import Browser, Report
from outils import block_supabase, start

b = Browser(1280, 900)
r = Report()
try:
    block_supabase(b)
    start(b)
    b.ev("document.getElementById('nav-plan').click();true")
    b.wait(0.6)
    b.ev("""(function(){
      var W=1400,H=900,c=document.createElement('canvas');c.width=W;c.height=H;
      var g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,W,H);
      var days=['LUNDI','MARDI','MERCREDI','JEUDI','VENDREDI'];
      var x0=150,cw=250,y0=90,rh=100;
      g.fillStyle='#000';g.font='bold 30px Arial';g.textBaseline='middle';
      days.forEach(function(d,i){g.fillText(d,x0+i*cw+30,50);});
      var hours=['08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00'];
      g.font='26px Arial';
      hours.forEach(function(h,i){g.fillText(h,25,y0+i*rh);});
      g.strokeStyle='#888';g.lineWidth=2;
      for(var i=0;i<=5;i++){g.beginPath();g.moveTo(x0+i*cw,20);g.lineTo(x0+i*cw,H-20);g.stroke();}
      var cl=[[0,0,2,'MATHS','#cfe3ff'],[0,3,1,'ANGLAIS','#ffe0c4'],
              [1,1,2,'FRANCAIS','#d8f5d0'],[2,0,1,'SVT','#f6d0f0'],
              [3,2,2,'HISTOIRE','#fff3b0'],[4,5,2,'PHYSIQUE','#d0f0f0']];
      cl.forEach(function(k){var x=x0+k[0]*cw+6,y=y0+k[1]*rh,h=k[2]*rh;
        g.fillStyle=k[4];g.fillRect(x,y,cw-12,h);g.strokeStyle='#333';
        g.strokeRect(x,y,cw-12,h);g.fillStyle='#000';g.font='bold 30px Arial';
        g.fillText(k[3],x+20,y+h/2);});
      window.__edt=c.toDataURL('image/png');
      return true;})()""")
    b.ev("""(function(){
      fetch(window.__edt).then(function(r){return r.blob();}).then(function(bl){
        var inp=document.querySelector('#plan-view input[data-in="photo"]');
        var dt=new DataTransfer();
        dt.items.add(new File([bl],'edt.png',{type:'image/png'}));
        inp.files=dt.files;
        inp.dispatchEvent(new Event('change',{bubbles:true}));
      });return true;})()""")
    r.check('ecran de lecture affiche', b.until(
        "!!document.querySelector('#plan-view .pl-sc-scan')", 5))
    b.wait(2.0)
    b.shot('photo-1-lecture')
    t0 = time.time()
    end = b.until("!document.querySelector('#plan-view .pl-sc-scan') || "
                  "!!document.querySelector('#plan-view .pl-sc-scan .pl-scan-err, "
                  "#plan-view .pl-err')", 150)
    took = round(time.time() - t0)
    st = b.ev("(function(){var w=document.querySelector('#plan-view .pl-wrap');"
              "return w?w.className:'';})()")
    txt = b.ev("document.getElementById('plan-view').innerText")
    r.check('lecteur telecharge et lecture terminee', end,
            '%ss, ecran: %s' % (took, st))
    r.check('lecture reussie -> verification des cours',
            'pl-sc-review' in st, txt[:160].replace('\n', ' | '))
    subj = b.ev("Array.from(document.querySelectorAll('#plan-view "
                "[data-act=\"editClass\"]')).map(e=>e.innerText.replace(/\\n/g,' '))")
    print('  cours lus :', subj)
    r.check('cours reconnus', bool(subj) and len(subj) >= 3, len(subj or []))
    b.wait(0.5)
    b.shot('photo-2-verification')
    cdn = b.ev("performance.getEntriesByType('resource').map(e=>e.name)"
               ".filter(n=>!n.startsWith(location.origin))"
               ".map(n=>new URL(n).host)")
    r.check('seul jsDelivr contacte (image jamais envoyee)',
            set(cdn) <= {'cdn.jsdelivr.net'}, sorted(set(cdn)))
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
