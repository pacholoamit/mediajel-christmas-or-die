// Turns what Chrome counted while the page ran into Istanbul's format, which fallow reads.
// The page is one script joined from the files in web/, so every count is handed back to the file it came from.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** How often the code at `at` ran: the smallest range around it knows best, and of two equal ones the later. */
function countAt(ranges, at) {
  const size = (r) => r.endOffset - r.startOffset
  const around = ranges.filter((r) => r.startOffset <= at && r.endOffset > at)
  return around.reduce((best, r) => (size(r) <= size(best) ? r : best), around[0])?.count ?? 0
}

/** Line and column of an offset, by the starts of the lines. */
function placer(text) {
  const starts = [0]
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1)
  const place = (at) => {
    let low = 0, high = starts.length - 1
    while (low < high) {
      const mid = (low + high + 1) >> 1
      if (starts[mid] <= at) low = mid
      else high = mid - 1
    }
    return { line: low + 1, column: at - starts[low] }
  }
  return { starts, place }
}

/** One file of web/: a statement for each line with code on it, and every function Chrome knows. */
export function fileCoverage(path, text, offset, runs) {
  const { starts, place } = placer(text), end = offset + text.length
  const file = { path, statementMap: {}, s: {}, fnMap: {}, f: {}, branchMap: {}, b: {} }
  const inside = runs.map((functions) => functions.filter((fn) => fn.ranges[0].startOffset >= offset && fn.ranges[0].endOffset <= end))
  const ranges = inside.map((list) => list.flatMap((fn) => fn.ranges))
  starts.forEach((start, i) => {
    const stop = (starts[i + 1] ?? text.length + 1) - 1, line = text.slice(start, stop), first = line.search(/\S/)
    if (first < 0 || line.trimStart().startsWith('//')) return
    file.statementMap[i] = { start: { line: i + 1, column: first }, end: { line: i + 1, column: line.length } }
    file.s[i] = ranges.reduce((sum, list) => sum + countAt(list, offset + start + first), 0)
  })
  const known = new Map()
  for (const fn of inside.flat()) {
    const { startOffset, endOffset, count } = fn.ranges[0], key = `${startOffset}-${endOffset}`
    if (!known.has(key)) {
      const loc = { start: place(startOffset - offset), end: place(endOffset - offset) }
      known.set(key, known.size)
      // Chrome calls `MJ.draw = () => {}` "MJ.draw"; Istanbul and fallow know it as an unnamed function.
      const name = /^[\w$]+$/.test(fn.functionName) ? fn.functionName : `(anonymous_${known.get(key)})`
      file.fnMap[known.get(key)] = { name, decl: loc, loc, line: loc.start.line }
      file.f[known.get(key)] = 0
    }
    file.f[known.get(key)] += count
  }
  return file
}

/** `runs`: for every suite, what page.coverage.stopJSCoverage() gave. */
export function istanbul(web, runs) {
  const page = runs[0].find((entry) => entry.source)
  const functions = runs.map((entries) => entries.find((entry) => entry.source === page.source).functions)
  const all = {}
  for (const name of readdirSync(web).filter((n) => n.endsWith('.js'))) {
    const path = join(web, name), text = readFileSync(path, 'utf8'), offset = page.source.indexOf(text)
    if (offset < 0) throw new Error(`${name} isn't in index.html as it is in web/. Run ./build.sh first.`)
    all[path] = fileCoverage(path, text, offset, functions)
  }
  return all
}
