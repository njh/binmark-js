binmark.js
==========

[![CI](https://github.com/njh/binmark-js/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/njh/binmark-js/actions/workflows/ci.yml)

_binmark_ is a markup language and TypeScript / JavaScript library for describing
binary files, which is easier to read and write than a continuous stream of
hexadecimal characters.


The following characters are supported:

| Character     | Description                                                    |
|---------------|----------------------------------------------------------------|
| 0-9 and a-f   | A byte as hexadecimal. Must be two characters long.            |
| %nnnnnnnn     | A byte as binary, for flags and bitmaps. Must be eight digits. |
| Whitespace    | Ignored                                                        |
| Colon or Dash | Ignored - useful for improving readability                     |
| .nnn          | An 8-bit decimal integer                                       |
| ""            | A string of ASCII characters                                   |
| #             | The start of a comment - the rest of the line is ignored       |
| \             | Escape sequences (\0 \a \b \f \n \r \t \v and octal like \043) |

This is only a summary. See [GRAMMAR.md](https://github.com/njh/binmark/blob/main/GRAMMAR.md)
for the authoritative definition of the language.


Installation
------------

    npm install binmark

TypeScript type definitions are included.


Getting Started
---------------

A template literal is a good way to describe some binary data in the middle of your code:

```js
import { parseToBuffer } from 'binmark'

const packet = parseToBuffer(String.raw`
  cd7b       # UDP Source Port
  0035       # UDP Destination Port
  00 .14     # Length (14 bytes)
  0000       # Checksum (not used)
  "Hello\n"  # Payload
`)

console.log(packet)  // <Buffer cd 7b 00 35 00 0e 00 00 48 65 6c 6c 6f 0a>
```

The `String.raw` stops JavaScript from processing the backslashes, so that escape
sequences like `\n` and `\043` are left for _binmark_ to deal with.

To keep the binary data in a separate file, read it in as text first:

```js
import { readFileSync } from 'fs'
import { parseToHex } from 'binmark'

const text = readFileSync('tests/fixtures/mqtt_publish.bm', 'utf8')

console.log(parseToHex(text))  // 30 11 00 04 74 65 73 74 68 65 6c 6c 6f 20 77 6f 72 6c 64
```

If you are using CommonJS, replace the `import` with `require`:

```js
const { parseToHex } = require('binmark')
```

An `Error` is thrown if the input isn't valid. See [API](#api) for the other output formats.


Example
-------

Given the following sample input file, which is reasonably easy to read:

    30             # Packet Type 3: Publish
    .17            # Remaining length (17 bytes)
    0004           # Topic name length
    "test"         # Topic name
    "hello world"  # Payload

The resulting hexadecimal would be:

    30 11 00 04 74 65 73 74
    68 65 6c 6c 6f 20 77 6f
    72 6c 64


More examples
-------------

Some examples of real-world file formats and network packets:

* [GIF image](/tests/fixtures/3x5_gif_image.bm) - a tiny black and white image, with every field explained
* [PGM image](/tests/fixtures/pgm_feep.bm) - a greyscale image, laid out so that you can see the picture in the hexadecimal
* [PBM image](/tests/fixtures/pbm_smiley.bm) - a black and white image, laid out so that you can see the picture in the binary
* [DNS response](/tests/fixtures/ipv4_dns_packet.bm) - an Ethernet frame containing the IPv4 address of google.com
* [MQTT connect packet](/tests/fixtures/mqtt_connect.bm) - as sent by the `mosquitto_pub` command


API
---

Parse errors include a one-based line and column. For example, `parse('00\n0Z')`
throws `got non-hex digit after hex digit: Z (line 2, column 2)`.

`parse(input: string): number[]`  
Parses binmark text and returns the output as an array of byte values (`0-255`).

`parseToHex(input: string, separator?: string): string`  
Parses binmark text and returns lowercase hexadecimal bytes as a string joined by `separator` (default: a space).

`parseToCommaHex(input: string): string`  
Parses binmark text and returns a comma-separated hex list as a string like `0x30, 0x11, 0x00`.

`parseToBuffer(input: string): Buffer`  
Parses binmark text and returns a Node.js `Buffer`.

`parseToUint8Array(input: string): Uint8Array<ArrayBuffer>`\
Parses binmark text and returns a plain `Uint8Array`, which can be passed directly to web APIs such as `Blob` and `fetch`.

Default export: `parse`.


But why?
--------

I created _binmark_ after writing test cases for my Arduino IPv6 library, EtherSia,
started to result in long strings of hexadecimal characters in my code. I 
decided that these would be better in separate external files and realised that I had the 
freedom to decide on the file format, to make them easier to read and write.

A long stream of hexadecimal is difficult to both read and write - particularly picking 
out the different fields and sections. Adding some whitespace, punctuation and 
comments makes it much easier.

Possible uses:

* Describing expected data for automated tests
* Creating new file formats before tools to generate them exist
* Documenting a data structure in a human-readable way
* An alternative to using a hex editor


Design Decisions
----------------

This was my thought process while designing _binmark_:

* Readable and concise to write for humans
* Simple for a machine to parse and convert
* Streamable - doesn't require input to be loaded into a buffer before parsing
* ASCII input - try to avoid potential weird character-set problems
* Not so complex that there wouldn't be other implementations in other languages


Other Languages
---------------

* C/C++: https://github.com/njh/binmark
* Python: https://github.com/njh/python-binmark
* Ruby: https://github.com/njh/ruby-binmark


License
-------

`binmark` is licensed under the terms of the MIT license.
See the file [LICENSE](/LICENSE.md) for details.


Contact
-------

* Author:    Nicholas J Humfrey
