// Entry point for ES modules. Without this, Node.js would make the
// default import an object containing all the exports, instead of parse()
export * from './binmark.js'
export { parse as default } from './binmark.js'
