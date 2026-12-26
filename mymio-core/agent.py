"""Local MyMio Core service. The Windows tray owns its desktop lifecycle."""

from contextlib import contextmanager
from hmac import compare_digest
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import os
from pathlib import Path
import secrets
import signal
import sys
import traceback

if sys.version_info < (3, 11):
    sys.exit('MyMio Core requires Python 3.11 or newer.')

VENDOR = Path(__file__).resolve().parents[1] / 'vendor' / 'trivioza'
sys.path.insert(0, str(VENDOR))
from trivioza_runtime import Game

PRODUCT = 'MyMio Core'
VERSION = 1
MODES = ('rehearsal', 'live')
OPERATIONS = ('catalog', 'state', 'control', 'guess')


@contextmanager
def workspace_lock(file):
    """Only one Core can own a workspace's SQLite files at a time."""
    lock = open(f'{file}.core.lock', 'a+b')
    try:
        if os.name == 'nt':
            from msvcrt import locking, LK_NBLCK
            lock.seek(0)
            locking(lock.fileno(), LK_NBLCK, 1)
        else:
            from fcntl import flock, LOCK_EX, LOCK_NB
            flock(lock, LOCK_EX | LOCK_NB)
        yield
    finally:
        lock.close()


class Trivioza:
    def __init__(self, file):
        self.file = file
        self.games = {}

    def handle(self, request):
        mode = request.get('mode')
        operation = request.get('operation')
        if mode not in MODES or operation not in OPERATIONS:
            raise ValueError('Choose a valid Trivioza workspace and action.')
        if mode not in self.games:
            database = Path(f'{self.file}.trivioza-{mode}.sqlite')
            self.games[mode] = Game(database, VENDOR / 'seed.json.gz')
        game = self.games[mode]
        if operation == 'catalog':
            return game.catalog()
        if operation == 'control':
            if 'expected' in request and game.snapshot()['revision'] != request['expected']:
                raise RuntimeError('The quiz changed. Check the current question.')
            return game.command(request.get('action'), request.get('payload'))
        if operation == 'guess':
            accepted = game.accept_chat(request.get('user'), request.get('display'),
                                        request.get('text'), request.get('at'))
            return {'accepted': accepted, 'state': game.snapshot()}
        return game.snapshot()

    def tick(self):
        for game in self.games.values():
            game.tick()

    def close(self):
        for game in self.games.values():
            game.close()


class CoreHandler(BaseHTTPRequestHandler):
    def setup(self):
        self.request.settimeout(3)
        super().setup()

    def log_message(self, format, *args):
        # Keep viewer input and local credentials out of the request log.
        pass

    def respond(self, status, value):
        encoded = json.dumps(value, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(encoded)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(encoded)

    def local_request(self):
        return (self.headers.get('Host') == f'127.0.0.1:{self.server.server_port}'
                and self.headers.get('Origin') is None)

    def do_GET(self):
        if not self.local_request():
            self.respond(403, {'error': 'Open MyMio Core on this computer.'})
        elif self.path == '/health':
            self.respond(200, self.server.health)
        else:
            self.respond(404, {'error': 'This Core service could not be found.'})

    def do_POST(self):
        token = self.headers.get('X-Mymio-Core-Token', '')
        if not self.local_request() or not compare_digest(token.encode(), self.server.token):
            self.respond(403, {'error': 'MyMio Core requires a local client session.'})
            return
        if self.path == '/quit':
            self.server.stopping = True
            self.respond(200, {'stopping': True})
            return
        service = self.server.services.get(self.path)
        if service is None:
            self.respond(404, {'error': 'This Core service could not be found.'})
            return
        if self.headers.get_content_type() != 'application/json':
            self.respond(415, {'error': 'Send Core requests as JSON.'})
            return
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 8192:
                raise ValueError('Send a Core request of up to 8192 bytes.')
            request = json.loads(self.rfile.read(size))
            if not isinstance(request, dict):
                raise ValueError('Choose a valid Core action.')
            result = service.handle(request)
        except (ValueError, RuntimeError) as error:
            self.respond(422 if isinstance(error, ValueError) else 409, {'error': str(error)})
            return
        except Exception:
            traceback.print_exc()
            self.respond(503, {'error': 'MyMio Core could not complete this action.'})
            return
        self.respond(200, result)


def serve(file):
    file.parent.mkdir(parents=True, exist_ok=True)
    descriptor = Path(f'{file}.core.json')
    with workspace_lock(file), HTTPServer(('127.0.0.1', 0), CoreHandler) as server:
        token = secrets.token_hex(32)
        server.token = token.encode()
        server.health = {'product': PRODUCT, 'version': VERSION, 'instance': secrets.token_hex(16)}
        server.services = {'/v1/trivioza': Trivioza(file)}
        server.stopping = False
        server.timeout = 0.15

        def stop(*_):
            server.stopping = True

        for event in (signal.SIGINT, signal.SIGTERM):
            signal.signal(event, stop)

        pending = descriptor.with_suffix('.tmp')
        details = {**server.health, 'port': server.server_port, 'pid': os.getpid(), 'token': token}
        with os.fdopen(os.open(pending, os.O_CREAT | os.O_WRONLY | os.O_TRUNC, 0o600), 'w', encoding='utf-8') as output:
            json.dump(details, output)
        pending.replace(descriptor)
        print(f'{PRODUCT} ready on 127.0.0.1:{server.server_port}', flush=True)
        try:
            while not server.stopping:
                server.handle_request()
                for service in server.services.values():
                    service.tick()
        finally:
            descriptor.unlink(missing_ok=True)
            for service in server.services.values():
                service.close()


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('Usage: python agent.py <Lyv workspace file>')
    serve(Path(sys.argv[1]).resolve())
