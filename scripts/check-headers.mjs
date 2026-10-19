// Garante que a CSP de public/_headers e a da response headers policy do CloudFront (docs/aws/*.json) são iguais.
// Roda no CI: se alguém mudar uma e esquecer a outra, o build falha antes do deploy.
import fs from 'node:fs';

const headers = fs.readFileSync('public/_headers', 'utf8');
const csp = /Content-Security-Policy:\s*(.+)/.exec(headers)?.[1].trim();
if (!csp) {
  console.error('public/_headers sem Content-Security-Policy');
  process.exit(1);
}

let failed = false;
for (const file of fs.readdirSync('docs/aws').filter((f) => f.startsWith('response-headers-policy') && f.endsWith('.json'))) {
  const policy = JSON.parse(fs.readFileSync(`docs/aws/${file}`, 'utf8'));
  const other = policy.SecurityHeadersConfig?.ContentSecurityPolicy?.ContentSecurityPolicy?.trim();
  if (other !== csp) {
    console.error(`CSP diferente entre public/_headers e docs/aws/${file}`);
    failed = true;
  } else console.log(`ok: docs/aws/${file}`);
}
process.exit(failed ? 1 : 0);
