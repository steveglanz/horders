// Prints sim/savewipe.ts wipeSave(<fixture json>, epoch, title) as JSON, for tools/savewipe-db.sh.
import { readFileSync } from 'node:fs';
import { wipeSave } from '../sim/savewipe';

const [file, epoch, title] = process.argv.slice(2);
process.stdout.write(JSON.stringify(wipeSave(JSON.parse(readFileSync(file, 'utf8')), Number(epoch), title)));
