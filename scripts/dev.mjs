/**
 * Runs the Express API and the Vite dev server together.
 */
import { spawn } from 'node:child_process'

const isWindows = process.platform === 'win32'

const processes = [
  { name: 'api', command: 'node', args: ['--watch', 'server/index.js'] },
  { name: 'web', command: 'vite', args: ['--host', '127.0.0.1'] },
]

const children = processes.map(({ name, command, args }) => {
  const child = spawn(command, args, { stdio: 'inherit', shell: isWindows })
  child.on('exit', (code, signal) => {
    if (signal) return
    if (code && code !== 0) {
      console.error(`[dev] ${name} exited with code ${code}`)
      shutdown(code)
    }
  })
  return child
})

let closing = false
function shutdown(code = 0) {
  if (closing) return
  closing = true
  for (const child of children) {
    if (!child.pid || child.killed) continue
    if (isWindows) {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    } else {
      child.kill('SIGTERM')
    }
  }
  setTimeout(() => process.exit(code), 400)
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))
