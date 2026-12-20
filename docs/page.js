// Select the operating system locally. Never ask for the graphics card model.
const byId = (id) => document.getElementById(id)
const platforms = byId('platforms')
const guide = byId('guide')
const primary = byId('download')
const choices = [...platforms.querySelectorAll('[data-os]')]
const system = navigator.userAgentData?.platform || navigator.platform || ''
const ua = navigator.userAgent
const mobile =
  navigator.userAgentData?.mobile ||
  /Android|iPhone|iPad|iPod/i.test(ua) ||
  (/Mac/i.test(system) && navigator.maxTouchPoints > 1)
const unsupported = /CrOS|Win32; x86|Linux (?:arm|aarch64)/i.test(ua + ' ' + system)
const detected =
  mobile || unsupported
    ? null
    : /^Win/i.test(system)
      ? 'Windows'
      : /^Mac/i.test(system)
        ? 'Mac'
        : /^Linux/i.test(system)
          ? 'Linux'
          : null
const systems = {
  Windows: {
    one: 'Right-click {file} and choose Extract All.',
    two: 'Double-click Play Breakline in the new folder. Keep its window open.',
    files:
      'In Downloads, right-click {file} and choose Extract All. Open the new folder. Double-click Play Breakline.cmd. Windows may hide the .cmd ending.',
  },
  Mac: {
    one: 'Double-click {file} or open the folder if it’s already unzipped.',
    two: 'Double-click Play Breakline in the folder. Leave Terminal open.',
    files:
      'Open Downloads in Finder. If you see {file}, double-click it. Open the extracted folder and double-click Play Breakline.command.',
  },
  Linux: {
    one: 'Extract {file} and open the extracted folder in a terminal.',
    two: 'Run sh "Play Breakline.sh" in that folder. Keep the terminal open.',
    files:
      'Extract the entire ZIP with file permissions preserved. Open a terminal in the folder containing Play Breakline.sh. Run sh "Play Breakline.sh".',
  },
}
let chosen
function select(platform) {
  chosen = choices.find((a) => a.dataset.os === platform)
  if (!chosen) return
  const os = platform.split('-')[0]
  const data = systems[os]
  const filename = chosen.href.split('/').pop()
  const instruction = (text) => text.replace('{file}', filename)
  primary.title = filename
  primary.href = chosen.href
  byId('downloadLabel').textContent = 'Download for ' + os
  byId('step1').textContent = instruction(data.one)
  byId('step2').textContent = data.two
  byId('files').textContent = instruction(data.files) + ' Keep Play Breakline next to the Game folder.'
  byId('status').textContent = ''
  byId('other').hidden = false
  byId('getIcon').removeAttribute('hidden')
  byId('copyIcon').setAttribute('hidden', '')
}
function guideFor(section) {
  for (const item of guide.querySelectorAll('details')) item.open = item.id === section
  guide.showModal()
}
function nextStep() {
  byId('status').textContent =
    chosen.dataset.os === 'Windows'
      ? 'Next, right-click the ZIP and choose Extract All.'
      : 'Next, open ' + primary.title + ' in Downloads.'
}
async function copyPage() {
  const link = new URL('./', location.href).href
  try {
    await navigator.clipboard.writeText(link)
    byId('status').textContent = 'Link copied. Open it on your computer.'
  } catch {
    window.prompt('Copy this link and open it on your computer.', link)
  }
}
select(detected)
if (!chosen) {
  primary.href = '#platforms'
  primary.setAttribute('role', 'button')
  primary.addEventListener('keydown', (e) => {
    if (!chosen && e.key === ' ') {
      e.preventDefault()
      primary.click()
    }
  })
  if (mobile || unsupported) {
    byId('getIcon').setAttribute('hidden', '')
    byId('copyIcon').removeAttribute('hidden')
    byId('downloadLabel').textContent = 'Copy page link'
    byId('context').textContent = mobile
      ? 'Free to play · Touch controls available'
      : 'Free to play · WebGL 2 required'
  } else {
    byId('context').textContent = 'Free to play · Desktop and touch controls'
    byId('other').hidden = false
  }
}
primary.addEventListener('click', (e) => {
  if (!chosen) {
    e.preventDefault()
    if (mobile || unsupported) copyPage()
    else platforms.showModal()
  } else nextStep()
})
byId('other').onclick = () => platforms.showModal()
for (const option of choices)
  option.onclick = () => {
    select(option.dataset.os)
    primary.removeAttribute('role')
    platforms.close()
    nextStep()
  }
for (const d of [platforms, guide]) {
  d.querySelector('.close').onclick = () => d.close()
  d.addEventListener('click', (e) => {
    if (e.target !== d) return
    const r = d.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      d.close()
  })
}
byId('help').onclick = () => guideFor('start')
byId('more').onclick = () => guideFor('install')
for (const id of ['actions', 'help', 'more', 'other']) byId(id).hidden = false
