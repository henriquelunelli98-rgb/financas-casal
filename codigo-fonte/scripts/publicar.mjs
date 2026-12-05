// Copia o app gerado (dist/) para a raiz do repositório, que é o que o GitHub Pages publica.
// O config.js da raiz é preservado: ele guarda a configuração do Supabase feita no GitHub.
import { cpSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const raiz = new URL('../../', import.meta.url).pathname;

if (!existsSync(join(raiz, 'codigo-fonte'))) {
  console.error('Rode a partir de codigo-fonte/ dentro do repositório financas-casal.');
  process.exit(1);
}
rmSync(join(raiz, 'assets'), { recursive: true, force: true });
for (const nome of readdirSync(dist)) {
  if (nome === 'config.js' && existsSync(join(raiz, 'config.js'))) continue;
  cpSync(join(dist, nome), join(raiz, nome), { recursive: true });
}
console.log('App atualizado na raiz do repositório. Agora é só fazer commit e push.');
