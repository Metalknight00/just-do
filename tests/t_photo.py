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
    b.ev("document.querySelector('#plan-view [data-act=\"mode\"][data-v=\"plan\"]')"
         ".click();true")
    b.wait(0.5)
    # emploi du temps comme sur un vrai logiciel de lycee : cases colorees avec
    # la matiere, le professeur (inventes) et la salle ; heures a gauche
    b.ev("""(function(){
      var W=1400,H=1000,c=document.createElement('canvas');c.width=W;c.height=H;
      var g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,W,H);
      var x0=150,cw=245,y0=90,rh=95,i,h;g.textBaseline='middle';
      g.fillStyle='#000';g.font='24px Arial';
      ['lundi','mardi','mercredi','jeudi','vendredi'].forEach(function(d,k){
        g.fillText(d,x0+k*cw+70,50);});
      g.font='20px Arial';
      for(h=0;h<10;h++) g.fillText((8+h)+'h00',25,y0+h*rh);
      g.strokeStyle='#bbb';g.lineWidth=1;
      function trait(x,y,x2,y2){g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();}
      for(i=0;i<=5;i++) trait(x0+i*cw,20,x0+i*cw,H-20);
      for(h=0;h<10;h++) trait(x0,y0+h*rh,x0+5*cw,y0+h*rh);
      [[0,0,2,'MATHS','#cfe3ff','M. DURAND','B12'],[0,3,1,'ANGLAIS','#ffe0c4','Mme LEROY','C04'],
       [1,1,2,'FRANCAIS','#d8f5d0','M. PETIT','A21'],[2,0,1,'SVT','#f6d0f0','Mme MOREL','L02'],
       [3,2,2,'HISTOIRE','#fff3b0','M. GARNIER','B07'],[4,5,2,'PHYSIQUE','#d0f0f0','Mme FAURE','L05']
      ].forEach(function(k){var x=x0+k[0]*cw+2,y=y0+k[1]*rh+1,w=cw-4,t=k[2]*rh-2;
        g.fillStyle=k[4];g.fillRect(x,y,w,t);g.strokeStyle='#333';g.strokeRect(x,y,w,t);
        g.fillStyle='#000';g.textAlign='center';var m=x+w/2,n=y+t/2;
        g.font='bold 21px Arial';g.fillText(k[3],m,n-24);
        g.font='18px Arial';g.fillText(k[5],m,n+2);g.fillText(k[6],m,n+26);g.textAlign='left';});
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
    grille = b.until("document.querySelectorAll('#plan-view .gr-b').length>0", 8)
    vus = b.ev("Array.from(document.querySelectorAll('#plan-view .gr-b b'))"
               ".map(e=>e.innerText)")
    r.check('les cours lus sont poses dans la grille', grille and len(vus) == 6 and
            'Mathématiques' in vus, vus)
    b.shot('photo-2-grille')
    b.ev("document.querySelector('#plan-view [data-act=\"gridView\"]"
         "[data-v=\"list\"]').click();true")
    b.wait(0.4)
    subj = b.ev("Array.from(document.querySelectorAll('#plan-view "
                "[data-act=\"editClass\"]')).map(e=>e.innerText.replace(/\\n/g,' '))")
    print('  cours lus :', subj)
    voulu = ['Mathématiques 08:00 – 10:00', 'Anglais 11:00 – 12:00',
             'Français 09:00 – 11:00', 'SVT 08:00 – 09:00',
             'Histoire 10:00 – 12:00', 'Physique 13:00 – 15:00']
    r.check('les 6 cours reconnus, aux bonnes heures',
            [v for v in voulu if not any(x.startswith(v) for x in subj or [])] == []
            and len(subj) == 6, subj)
    r.check('salles lues', sum(x in ' '.join(subj or []) for x in (
        'B12', 'C04', 'A21', 'B07')) >= 3, subj)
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
