import binmark from 'binmark'

const inputElement = document.getElementById('input')
const outputElement = document.getElementById('output')
const errorElement = document.getElementById('error')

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
    document.getElementById('bytes').innerText = bytes.length + ' bytes'
  } catch (error) {
    console.log(error)
    errorElement.innerText = error
  }
}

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
