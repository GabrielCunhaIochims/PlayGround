import { mkdir, cp } from 'node:fs/promises';
await mkdir('dist',{recursive:true});
for (const file of ['index.html','styles.css','game.js']) await cp(file,'dist/'+file); 
console.log('Built dist');
