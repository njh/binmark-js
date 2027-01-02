import { Buffer } from 'buffer'

interface ParseState {
  pos: number
}

function parseError (input: string, pos: number, message: string): Error {
  // Only scan for line breaks when parsing fails.
  let line = 1
  let column = 1
  for (let i = 0; i < pos; i++) {
    if (input[i] === '\r' || input[i] === '\n') {
      if (input[i] === '\r' && input[i + 1] === '\n') {
        i++
      }
      line++
      column = 1
    } else {
      column++
    }
  }

  return new Error(`${message} (line ${line}, column ${column})`)
}

function escapeToHex (chr: string): number | undefined {
  switch (chr) {
    case 'a': return 0x07
    case 'b': return 0x08
    case 'f': return 0x0C
    case 'n': return 0x0A
    case 'r': return 0x0D
    case 't': return 0x09
    case 'v': return 0x0B
    case '\\': return 0x5C
    case '\'': return 0x27
    case '"': return 0x22
    case '?': return 0x3F
    default:
      return undefined
  }
}

function isSpace (c: string): boolean {
  return c === ' ' ||
        c === '\n' ||
        c === '\t' ||
        c === '\r' ||
        c === '\f' ||
        c === '\v'
}

function isAscii (c: string): boolean {
  return c.charCodeAt(0) <= 0x7F
}

function isDecimalChar (c: string): boolean {
  const code = c.charCodeAt(0)
  return (code >= 0x30 && code <= 0x39)
}

function isBinaryChar (c: string): boolean {
  return c === '0' || c === '1'
}

function isOctalChar (c: string): boolean {
  const code = c.charCodeAt(0)
  return (code >= 0x30 && code <= 0x37)
}

function isHexChar (c: string): boolean {
  const code = c.charCodeAt(0)
  return (code >= 0x41 && code <= 0x46) || // A-F
         (code >= 0x61 && code <= 0x66) || // a-f
         (code >= 0x30 && code <= 0x39) // 0-9
}

function parseComment (input: string, state: ParseState): void {
  while (true) {
    const chr = input[state.pos++]
    if (chr === undefined || chr === '\n' || chr === '\r') { return }
  }
}

function parseHexValue (chr: string, input: string, state: ParseState): number {
  const chr2 = input[state.pos++]
  if (chr2 === undefined) {
    throw parseError(input, state.pos - 1, 'missing second digit after hex character')
  } else if (!isHexChar(chr2)) {
    throw parseError(input, state.pos - 1, 'got non-hex digit after hex digit: ' + chr2)
  }

  return (parseInt(chr, 16) << 4) + parseInt(chr2, 16)
}

function parseBinaryValue (input: string, state: ParseState): number {
  const start = state.pos - 1
  let digits = ''

  while (state.pos < input.length && isBinaryChar(input[state.pos])) {
    digits += input[state.pos++]
  }

  if (digits.length > 8) {
    throw parseError(input, start, 'binary byte has more than eight digits')
  } else if (digits.length < 8) {
    const next = input[state.pos]
    if (next !== undefined && isDecimalChar(next)) {
      throw parseError(input, state.pos, 'got non-binary digit in binary byte: ' + next)
    } else {
      throw parseError(input, start, 'binary byte has fewer than eight digits')
    }
  }

  return parseInt(digits, 2)
}

function parseDecInteger (input: string, state: ParseState): number {
  const start = state.pos - 1
  let sign = ''
  let digits = ''

  // A dash is only a minus sign straight after the dot
  if (input[state.pos] === '-') {
    sign = '-'
    state.pos++
  }

  while (state.pos < input.length && isDecimalChar(input[state.pos])) {
    digits += input[state.pos++]
  }

  if (digits.length < 1) {
    throw parseError(input, state.pos, 'no valid characters after start of 8-bit integer')
  } else {
    const int = parseInt(sign + digits, 10)
    if (int < -128) {
      throw parseError(input, start, `8-bit integer is less than -128: ${int}`)
    } else if (int > 255) {
      throw parseError(input, start, `8-bit integer is greater than 255: ${int}`)
    } else {
      return int & 0xff
    }
  }
}

function parseOctalEscape (chr: string, input: string, state: ParseState): number {
  const start = state.pos - 2
  let digits = chr

  while (digits.length < 3) {
    const next = input[state.pos]
    if (next === undefined || !isOctalChar(next)) {
      break
    }

    digits += next
    state.pos++
  }

  const int = parseInt(digits, 8)
  if (int > 0xff) {
    throw parseError(input, start, `octal escape sequence is greater than 255: \\${digits}`)
  }

  return int
}

function parseEscape (input: string, state: ParseState): number {
  const chr = input[state.pos++]
  if (chr === undefined) {
    throw parseError(input, state.pos - 1, 'missing character after escape')
  } else if (isOctalChar(chr)) {
    return parseOctalEscape(chr, input, state)
  } else {
    const escaped = escapeToHex(chr)
    if (escaped === undefined) {
      throw parseError(input, state.pos - 1, 'invalid escape sequence: ' + chr)
    } else {
      return escaped
    }
  }
}

function parseString (input: string, state: ParseState): number[] {
  const start = state.pos - 1
  const output: number[] = []

  while (true) {
    const chr = input[state.pos++]
    if (chr === undefined) {
      // Report where the string starts, because the end of the input isn't helpful
      throw parseError(input, start, 'string is missing a closing quote')
    } else if (chr === '"') {
      break
    } else if (chr === '\\') {
      output.push(parseEscape(input, state))
    } else if (!isAscii(chr)) {
      // Get the whole character, if it is a surrogate pair
      const codePoint = input.codePointAt(state.pos - 1) as number
      throw parseError(input, state.pos - 1, 'non-ASCII character in string: ' + String.fromCodePoint(codePoint))
    } else {
      output.push(chr.charCodeAt(0))
    }
  }

  return output
}

export function parse (input: string): number[] {
  const output: number[] = []
  const state: ParseState = { pos: 0 }

  while (state.pos < input.length) {
    const chr = input[state.pos++]

    if (isSpace(chr) || chr === ':' || chr === '-') {
      // Ignore
    } else if (chr === '#') {
      // Ignore the rest of the line
      parseComment(input, state)
    } else if (isHexChar(chr)) {
      // Hex
      output.push(parseHexValue(chr, input, state))
    } else if (chr === '%') {
      // Binary
      output.push(parseBinaryValue(input, state))
    } else if (chr === '.') {
      // 8-bit Decimal Integer
      output.push(parseDecInteger(input, state))
    } else if (chr === '"') {
      // String
      for (const byte of parseString(input, state)) {
        output.push(byte)
      }
    } else if (chr === '\\') {
      // Escape
      output.push(parseEscape(input, state))
    } else {
      throw parseError(input, state.pos - 1, 'unrecognised character in input: ' + chr)
    }
  }

  return output
}

export function parseToHex (input: string, separator?: string): string {
  const array = parse(input)

  if (separator === undefined) {
    separator = ' '
  }

  return array.map(i => i.toString(16).padStart(2, '0')).join(separator)
}

export function parseToCommaHex (input: string): string {
  const array = parse(input)

  return array.map(i => '0x' + i.toString(16).padStart(2, '0')).join(', ')
}

export function parseToUint8Array (input: string): Uint8Array<ArrayBuffer> {
  return new Uint8Array(parse(input))
}

export function parseToBuffer (input: string): Buffer {
  const array = parse(input)
  return Buffer.from(array)
}

export default parse
