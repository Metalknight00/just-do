# Pilote Chrome minimal (bibliotheque standard Python uniquement) pour
# tester Just do dans un Chrome sans fenetre, avec un profil jetable.
# Utilise par les scenarios de ce dossier (voir README.md).
import atexit
import base64, json, os, shutil, socket, struct, subprocess, tempfile, time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(HERE, 'captures')
os.makedirs(SHOTS, exist_ok=True)


def find_chrome():
    cands = [os.environ.get('CHROME', '')]
    for base in (os.environ.get('PROGRAMFILES', r'C:\Program Files'),
                 os.environ.get('PROGRAMFILES(X86)', r'C:\Program Files (x86)'),
                 os.path.join(os.environ.get('LOCALAPPDATA', ''))):
        cands.append(os.path.join(base, 'Google', 'Chrome', 'Application',
                                  'chrome.exe'))
        cands.append(os.path.join(base, 'Microsoft', 'Edge', 'Application',
                                  'msedge.exe'))
    cands += ['/usr/bin/google-chrome', '/usr/bin/chromium',
              '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    for c in cands:
        if c and os.path.exists(c):
            return c
    raise RuntimeError('Chrome introuvable : indique son chemin dans la '
                       'variable CHROME')


CHROME = find_chrome()


class WS:
    def __init__(self, url, timeout=60):
        rest = url[len('ws://'):]
        hostport, path = rest.split('/', 1)
        host, port = hostport.rsplit(':', 1)
        self.s = socket.create_connection((host, int(port)), timeout=timeout)
        key = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall((
            'GET /' + path + ' HTTP/1.1\r\nHost: ' + hostport + '\r\n'
            'Upgrade: websocket\r\nConnection: Upgrade\r\n'
            'Sec-WebSocket-Key: ' + key + '\r\n'
            'Sec-WebSocket-Version: 13\r\n\r\n').encode())
        head = b''
        while b'\r\n\r\n' not in head:
            c = self.s.recv(1)
            if not c:
                raise EOFError('handshake')
            head += c
        if b' 101 ' not in head.split(b'\r\n', 1)[0]:
            raise RuntimeError(head.decode(errors='replace'))
        self.buf = bytearray()

    def send(self, text):
        data = text.encode()
        n = len(data)
        h = bytearray([0x81])
        if n < 126:
            h.append(0x80 | n)
        elif n < 65536:
            h.append(0x80 | 126)
            h += struct.pack('>H', n)
        else:
            h.append(0x80 | 127)
            h += struct.pack('>Q', n)
        mask = os.urandom(4)
        h += mask
        m = (mask * (n // 4 + 1))[:n]
        body = (int.from_bytes(data, 'big') ^ int.from_bytes(m, 'big')
                ).to_bytes(n, 'big') if n else b''
        self.s.sendall(bytes(h) + body)

    def _need(self, n):
        while len(self.buf) < n:
            c = self.s.recv(1 << 20)
            if not c:
                raise EOFError('closed')
            self.buf += c
        out = bytes(self.buf[:n])
        del self.buf[:n]
        return out

    def recv(self):
        parts = []
        while True:
            b1, b2 = self._need(2)
            op = b1 & 0x0F
            n = b2 & 0x7F
            if n == 126:
                n = struct.unpack('>H', self._need(2))[0]
            elif n == 127:
                n = struct.unpack('>Q', self._need(8))[0]
            if b2 & 0x80:
                self._need(4)
            p = self._need(n)
            if op == 0x8:
                raise EOFError('close frame')
            if op in (0x9, 0xA):
                continue
            parts.append(p)
            if b1 & 0x80:
                return b''.join(parts).decode('utf-8', errors='replace')


class Browser:
    def __init__(self, w=1280, h=900, profile=None, extra=()):
        self.tmp = profile is None
        self.profile = profile or tempfile.mkdtemp(prefix='justdo-prof-')
        os.makedirs(self.profile, exist_ok=True)
        pf = os.path.join(self.profile, 'DevToolsActivePort')
        if os.path.exists(pf):
            os.remove(pf)
        self.proc = subprocess.Popen([
            CHROME, '--headless=new', '--remote-debugging-port=0',
            '--user-data-dir=' + self.profile, '--no-first-run',
            '--no-default-browser-check', '--disable-extensions',
            '--disable-background-networking', '--disable-component-update',
            '--disable-sync', '--mute-audio',
            '--window-size=%d,%d' % (w, h)] + list(extra) + ['about:blank'],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        port = None
        for _ in range(200):
            try:
                txt = open(pf).read().split()
                if txt:
                    port = int(txt[0])
                    break
            except OSError:
                pass
            time.sleep(0.1)
        if not port:
            raise RuntimeError('no devtools port')
        pages = []
        for _ in range(50):
            ts = json.load(urllib.request.urlopen(
                'http://127.0.0.1:%d/json' % port))
            pages = [t for t in ts if t.get('type') == 'page']
            if pages:
                break
            time.sleep(0.1)
        self.port = port
        self.ws = WS(pages[0]['webSocketDebuggerUrl'])
        self.mid = 0
        # un test qui s'arrete sur une erreur ferme aussi son navigateur
        self.ferme = False
        atexit.register(self.close)
        self.errors = []
        self.sw_regs = []   # service workers (apres ServiceWorker.enable)
        for m in ('Runtime.enable', 'Log.enable', 'Page.enable'):
            self.call(m)

    def _event(self, m):
        meth = m.get('method')
        p = m.get('params', {})
        if meth == 'Runtime.exceptionThrown':
            d = p['exceptionDetails']
            ex = d.get('exception') or {}
            msg = (ex.get('description') or d.get('text', '')).split('\n')[0]
            self.errors.append('EXCEPTION %s  (%s:%s)' % (
                msg, d.get('url', ''), d.get('lineNumber')))
        elif (meth == 'Runtime.consoleAPICalled' and
              p.get('type') in ('error', 'assert')):
            self.errors.append('CONSOLE.ERROR ' + ' '.join(
                str(a.get('value', a.get('description', '')))
                for a in p.get('args', [])))
        elif meth == 'Log.entryAdded':
            e = p['entry']
            if e.get('level') == 'error':
                self.errors.append('LOG ' + e.get('text', '') + ' ' +
                                   e.get('url', ''))
        elif meth == 'ServiceWorker.workerRegistrationUpdated':
            self.sw_regs += p.get('registrations', [])

    def call(self, method, params=None):
        self.mid += 1
        i = self.mid
        self.ws.send(json.dumps({'id': i, 'method': method,
                                 'params': params or {}}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get('id') == i:
                if 'error' in m:
                    raise RuntimeError('%s: %s' % (method, m['error']))
                return m.get('result', {})
            self._event(m)

    def worker(self, name, timeout=8):
        """Service worker dont l'adresse contient « name » : un objet avec
        ev(), pour executer du code dans le worker."""
        end = time.time() + timeout
        while time.time() < end:
            ts = json.load(urllib.request.urlopen(
                'http://127.0.0.1:%d/json' % self.port))
            for t in ts:
                if t.get('type') == 'service_worker' and name in t['url'] and \
                        t['url'].startswith('http'):
                    return Worker(t['webSocketDebuggerUrl'])
            time.sleep(0.2)
        raise RuntimeError('service worker introuvable : ' + name)

    def ev(self, expr):
        r = self.call('Runtime.evaluate', {
            'expression': expr, 'awaitPromise': True,
            'returnByValue': True, 'userGesture': True})
        if 'exceptionDetails' in r:
            d = r['exceptionDetails']
            ex = d.get('exception') or {}
            raise RuntimeError('eval failed: ' +
                               (ex.get('description') or d.get('text', ''))[:800])
        return r.get('result', {}).get('value')

    def wait(self, sec):
        end = time.time() + sec
        while time.time() < end:
            self.call('Runtime.evaluate', {'expression': '0'})
            time.sleep(0.05)

    def until(self, expr, timeout=8):
        end = time.time() + timeout
        while time.time() < end:
            try:
                if self.ev(expr):
                    return True
            except RuntimeError:
                pass
            time.sleep(0.1)
        return False

    def goto(self, url):
        self.call('Page.navigate', {'url': url})
        time.sleep(0.3)
        self.until("document.readyState === 'complete'", 20)
        self.wait(0.8)

    def reload(self):
        self.call('Page.reload', {'ignoreCache': True})
        time.sleep(0.3)
        self.until("document.readyState === 'complete'", 20)
        self.wait(0.8)

    def shot(self, name):
        r = self.call('Page.captureScreenshot', {'format': 'png'})
        p = os.path.join(SHOTS, name + '.png')
        with open(p, 'wb') as f:
            f.write(base64.b64decode(r['data']))
        return p

    def mobile(self, w=390, h=844):
        self.call('Emulation.setDeviceMetricsOverride', {
            'width': w, 'height': h, 'deviceScaleFactor': 2, 'mobile': True})
        self.call('Emulation.setTouchEmulationEnabled', {
            'enabled': True, 'maxTouchPoints': 5})
        self.call('Emulation.setUserAgentOverride', {'userAgent': (
            'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 '
            '(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36')})

    def bureau(self):
        """Fin de mobile() : on revient a l'ordinateur."""
        self.call('Emulation.setTouchEmulationEnabled', {'enabled': False})
        self.call('Emulation.setUserAgentOverride', {'userAgent': ''})
        self.call('Emulation.clearDeviceMetricsOverride')

    def swipe(self, x1, y1, x2, y2, steps=6, dur=0.18):
        self.call('Input.dispatchTouchEvent', {
            'type': 'touchStart', 'touchPoints': [{'x': x1, 'y': y1}]})
        for k in range(1, steps + 1):
            x = x1 + (x2 - x1) * k / steps
            y = y1 + (y2 - y1) * k / steps
            self.call('Input.dispatchTouchEvent', {
                'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y}]})
            time.sleep(dur / steps)
        self.call('Input.dispatchTouchEvent', {
            'type': 'touchEnd', 'touchPoints': []})

    def key(self, key, code=None, vk=0):
        for t in ('keyDown', 'keyUp'):
            self.call('Input.dispatchKeyEvent', {
                'type': t, 'key': key, 'code': code or key,
                'windowsVirtualKeyCode': vk})

    def close(self):
        if self.ferme:
            return
        self.ferme = True
        try:
            self.call('Browser.close')
        except Exception:
            pass
        try:
            self.proc.wait(5)
        except Exception:
            self.proc.kill()
        if self.tmp:
            shutil.rmtree(self.profile, ignore_errors=True)


class Worker:
    """Service worker pilote par sa propre connexion (Browser.worker)."""

    def __init__(self, url):
        self.ws = WS(url)
        self.mid = 0

    def ev(self, expr):
        self.mid += 1
        self.ws.send(json.dumps({'id': self.mid, 'method': 'Runtime.evaluate',
                                 'params': {'expression': expr,
                                            'awaitPromise': True,
                                            'returnByValue': True}}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get('id') != self.mid:
                continue
            r = m.get('result', {})
            if 'error' in m or 'exceptionDetails' in r:
                raise RuntimeError('worker : ' + json.dumps(
                    m.get('error') or r['exceptionDetails'])[:800])
            return r.get('result', {}).get('value')


class Report:
    def __init__(self):
        self.ok = 0
        self.bad = []

    def check(self, name, cond, detail=''):
        if cond:
            self.ok += 1
            print('  OK   ' + name + (('  -> ' + str(detail)) if detail else ''))
        else:
            self.bad.append(name)
            print('  FAIL ' + name + (('  -> ' + str(detail)) if detail else ''))

    def end(self, b):
        print('\n%d OK, %d FAIL' % (self.ok, len(self.bad)))
        if self.bad:
            print('FAILED: ' + ', '.join(self.bad))
        errs = list(dict.fromkeys(b.errors))
        print('Page errors (%d):' % len(errs))
        for e in errs:
            print('  ' + e[:400])
        return len(self.bad) + len(errs)
