import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { files } from './build.js'

const types = { html: 'text/html', css: 'text/css', js: 'text/javascript' }
createServer((req, res) => {
  const file = req.url === '/' ? 'index.html' : req.url.slice(1)
  if (!files.includes(file)) return res.writeHead(404).end()
  res.setHeader('Content-Type', types[file.split('.').pop()] + '; charset=utf-8')
  res.end(readFileSync('dist/' + file))
}).listen(5173, '127.0.0.1', () => console.log('http://127.0.0.1:5173'))
