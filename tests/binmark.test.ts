import * as binmark from '../src/binmark'
import { resolve } from 'path'
import { existsSync, readdirSync, readFileSync } from 'fs'

const fixturesDir = resolve(__dirname, './fixtures')

function readFixture (filename: string): string {
  // FIXME: could we do this asynchronously?
  return readFileSync(resolve(fixturesDir, filename), 'utf8')
}

describe('testing parsing to an array of integers', () => {
  test('parsing a stream of hex characters', () => {
    expect(binmark.parse('0123456789abcdef0123456789ABCDEF')).toEqual([
      0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef,
      0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef
    ])
  })

  test('parsing hex value with an invalid second character', () => {
    expect(() => {
      binmark.parse('01 02 0Z')
    }).toThrow('got non-hex digit after hex digit: Z')
  })

  test('parsing hex value with no second character', () => {
    expect(() => {
      binmark.parse('ff f')
    }).toThrow('missing second digit after hex character')
  })

  describe('ignored characters', () => {
    test('parsing two hex numbers padded with spaces', () => {
      expect(binmark.parse('    10    02    ')).toEqual([0x10, 0x02])
    })

    test('parsing two hex numbers in hex separated with a tab', () => {
      expect(binmark.parse('10\t02')).toEqual([0x10, 0x02])
    })

    test('parsing two hex numbers separated with a vertical tab and form feed', () => {
      expect(binmark.parse('10\v\f02')).toEqual([0x10, 0x02])
    })

    test('parsing newlines and carriage returns', () => {
      expect(binmark.parse('01\n\n02\r\r03\r\n')).toEqual([
        0x01, 0x02, 0x03
      ])
    })

    test('parsing hex numbers separated with hyphens', () => {
      expect(binmark.parse('01-23-45-67-89-ab-cd-ef')).toEqual([
        0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef
      ])
    })

    test('parsing hex numbers separated with colons', () => {
      expect(binmark.parse('01:23:45:67:89:ab:cd:ef')).toEqual([
        0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef
      ])
    })
  })

  describe('comments', () => {
    test('a line just containing a comment', () => {
      expect(binmark.parse('# Hello World')).toEqual([])
    })

    test('parsing one number followed by a comment', () => {
      expect(binmark.parse('10 # 02')).toEqual([0x10])
    })

    test('a line containing a comment followed by some hex', () => {
      expect(binmark.parse('# Hello World\nCAFE')).toEqual([0xCA, 0xFE])
    })

    test('a comment ended by a carriage return', () => {
      expect(binmark.parse('# Hello World\rCAFE')).toEqual([0xCA, 0xFE])
    })

    test('a comment containing non-ASCII characters', () => {
      expect(binmark.parse('# Café ☕\nCAFE')).toEqual([0xCA, 0xFE])
    })
  })

  describe('binary bytes', () => {
    test('parsing binary bytes', () => {
      expect(binmark.parse('%00000000 %00000001 %10000000 %10100101 %11111111')).toEqual([
        0x00, 0x01, 0x80, 0xa5, 0xff
      ])
    })

    test('parsing binary bytes with nothing between them', () => {
      expect(binmark.parse('%00000001%00000010')).toEqual([0x01, 0x02])
    })

    test('parsing a binary byte followed by something that isn\'t a binary digit', () => {
      expect(binmark.parse('%11110000FF %1111000023 %11110000-01 %11110000"A" %11110000.1 %11110000#')).toEqual([
        0xf0, 0xff, 0xf0, 0x23, 0xf0, 0x01, 0xf0, 0x41, 0xf0, 0x01, 0xf0
      ])
    })

    test.each(['%', '%Z', '%10', '%0000001', '%0000 0010', '%-00000001', '%0000000F'])('parsing a binary byte with too few digits: %j', (input) => {
      expect(() => {
        binmark.parse(input)
      }).toThrow('binary byte has fewer than eight digits')
    })

    test.each(['%000000001', '%1111000001', '%0000001011110000'])('parsing a binary byte with too many digits: %j', (input) => {
      expect(() => {
        binmark.parse(input)
      }).toThrow('binary byte has more than eight digits')
    })

    test.each(['%2', '%00000012'])('parsing a binary byte with a non-binary digit in it: %j', (input) => {
      expect(() => {
        binmark.parse(input)
      }).toThrow('got non-binary digit in binary byte: 2')
    })
  })

  describe('8-bit decimal integers', () => {
    test('parsing positive decimal integers', () => {
      expect(binmark.parse('.0 .127 .128 .255')).toEqual([
        0, 127, 128, 255
      ])
    })

    test('parsing negative numbers (two\'s complement)', () => {
      expect(binmark.parse('.-1 .-2 .-127 .-128')).toEqual([
        0xff, 0xfe, 0x81, 0x80
      ])
    })

    test('parsing an IPv4 address', () => {
      expect(binmark.parse('.192.168.1.1')).toEqual([
        192, 168, 1, 1
      ])
    })

    test('parsing numbers with leading zeros', () => {
      expect(binmark.parse('.007 .-0001 .000000000255')).toEqual([
        0x07, 0xff, 0xff
      ])
    })

    test('parsing numbers followed by a dash', () => {
      expect(binmark.parse('.1-02 .10-20 .-1-99 .1--02 .-128-')).toEqual([
        0x01, 0x02, 0x0a, 0x20, 0xff, 0x99, 0x01, 0x02, 0x80
      ])
    })

    test('parsing a number followed by something that isn\'t a digit', () => {
      expect(binmark.parse('.65FF .65"A" .65\\101 .65#')).toEqual([
        0x41, 0xff, 0x41, 0x41, 0x41, 0x41, 0x41
      ])
    })

    test.each(['.', '.Z', '.-', '.- 1', '.--1'])('parsing a number with no digits: %s', (input) => {
      expect(() => {
        binmark.parse(input)
      }).toThrow('no valid characters after start of 8-bit integer')
    })

    test('parsing a number that is greater than 255', () => {
      expect(() => {
        binmark.parse('.256')
      }).toThrow('8-bit integer is greater than 255: 256')
    })

    test('parsing a number that is greater than 255 because of the digits after it', () => {
      expect(() => {
        binmark.parse('.1020')
      }).toThrow('8-bit integer is greater than 255: 1020')
    })

    test('parsing a number that is less than -128', () => {
      expect(() => {
        binmark.parse('.-129')
      }).toThrow('8-bit integer is less than -128: -129')
    })
  })

  describe('strings', () => {
    test('parsing a simple string', () => {
      expect(binmark.parse('"This is a String"')).toEqual([
        0x54, 0x68, 0x69, 0x73, 0x20, 0x69, 0x73, 0x20,
        0x61, 0x20, 0x53, 0x74, 0x72, 0x69, 0x6e, 0x67
      ])
    })

    test('parsing a string with quotes in it', () => {
      expect(binmark.parse('"String with \\"quotes\\".\\r\\n"')).toEqual([
        0x53, 0x74, 0x72, 0x69, 0x6e, 0x67, 0x20, 0x77,
        0x69, 0x74, 0x68, 0x20, 0x22, 0x71, 0x75, 0x6f,
        0x74, 0x65, 0x73, 0x22, 0x2e, 0x0d, 0x0a
      ])
    })

    test('parsing a string with no contents', () => {
      expect(binmark.parse('01 "" 02')).toEqual([0x01, 0x02])
    })

    test('parsing a string containing characters that are special outside of a string', () => {
      expect(binmark.parse('"#%:-. \r\n"')).toEqual([
        0x23, 0x25, 0x3a, 0x2d, 0x2e, 0x20, 0x0d, 0x0a
      ])
    })

    test('parsing a string containing the first and last ASCII characters', () => {
      expect(binmark.parse('"\x00\x7f"')).toEqual([0x00, 0x7f])
    })

    test('parsing a very long string', () => {
      expect(binmark.parse('"' + 'A'.repeat(500000) + '"')).toHaveLength(500000)
    })

    test.each(['01"', '01 "AB', '"AB\\"'])('parsing a string with no closing quote: %s', (input) => {
      expect(() => {
        binmark.parse(input)
      }).toThrow('string is missing a closing quote')
    })

    test.each(['\x80', 'é', '☕', '😀'])('parsing a string with a non-ASCII character in it: %s', (chr) => {
      expect(() => {
        binmark.parse(`"caf${chr}" 02`)
      }).toThrow(new Error(`non-ASCII character in string: ${chr} (line 1, column 5)`))
    })
  })

  describe('escapes', () => {
    test('parsing a null byte escape sequence', () => {
      expect(binmark.parse('00 \\0 \\00 \\000')).toEqual([
        0x00, 0x00, 0x00, 0x00
      ])
    })

    test('parsing octal escape sequences', () => {
      expect(binmark.parse('\\12 \\020 \\040 \\377')).toEqual([
        0x0a, 0x10, 0x20, 0xff
      ])
    })

    test('parsing a CR LF escape sequence', () => {
      expect(binmark.parse(' \\r \\n')).toEqual([0x0d, 0x0a])
    })

    test('parsing octal escapes inside a string', () => {
      expect(binmark.parse('"A\\043B\\012"')).toEqual([
        0x41, 0x23, 0x42, 0x0a
      ])
    })

    test('parsing octal escapes that end before the third digit', () => {
      expect(binmark.parse('\\1\\2 \\1.5 "\\128"')).toEqual([
        0x01, 0x02, 0x01, 0x05, 0x0a, 0x38
      ])
    })

    test('parsing an octal escape followed by another octal digit', () => {
      expect(binmark.parse('\\04141')).toEqual([0x21, 0x41])
    })

    test('parsing an octal escape sequence greater than 255', () => {
      expect(() => {
        binmark.parse('\\400')
      }).toThrow('octal escape sequence is greater than 255: \\400')
    })

    test('parsing an escape that we don\'t recognise', () => {
      expect(() => {
        binmark.parse('01 \\D')
      }).toThrow('invalid escape sequence: D')
    })

    test('parsing an escape with nothing after it', () => {
      expect(() => {
        binmark.parse('01 \\')
      }).toThrow('missing character after escape')
    })
  })

  describe('invalid characters', () => {
    test('parsing a string with a G in it', () => {
      expect(() => {
        binmark.parse('CC DD EE FF GG')
      }).toThrow('unrecognised character in input: G')
    })

    test('parsing a string with an S in it', () => {
      expect(() => {
        binmark.parse('01 02 S 03')
      }).toThrow('unrecognised character in input: S')
    })
  })
})

describe('parse error positions', () => {
  test.each([
    ['Z', 1, 1],
    ['# comment\r\n  0Z', 2, 4],
    ['00\r\rF', 3, 2],
    ['01\n02 %0000 0010', 2, 4],
    ['00 %000000001', 1, 4],
    ['00 %00000012', 1, 12],
    ['.42 .Z', 1, 6],
    ['00\n.', 2, 2],
    ['.42 .256 ', 1, 5],
    ['00\n  .-129', 2, 3],
    ['.1-.-', 1, 6],
    ['00 .--1', 1, 6],
    ['00 \\400', 1, 4],
    ['"a\nb\\q"', 2, 3],
    ['\\n \\', 1, 5],
    ['01\n02 "AB\n03\n', 2, 4],
    ['"one\ntwo" G', 2, 6],
    ['# Café ☕\n"café"', 2, 5],
    ['01 "😀"', 1, 5]
  ])('reports the location in %j', (input, line, column) => {
    expect(() => binmark.parse(input)).toThrow(`(line ${line}, column ${column})`)
  })
})

describe('testing parsing binmark to a hex string', () => {
  test('parsing two numbers in hex separated with the default separator', () => {
    expect(binmark.parseToHex('10 02')).toEqual('10 02')
  })

  test('parsing three numbers in hex separated with a colon', () => {
    expect(binmark.parseToHex('01 02 03', ':')).toEqual('01:02:03')
  })
})

describe('testing parsing binmark to comma-separated hex', () => {
  test('parsing three numbers in hex separated with a space', () => {
    expect(binmark.parseToCommaHex('01 02 FF')).toEqual('0x01, 0x02, 0xff')
  })
})

describe('testing parsing binmark to a Uint8Array', () => {
  test('returns a plain Uint8Array for mixed input', () => {
    const bytes = binmark.parseToUint8Array('00 "A" .128 FF')
    expect(bytes.constructor).toBe(Uint8Array)
    expect(bytes).toEqual(new Uint8Array([0, 65, 128, 255]))
  })

  test('can be passed to web APIs without a cast', async () => {
    const blob = new Blob([binmark.parseToUint8Array('01 02 FF')])
    expect(Array.from(new Uint8Array(await blob.arrayBuffer()))).toEqual([0x01, 0x02, 0xFF])
  })

  test('returns an empty array for empty input', () => {
    expect(binmark.parseToUint8Array('')).toEqual(new Uint8Array(0))
  })

  test('rejects invalid byte values', () => {
    expect(() => binmark.parseToUint8Array('.256')).toThrow('8-bit integer is greater than 255: 256')
  })
})

describe('testing parsing binmark to a Buffer object', () => {
  test('parsing three numbers in hex separated with a space', () => {
    const bytes = Buffer.from([0x01, 0x02, 0xFF])
    expect(binmark.parseToBuffer('01 02 FF')).toEqual(bytes)
  })
})

// These are from https://github.com/njh/binmark/tree/main/tests
describe('fixture files shared with the C version', () => {
  const names = readdirSync(fixturesDir)
    .filter(filename => filename.endsWith('.bm'))
    .map(filename => filename.slice(0, -3))

  test.each(names)('%s', (name) => {
    const bm = readFixture(`${name}.bm`)

    if (existsSync(resolve(fixturesDir, `${name}.error`))) {
      // The wording of the error messages is different in the C version
      expect(() => binmark.parse(bm)).toThrow()
    } else {
      const expected = readFixture(`${name}.expect`).replace(/\s/g, '')
      expect(binmark.parseToHex(bm, '')).toEqual(expected)
    }
  })
})
