import { DurableObject } from 'cloudflare:workers';
import { pathAreas, walkAreas } from './counts.mjs';
export { default } from './requests.mjs';

// The public fetch handler can only add counters. Studio reads the summary
// through its own namespace binding, behind its existing owner sign-in.
const calendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'
});
const today = () => Math.floor(Date.parse(calendar.format(Date.now()) + 'T00:00:00Z') / 86400000);

export class GalleryCounts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS totals (
      day INTEGER, kind TEXT, item INTEGER, n INTEGER NOT NULL,
      PRIMARY KEY(day, kind, item)
    ) WITHOUT ROWID`);
  }
  add(rows) {
    const day = today();
    this.ctx.storage.transactionSync(() => {
      if (this.lastDay !== day) this.sql.exec('DELETE FROM totals WHERE day < ?', day - 89);
      for (const [kind, item, n] of rows) {
        this.sql.exec(`INSERT INTO totals VALUES (?, ?, ?, ?)
          ON CONFLICT(day,kind,item) DO UPDATE SET n = n + excluded.n`, day, kind, item, n);
      }
    });
    this.lastDay = day;
  }
  report(days) {
    if (![1, 7, 30, 90].includes(days)) throw new RangeError('Invalid range');
    const end = today(), first = end - days + 1;
    const rows = this.sql.exec(`SELECT kind, item, SUM(n) AS n FROM totals
      WHERE day BETWEEN ? AND ? GROUP BY kind, item`, first, end).toArray();
    const daily = this.sql.exec(`SELECT day, n FROM totals
      WHERE day BETWEEN ? AND ? AND kind = 'visit' ORDER BY day`, first, end).toArray();
    for (const row of rows) {
      if (row.kind === 'path') Object.assign(row, pathAreas(row.item));
    }
    return { first, end, rows, daily, walkAreas };
  }
}
