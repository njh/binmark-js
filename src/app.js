import * as binmark from 'binmark'

const examplesElement = document.getElementById('examples')
const inputElement = document.getElementById('input')
const outputElement = document.getElementById('output')
const errorElement = document.getElementById('error')
const downloadButton = document.getElementById('output-download')

const examples = {
  'MQTT publish packet': new URL('./examples/mqtt_publish.bm', import.meta.url),
  'MQTT connect packet': new URL('./examples/mqtt_connect.bm', import.meta.url),
  'DNS response': new URL('./examples/ipv4_dns_packet.bm', import.meta.url),
  'GIF image': new URL('./examples/3x5_gif_image.bm', import.meta.url),
  'PGM image': new URL('./examples/pgm_feep.bm', import.meta.url)
}

// Parse the input and display the bytes as a table of hex, or display an error
function updateOutput () {
  const input = inputElement.value

  try {
    const bytes = binmark.parse(input)
    let table = '<table><tbody>'

    // Each row is the offset in hex, up to 16 bytes, and then the same bytes as ASCII
    for (let i = 0; i < bytes.length; i += 16) {
      const row = bytes.slice(i, i + 16)
      const hex = row.map(b => b.toString(16).padStart(2, '0'))
      // Printable characters are escaped as HTML, and anything else is a dot
      const ascii = row.map(b => b >= 32 && b <= 126 ? `&#${b};` : '.').join('')
      const offset = i.toString(16).padStart(4, '0')
      table += '<tr>'
      table += `<th class="line-number" data-line-number="${offset}"></th>`
      // Two groups of 8 bytes, so that the second wraps if there isn't enough space
      table += `<td><span>${hex.slice(0, 8).join(' ')}</span> <span>${hex.slice(8).join(' ')}</span></td>`
      table += `<td class="ascii">${ascii}</td>`
      table += '</tr>'
    }
    table += '</tbody></table>'

    outputElement.innerHTML = table
    errorElement.innerText = ''
    inputElement.setAttribute('aria-invalid', 'false')
    document.getElementById('bytes').innerText = bytes.length + (bytes.length === 1 ? ' byte' : ' bytes')
    downloadButton.disabled = bytes.length === 0
  } catch (error) {
    // Keep displaying the last valid result, but don't allow it to be downloaded
    errorElement.innerText = error
    inputElement.setAttribute('aria-invalid', 'true')
    downloadButton.disabled = true
  }
}

// Create a temporary URL for the bytes, so that they can be downloaded
function bufferToURL (buffer) {
  return URL.createObjectURL(
    new Blob([buffer], { type: 'application/octet-stream' })
  )
}

// Download the bytes as a file, by clicking on a hidden link
function downloadOutput () {
  try {
    const input = inputElement.value
    const output = binmark.parseToBuffer(input)
    const element = document.createElement('a')
    element.setAttribute('href', bufferToURL(output))
    element.setAttribute('download', 'binmark-output.bin')
    element.style.display = 'none'

    document.body.appendChild(element)
    element.click()
    document.body.removeChild(element)
  } catch (error) {
    window.alert('Failed to create download: ' + error)
  }
}
downloadButton.addEventListener('click', downloadOutput)

// Wait until there has been no typing for 300ms before updating the output
let debounceTimer = null
inputElement.addEventListener('input', (event) => {
  // Still typing, so start waiting again
  if (debounceTimer) {
    clearTimeout(debounceTimer)
  }

  debounceTimer = setTimeout(() => {
    debounceTimer = null
    updateOutput()
  }, 300)
})

// Tab types a tab character, instead of moving to the next control.
// Pressing Escape first turns this off, so that keyboard users can still leave the box
let escapePressed = false
inputElement.addEventListener('keydown', (event) => {
  if (event.key === 'Tab' && !event.shiftKey && !event.altKey && !escapePressed) {
    event.preventDefault()
    // Deprecated, but it is the only way to insert text without breaking undo
    document.execCommand('insertText', false, '    ')
  }
  escapePressed = event.key === 'Escape'
})

for (const name of Object.keys(examples)) {
  examplesElement.add(new window.Option(name))
}

// Fetch the chosen example and replace the input with it, in a way that can be undone
async function loadExample () {
  const url = examples[examplesElement.value]
  examplesElement.selectedIndex = 0

  try {
    const response = await window.fetch(url)
    if (!response.ok) {
      throw new Error('HTTP status ' + response.status)
    }
    const text = await response.text()

    inputElement.focus()
    inputElement.select()
    document.execCommand('insertText', false, text)
    inputElement.scrollTop = 0
  } catch (error) {
    window.alert('Failed to load example: ' + error)
  }
}
examplesElement.addEventListener('change', loadExample)

// Display the result for the example that is already in the input box
updateOutput()

// After pressing Back, the browser restores the earlier input once this script has run
window.addEventListener('pageshow', updateOutput)

// Set focus on end of text
const end = inputElement.value.length
inputElement.setSelectionRange(end, end)
inputElement.focus()
