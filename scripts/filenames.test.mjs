// macOS and Windows treat file names that differ only in letter case as the same file, while Linux (and CI) does not.
// Two modules such as Foo.tsx and foo.ts build on Linux but collide on a Mac, so no two source files may share a
// name once case and extension are ignored.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? walk(p) : [p]
})

test('no two source modules differ only in letter case', () => {
  const seen = new Map()
  const clashes = []
  for (const dir of ['src', 'scripts', 'tests']) {
    for (const p of walk(dir)) {
      const key = p.slice(0, p.length - extname(p).length).toLowerCase()
      if (seen.has(key)) clashes.push(`${seen.get(key)} and ${p}`)
      else seen.set(key, p)
    }
  }
  assert.deepEqual(clashes, [])
})
