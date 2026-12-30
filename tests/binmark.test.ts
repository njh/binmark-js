import * as binmark from '../src/binmark'
import { resolve } from 'path'
import { readFileSync } from 'fs'

function readFixture (filename: string): string {
  // FIXME: could we do this asynchronously?
  return readFileSync(
    resolve(__dirname, './fixtures/' + filename),
    'ascii'
  )
}

function testFixture (name: string, descripton: string): void {
  const bm = readFixture(`${name}.bm`)
  const expected = readFixture(`${name}.expect`)

  test(descripton, () => {
    const result = binmark.parseToHex(bm)
    expect(result).toEqual(expected)
  })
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

    test('parsing newline characters and line feeds', () => {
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
  })

  describe('8-bit decimal integers', () => {
    test('parsing positive decimal integers', () => {
      expect(binmark.parse('.0 .127 .128 .255')).toEqual([
        0, 127, 128, 255
      ])
    })

    test('parsing negative numbers (two\'s complement)', () => {
      expect(binmark.parse('.-1 .-2 .-127')).toEqual([
        0xff, 0xfe, 0x81
      ])
    })

    test('parsing an IPv4 address', () => {
      expect(binmark.parse('.192.168.1.1')).toEqual([
        192, 168, 1, 1
      ])
    })

    test('parsing a number with no valid characters', () => {
      expect(() => {
        binmark.parse('.Z')
      }).toThrow('no valid characters after start of 8-bit integer')
    })

    test('parsing a number that is greater than 255', () => {
      expect(() => {
        binmark.parse('.256')
      }).toThrow('8-bit integer is greater than 255: 256')
    })

    test('parsing a number that is less than -127', () => {
      expect(() => {
        binmark.parse('.-128')
      }).toThrow('8-bit integer is less than -127: -128')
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
      expect(binmark.parse('01"')).toEqual([0x01])
    })
  })

  describe('escapes', () => {
    test('parsing an null byte escape sequence', () => {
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

    testFixture('escapes', 'parsing all valid escape sequences')
  })

  describe('invalid characters', () => {
    test('parsing a string with a G in it', () => {
      expect(() => {
        binmark.parse('CC DD EE FF GG')
      }).toThrow('unrecognised character in input: G')
    })

    test('parsing a string with a S in it', () => {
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
    ['.42 .Z', 1, 6],
    ['00\n.', 2, 2],
    ['.42 .256 ', 1, 5],
    ['00\n  .-128', 2, 3],
    ['00 \\400', 1, 4],
    ['"a\nb\\q"', 2, 3],
    ['\\n \\', 1, 5]
  ])('reports the location in %j', (input, line, column) => {
    expect(() => binmark.parse(input)).toThrow(`at line ${line}, column ${column}`)
  })
})

describe('testing parsing binmark to a hex string', () => {
  test('parsing two numbers in hex separated with default', () => {
    expect(binmark.parseToHex('10 02')).toEqual('10 02')
  })

  test('parsing three numbers in hex separated with a colon', () => {
    expect(binmark.parseToHex('01 02 03', ':')).toEqual('01:02:03')
  })
})

describe('testing parsing binmark to comma separated hex', () => {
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

describe('more complex test cases from fixture files', () => {
  testFixture('ipv4_dns_packet', 'IPv4 DNS packet')
  testFixture('ipv6_udp_packet', 'IPv6 UDP packet')
  testFixture('mqtt_connect', 'MQTT Connect packet')
  testFixture('mqtt_publish', 'MQTT Publish packet')
  testFixture('pgm_feep', 'Binary PGM Image file')
})
