// File URLs cannot fetch adjacent JSON. Read only files the visitor picks.
export function openLocal(root, read, sample) {
  const component = root.querySelector('[data-event]')
  const status = root.querySelector('[role=status]')
  const result = root.querySelector('output')
  const open = root.querySelector('header button')
  const reset = root.querySelector('[data-reset]')
  const picker = root.querySelector('input[type=file]')
  const save = root.querySelector('[data-save]')
  const source = root.querySelector('[data-source]')
  let revision = 0
  let edits

  function show(text, name) {
    const options = read(text)
    component.configure(options)
    component.hidden = false
    source.textContent = name || 'Sample data'
    reset.disabled = !name
    status.textContent = ''
    result.textContent = ''
    edits = undefined
    if (save) save.disabled = true
  }

  open.textContent = 'Open JSON'
  open.onclick = () => picker.click()
  picker.onchange = async () => {
    const file = picker.files[0]
    picker.value = ''
    if (!file) return
    const ticket = ++revision
    try {
      if (file.size > 65536) throw Error('Choose a JSON file up to 64 KiB.')
      const text = await file.text()
      if (ticket === revision) show(text, file.name)
    } catch (error) {
      if (ticket !== revision) return
      reset.disabled = false
      status.textContent = error instanceof DOMException ? 'Cannot read this file. Choose another.' : error.message
    }
  }
  reset.onclick = () => {
    revision++
    show(sample)
    open.focus()
  }
  component.addEventListener(component.dataset.event, ({detail}) => {
    reset.disabled = false
    result.textContent = JSON.stringify(detail, null, 2)
    if (!save || !detail?.items) return
    const next = JSON.stringify({items:detail.items})
    save.disabled = true
    try {
      read(next)
      edits = next
      save.disabled = false
      status.textContent = ''
    } catch (error) {
      status.textContent = error.message
    }
  })
  if (save) save.onclick = () => {
    const link = document.createElement('a')
    link.download = 'inventory.json'
    link.href = URL.createObjectURL(new Blob([edits], {type:'application/json'}))
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  root.dataset.local = ''
  show(sample)
}
