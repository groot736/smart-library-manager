import {randomBytes} from 'node:crypto';
import {writeFileSync} from 'node:fs';
const keys=['DB_PASSWORD','JWT_SECRET','JWT_REFRESH_SECRET','ADMIN_PASSWORD'];
const lines=keys.map(k=>k+'='+randomBytes(24).toString('hex'));
lines.push('ADMIN_EMAIL=librarian@example.invalid');
writeFileSync('.env',lines.join('\n')+'\n',{flag:'wx',mode:0o600});
console.log('Local settings created. Read ADMIN_EMAIL and ADMIN_PASSWORD in .env for the first staff login.');
