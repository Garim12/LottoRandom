import { readFile, readdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const json = async file => JSON.parse(await readFile('src/data/' + file + '.json', 'utf8'))
const { version }=JSON.parse(await readFile('package.json','utf8'))
await writeFile('dist/version.json',JSON.stringify({version}))
const snapshot = { trials:await json('trials'), lotto: await json('lotto-history'), pension: await json('pension-history'), reports: await json('backtests') }
await writeFile('dist/results-v1.json', JSON.stringify(snapshot))

await writeFile('dist/stores-v1.json', JSON.stringify(await json('stores')))

const files = ['index.html', 'icon-192.png', 'icon-512.png', 'app.webmanifest',
  ...(await readdir('dist/ocr')).map(f => 'ocr/' + f),
  ...(await readdir('dist/assets')).map(f => 'assets/' + f)]
const template = await readFile('scripts/offline.js', 'utf8')
const hash = createHash('sha256').update(template)
const assetHashes={}
for (const f of files) {
  const data=await readFile('dist/'+f)
  hash.update(data)
  if(f.startsWith('ocr/'))assetHashes[f]=createHash('sha256').update(data).digest('hex')
}
await writeFile('dist/sw.js', 'const version = "lucky-' + hash.digest('hex').slice(0, 16) +
  '", files = ' + JSON.stringify(files) + ', assetHashes = '+JSON.stringify(assetHashes)+'\n' + template)
