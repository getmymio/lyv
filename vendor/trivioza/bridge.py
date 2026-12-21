"""Run the bundled Trivioza engine over Lyv's private subprocess pipes."""

import json
from pathlib import Path
import sys
import traceback

if sys.version_info < (3, 11):
    sys.exit('Trivioza requires Python 3.11 or newer.')

from trivioza_runtime import Game


ROOT = Path(__file__).resolve().parent
games = {}


def handle(args):
    mode, operation = args['mode'], args['operation']
    if mode not in ('rehearsal', 'live'):
        raise ValueError('Choose a quiz workspace.')
    if mode not in games:
        database = Path(f'{sys.argv[1]}.trivioza-{mode}.sqlite')
        games[mode] = Game(database, ROOT / 'seed.json.gz')
    game = games[mode]

    if operation == 'catalog':
        return game.catalog()
    if operation == 'control':
        return game.command(args['action'], args['payload'])
    if operation == 'guess':
        accepted = game.accept_chat(args['user'], args['display'], args['text'], args.get('at'))
        return {'accepted': accepted, 'state': game.snapshot() if accepted else None}
    if operation == 'state':
        return game.snapshot()
    if operation == 'tick':
        return game.snapshot() if game.tick() else None
    raise ValueError('Choose a supported Trivioza action.')


try:
    for line in sys.stdin:
        request = json.loads(line)
        reply = {'id': request['id']}
        try:
            reply['result'] = handle(request)
        except (ValueError, RuntimeError) as error:
            reply.update(status=422 if isinstance(error, ValueError) else 409, error=str(error))
        except Exception:
            traceback.print_exc()
            reply.update(status=503, error='The Trivioza engine could not complete this action.')
        print(json.dumps(reply, ensure_ascii=False), flush=True)
finally:
    for game in games.values():
        game.close()
