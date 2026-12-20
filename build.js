import { mkdirSync, copyFileSync } from 'node:fs'

export const files = ['index.html', 'style.css', 'league.js', 'app.js']
mkdirSync('dist', { recursive: true })
for (const file of files) copyFileSync('src/' + file, 'dist/' + file)
