'use strict';
const https = require('node:https');
const { file, check } = require('./common.cjs');

const role = process.argv[2];
check(['web', 'api', 'receiver', 'proxy', 'egress'].includes(role));

const cert = file('cert');
const key = file('key');
const req = https.request({
  hostname: '127.0.0.1',
  port: 8443,
  servername: role,
  ca: cert,
  cert,
  key,
  method: 'GET',
  path: '/__health_probe',
  headers: { host: role },
  timeout: 2000,
}, res => {
  res.resume();
  res.on('end', () => process.exit(res.statusCode >= 200 && res.statusCode < 500 ? 0 : 1));
});
req.on('timeout', () => { req.destroy(); process.exit(1); });
req.on('error', () => process.exit(1));
req.end();
