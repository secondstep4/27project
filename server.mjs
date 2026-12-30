import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const types = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  png: 'image/png'
}

const port = Number(process.env.PORT) || 27127
const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname
  const file = path === '/' ? 'index.html' : path.slice(1)
  const ext = file.split('.').pop()
  if (!/^(tests\/[a-z-]+\.(html|css|mjs)|assets\/(samples|sprites)\/[a-z0-9_-]+\.(png|json)|[a-z-]+\.(html|css|mjs))$/.test(file)) {
    response.writeHead(404).end()
    return
  }
  try {
    const body = await readFile(new URL(file, import.meta.url))
    response.writeHead(200, { 'Content-Type': types[ext], 'Cache-Control': 'no-store' })
    response.end(body)
  } catch {
    response.writeHead(404).end()
  }
})
server.on('error', err => {
  if (err.code === 'EADDRINUSE') {
    console.error(`포트 ${port}가 이미 사용 중입니다. 기존 node server.mjs를 종료한 뒤 다시 실행하세요.`)
    process.exit(1)
  }
  throw err
})
server.listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`))
