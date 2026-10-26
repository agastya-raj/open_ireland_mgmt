import Fuse from 'fuse.js'

export function create_search<T>(items: T[], keys: string[]) {
  return new Fuse(items, { keys, threshold: 0.3 })
}
