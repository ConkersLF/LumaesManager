// Host-side TLS trust is restricted to the certificate of this testing entry.
const https = require('node:https');
const fs = require('node:fs');
const { X509Certificate } = require('node:crypto');
const ca = fs.readFileSync(0, 'utf8');
const cert = new X509Certificate(ca);
if (!cert.checkIP('127.0.0.1') || Date.parse(cert.validTo) <= Date.now()) process.exit(2);
const request = https.get({
  host: '127.0.0.1', port: process.argv[2] === "f12" ? 3450 : 3447, path: '/login', ca, timeout: 6000,
  minVersion: 'TLSv1.2', rejectUnauthorized: true
}, response => {
  let html = '';
  response.setEncoding('utf8');
  response.on('data', chunk => { html += chunk; });
  response.on('end', () => {
    if (response.statusCode !== 200 || !html.includes('name="password"') ||
        !html.includes('name="login"')) process.exitCode = 1;
  });
});
request.on('timeout', () => request.destroy());
request.on('error', () => { process.exitCode = 1; });
