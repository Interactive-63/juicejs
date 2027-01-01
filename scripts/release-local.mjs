// Packs a numbered copy of the library into release/ for a project to install from before it is on npm, with the
// one-script builds beside it. It refuses uncommitted work and a version already packed, so a copy never changes
// under a project that uses it.
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const FOLDER = 'release'

// Stops with a reason.
function stop(reason) {
  console.error(`Not packed: ${reason}`)
  process.exit(1)
}

// Runs a command, showing its output. A command that fails stops the release.
function run(command) {
  try {
    execSync(command, { stdio: 'inherit' })
  } catch {
    stop(`"${command}" failed.`)
  }
}

process.chdir(path.resolve(import.meta.dirname, '..'))
const { name, version } = JSON.parse(fs.readFileSync('package.json', 'utf8'))
// npm's own name for the packed file: a scope loses its @ and its slash becomes a dash.
const packed = `${name.replace('@', '').replace('/', '-')}-${version}.tgz`
const changes = execSync('git status --porcelain', { encoding: 'utf8' }).trim()
if (changes) stop(`there is uncommitted work.\n${changes}`)
if (fs.existsSync(`${FOLDER}/${packed}`)) stop(`${version} is already in ${FOLDER}. Raise the version in package.json and commit it.`)

run('npm run verify')
fs.mkdirSync(FOLDER, { recursive: true })
for (const kind of ['', '.dev']) fs.copyFileSync(`dist/juice${kind}.js`, `${FOLDER}/juice-${version}${kind}.js`)
run(`npm pack --pack-destination ${FOLDER}`)
console.log(`\nPacked ${name} ${version} into ${FOLDER}.`)
