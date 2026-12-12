# La barre du haut va jusqu'au bord droit de l'ecran (et jusqu'au menu a
# gauche) a toutes les largeurs d'ordinateur ; le titre reste aligne sur
# le contenu. Telephone verifie aussi.
import os
import sys
from cdp import Browser, Report
from outils import URL, block_supabase, start

TAG = os.environ.get('JUSTDO_TAG', 'local')
r = Report()
errs = []
for (w, h) in [(1280, 800), (1440, 900), (1600, 900), (1920, 1080),
               (2560, 1440), (390, 844)]:
    b = Browser(w, h)
    try:
        block_supabase(b)
        if w < 900:
            b.mobile(w, h)
        start(b, url=URL)
        b.wait(0.2)
        for view in ('home', 'plan', 'meth'):
            b.ev("setView(%r);true" % view)
            b.wait(0.5)
            m = b.ev("""(function(){
              var t=document.querySelector('.topbar').getBoundingClientRect();
              var d=document.getElementById('drawer');
              var dr=d?d.getBoundingClientRect():null;
              var ttl=document.getElementById('page-title').getBoundingClientRect();
              var sec=document.querySelector('main > section:not(.hidden)');
              var sr=sec?sec.getBoundingClientRect():null;
              return {W:document.documentElement.clientWidth,
                left:Math.round(t.left), right:Math.round(t.right),
                drawerRight: dr && innerWidth>=900 ? Math.round(dr.right) : 0,
                titleLeft:Math.round(ttl.left), contentLeft: sr?Math.round(sr.left):null,
                sw:document.documentElement.scrollWidth};
            })()""")
            ok = (abs(m['right'] - m['W']) <= 1 and
                  abs(m['left'] - m['drawerRight']) <= 1 and
                  m['sw'] <= m['W'] and
                  abs(m['titleLeft'] - m['contentLeft']) <= 2)
            r.check('%dx%d %-4s barre du haut bord a bord, titre aligne'
                    % (w, h, view), ok, m)
        b.ev("setView('home');true")
        b.wait(0.4)
        if w == 1920:
            b.shot('barre-%s-1920' % TAG)
        errs += b.errors
    finally:
        b.close()
b2 = Browser(400, 200)
b2.errors = errs
n = r.end(b2)
b2.close()
sys.exit(1 if n else 0)
