import * as binmark from 'binmark'
//import { Blob } from 'buffer'

const inputElement = document.getElementById('input')
const outputElement = document.getElementById('output')
const errorElement = document.getElementById('error')
const downloadButton = document.getElementById('output-download')

function updateOutput () {
  const input = inputElement.value

  try {
    const bytes = binmark.parse(input)
    let table = '<table><tbody>'
    for (let i = 0; i < bytes.length; i += 16) {
      const row = bytes.slice(i, i + 16)
      const offset = i.toString(16).padStart(4, '0')
      table += '<tr>'
      table += `<th class="line-number" data-line-number="${offset}"></th>`
      table += '<td>' + row.map(b => b.toString(16).padStart(2, '0')).join(' ') + '</td>'
      table += '</tr>'
    }
    table += '</tbody></table>'

    outputElement.innerHTML = table
    errorElement.innerText = ''
    inputElement.setAttribute('aria-invalid', 'false')
    document.getElementById('bytes').innerText = bytes.length + ' bytes'
    downloadButton.disabled = false
  } catch (error) {
    errorElement.innerText = error
    inputElement.setAttribute('aria-invalid', 'true')
    downloadButton.disabled = true
  }
}

function bufferToURL (buffer) {
  return URL.createObjectURL(
    new Blob([buffer], { type: 'application/octet-stream' })
  )
}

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

let debounceTimer = null
inputElement.addEventListener('input', (event) => {
  // Cancels the setTimeout method execution
  if (debounceTimer) {
    clearTimeout(debounceTimer)
  }

  // Executes the func after delay time
  debounceTimer = setTimeout(() => {
    debounceTimer = null
    updateOutput()
  }, 300)
})

updateOutput()

// Set focus on end of text
const end = inputElement.value.length
inputElement.setSelectionRange(end, end)
inputElement.focus()
