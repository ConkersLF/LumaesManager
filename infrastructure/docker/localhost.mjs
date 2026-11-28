import net from 'node:net';
// Destinos fijos. Ningún dato del cliente puede elegir host o puerto.
const forwards = [
  [3000, 'web', 3000],
  [3001, 'api', 3001],
  [5434, 'postgres', 5432],
  [6380, 'redis', 6379],
];
if (process.env.SIM_PORT === '8085') forwards.push([8085, 'wiremock', 8080]);
for (const [listenPort, host, port] of forwards) {
  net
    .createServer((client) => {
      const upstream = net.connect({ host, port });
      client.on('error', () => upstream.destroy());
      upstream.on('error', () => client.destroy());
      client.on('close', () => upstream.destroy());
      upstream.on('close', () => client.destroy());
      client.pipe(upstream).pipe(client);
    })
    .listen(listenPort, '0.0.0.0');
}
