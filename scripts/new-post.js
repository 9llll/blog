/* This is a script to create a new post markdown file with front-matter */

import fs from "fs"
import path from "path"

function getDate() {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, "0")
  const day = String(today.getDate()).padStart(2, "0")

  return `${year}-${month}-${day}`
}

const args = process.argv.slice(2)

if (args.length === 0) {
  console.error(`Error: No filename argument provided
Usage: npm run new-post -- <filename>`)
  process.exit(1) // Terminate the script and return error code 1
}

let fileName = args[0]

// Add .md extension if not present
const fileExtensionRegex = /\.(md|mdx)$/i
if (!fileExtensionRegex.test(fileName)) {
  fileName += ".md"
}

const targetDir = "./src/content/posts/"
const fullPath = path.join(targetDir, fileName)

if (fs.existsSync(fullPath)) {
  console.error(`Error: File ${fullPath} already exists `)
  process.exit(1)
}

// recursive mode creates multi-level directories
const dirPath = path.dirname(fullPath)
if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true })
}

// 新文章编号：在现有最大编号基础上 +1（从 500 起），创建时即写入 frontmatter
const postsDir = "./src/content/posts/"
const existing = fs.existsSync(postsDir) ? fs.readdirSync(postsDir).filter((f) => f.endsWith(".md")) : []
const maxNo = existing.reduce((max, f) => {
  const m = fs.readFileSync(path.join(postsDir, f), "utf8").match(/^postNo:\s*(\d+)\s*$/m)
  return m ? Math.max(max, Number(m[1])) : max
}, 499)
const nextNo = Math.max(500, maxNo + 1)

const content = `---
title: ${args[0]}
postNo: ${nextNo}
downloadHint: 关注公众号，回复编号 ${nextNo} 获取下载密码
published: ${getDate()}
description: ''
image: ''
tags: []
category: []
draft: false 
lang: ''
---
`

fs.writeFileSync(path.join(targetDir, fileName), content)

console.log(`Post ${fullPath} created`)
