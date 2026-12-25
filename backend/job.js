const fs = require('node:fs');
const path = require('node:path');

const backend = __dirname;
function validateJob(input, root = backend) {
    if (!input || typeof input.name !== 'string' || !input.name.trim() || input.name.length > 100 ||
        typeof input.url !== 'string' || input.url.length > 240 ||
        !/^cypress\/e2e\/[A-Za-z0-9_./-]+\.cy\.(js|jsx|ts|tsx)$/.test(input.url) ||
        input.url.split('/').some(part => part === '..' || part === '.' || !part)) {
        throw new Error('Informe um arquivo de teste local dentro de cypress/e2e');
    }
    const suiteRoot = fs.realpathSync(path.join(root,'cypress/e2e'));
    const target = fs.realpathSync(path.join(root,input.url));
    const relative = path.relative(suiteRoot,target);
    if (!relative || relative.startsWith('..'+path.sep) || path.isAbsolute(relative) || !fs.statSync(target).isFile()) {
        throw new Error('Spec inválida');
    }
    return { name: input.name.trim(), url: input.url };
}
module.exports = {validateJob};
