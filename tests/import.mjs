// Checks that the built package can be loaded using import (run tsc first)
import assert from 'assert'
import parse, * as binmark from 'binmark'

assert.deepStrictEqual(parse('01 .2'), [1, 2])
assert.deepStrictEqual(binmark.parse('01 .2'), [1, 2])
assert.strictEqual(binmark.parseToHex('01 .2'), '01 02')
assert.strictEqual(binmark.parseToCommaHex('01 .2'), '0x01, 0x02')
assert.deepStrictEqual(binmark.parseToUint8Array('01 .2'), new Uint8Array([1, 2]))
assert.deepStrictEqual(binmark.parseToBuffer('01 .2'), Buffer.from([1, 2]))

console.log('import: ok')
