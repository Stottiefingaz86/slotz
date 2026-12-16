// A webhook endpoint with Node's http module (works the same in Express: use the raw body).
import { createServer } from 'node:http';
import { verifyWebhook } from '@slotzi/operator-sdk';

createServer(async (req, res) => {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  try {
    const event = await verifyWebhook(process.env.SLOTZI_SECRET!, req.headers, raw);
    // event.id is unique per delivery: skip it if you have processed it already
    if (event.event === 'round.settled') { /* event.data.win, .stake, .playerId … */ }
    if (event.event === 'freerounds.completed') { /* apply your wagering rules to event.data.won */ }
    res.writeHead(200).end(); // anything else is retried
  } catch {
    res.writeHead(401).end();
  }
}).listen(3000);
