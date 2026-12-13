import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import worker from './worker.js';
export function database(filename) {
  const db = new DatabaseSync(filename);
  db.exec(
    readFileSync(new URL('./0000_accounts.sql', import.meta.url), 'utf8').replaceAll(
      '--> statement-breakpoint',
      '',
    ),
  );
  return {
    prepare(sql) {
      const stmt = db.prepare(sql);
      return {
        bind(...args) {
          return { first: () => stmt.get(...args), run: () => stmt.run(...args) };
        },
      };
    },
    close: () => db.close(),
  };
}
let local;
export async function serveAccounts(req, res, path) {
  if (!local) {
    const dir = join(homedir(), '.wolfway');
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    local = database(join(dir, 'accounts.sqlite'));
  }
  const origin = 'http://' + req.headers.host;
  const init = { method: req.method, headers: req.headers };
  if (req.method === 'POST') {
    init.body = req;
    init.duplex = 'half';
  }
  const response = await worker.fetch(new Request(origin + path.slice('/api/account'.length), init), {
    DB: local,
    localOrigin: origin,
  });
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}
