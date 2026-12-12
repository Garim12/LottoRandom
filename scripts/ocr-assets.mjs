import { gunzipSync } from 'node:zlib'
import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises'

const target = 'public/ocr'
await mkdir(target, { recursive: true })
for (const file of ['tesseract.js/dist/worker.min.js','tesseract.js-core/tesseract-core-lstm.wasm.js',
  ...['eng','kor'].map(lang => '@tesseract.js-data/' + lang + '/4.0.0_best_int/' + lang + '.traineddata.gz')]) {
  const output = target + '/' + file.split('/').at(-1)
  // Android's resource packager strips .gz. Serve the same uncompressed names on both platforms.
  if (file.endsWith('.gz')) await writeFile(output.slice(0,-3),gunzipSync(await readFile('node_modules/' + file)))
  else await copyFile('node_modules/' + file,output)
}
const licenses = await Promise.all(['tesseract.js/LICENSE.md','tesseract.js-core/LICENSE','tesseract.js/dist/worker.min.js.LICENSE.txt']
  .map(async f => f + '\n' + await readFile('node_modules/' + f, 'utf8')))
await writeFile(target + '/licenses.txt', 'Tesseract OCR · eng/kor tessdata · https://github.com/tesseract-ocr/tessdata\n' + licenses.join('\n'))
