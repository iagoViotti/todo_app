import 'dotenv/config'
import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, statSync } from 'fs'
import os from 'os'
import { join, resolve } from 'path'

function resolveUserPath(rawPath) {
  const expanded = rawPath
    .trim()
    .replace(/^~(?=$|\/)/, os.homedir())
    .replace(/^\$HOME(?=$|\/)/, os.homedir())

  return resolve(expanded)
}

const defaultDir = join(os.homedir(), 'Applications', 'personal-todo-app')
const deployDir = process.env.LOCAL_DEPLOY_DIR
  ? resolveUserPath(process.env.LOCAL_DEPLOY_DIR)
  : defaultDir

const appImageName = process.env.LOCAL_APPIMAGE_NAME?.trim() || 'personal-todo-app.AppImage'
const iconName = process.env.LOCAL_ICON_NAME?.trim() || 'personal-todo-app.png'

const distDir = resolve(process.cwd(), 'dist')
if (!existsSync(distDir)) {
  console.error('[deploy:local] Pasta dist/ não encontrada. Execute o build antes.')
  process.exit(1)
}

const appImages = readdirSync(distDir)
  .filter((file) => file.endsWith('.AppImage'))
  .map((file) => {
    const fullPath = join(distDir, file)
    return { fullPath, mtimeMs: statSync(fullPath).mtimeMs }
  })
  .sort((a, b) => b.mtimeMs - a.mtimeMs)

if (appImages.length === 0) {
  console.error('[deploy:local] Nenhum arquivo .AppImage encontrado em dist/.')
  process.exit(1)
}

const sourceAppImage = appImages[0].fullPath
const targetAppImage = join(deployDir, appImageName)
const tempAppImage = `${targetAppImage}.tmp`

mkdirSync(deployDir, { recursive: true })

copyFileSync(sourceAppImage, tempAppImage)
chmodSync(tempAppImage, 0o755)
renameSync(tempAppImage, targetAppImage)

const sourceIcon = resolve(process.cwd(), 'build', 'icon.png')
if (existsSync(sourceIcon)) {
  copyFileSync(sourceIcon, join(deployDir, iconName))
}

console.log(`[deploy:local] AppImage atualizado em: ${targetAppImage}`)
if (existsSync(sourceIcon)) {
  console.log(`[deploy:local] Ícone atualizado em: ${join(deployDir, iconName)}`)
}