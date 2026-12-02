// Spoken announcements with the browser's built-in Web Speech API (no server, no cost).
// The voice depends on the device: we pick the best-sounding English female voice that is installed
// (for example "Microsoft Aria / Jenny Online (Natural)" on Edge, "Google US English" on Chrome, "Samantha" on Apple devices).

const FEMALE_HINTS = ['aria', 'jenny', 'sonia', 'libby', 'michelle', 'ava', 'emma', 'zira', 'hazel', 'samantha', 'karen', 'moira', 'tessa', 'serena', 'susan', 'victoria', 'female', 'google us english', 'google uk english female']
const MALE_HINTS = ['david', 'mark', 'guy', 'ryan', 'george', 'james', 'daniel', 'alex', 'fred', 'ricardo', 'thomas', 'brian', 'eric', 'roger', 'steffan', 'male']

export const canSpeak = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    const synth = window.speechSynthesis
    const now = synth.getVoices()
    if (now.length) return resolve(now)
    const done = () => resolve(synth.getVoices())
    synth.addEventListener('voiceschanged', done, { once: true })
    window.setTimeout(done, 1500)
  })
}

function score(v: SpeechSynthesisVoice): number {
  const name = v.name.toLowerCase()
  const lang = v.lang.toLowerCase().replace('_', '-')
  let s = 0
  if (name.includes('natural') || name.includes('online')) s += 4
  if (FEMALE_HINTS.some((h) => name.includes(h))) s += 3
  if (MALE_HINTS.some((h) => new RegExp(`\\b${h}\\b`).test(name)) && !name.includes('female')) s -= 6
  if (lang === 'en-us' || lang === 'en-ph') s += 1
  return s
}

function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  return voices
    .filter((v) => v.lang.toLowerCase().startsWith('en'))
    .sort((a, b) => score(b) - score(a))[0]
}

export async function speak(text: string): Promise<void> {
  if (!canSpeak()) return
  const synth = window.speechSynthesis
  synth.cancel()
  const voice = pickVoice(await loadVoices())
  const utterance = new SpeechSynthesisUtterance(text)
  if (voice) {
    utterance.voice = voice
    utterance.lang = voice.lang
  } else {
    utterance.lang = 'en-US'
  }
  utterance.rate = 0.95
  utterance.pitch = 1
  synth.speak(utterance)
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel()
}

const titleCase = (s: string) => s.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase())

/** What the client hears when the admin has released the borrowed item. */
export function releasedMessage(r: { name: string; summary: string | null }): string {
  const first = titleCase(r.name.trim().split(/\s+/)[0] ?? '')
  const item = r.summary && r.summary.length <= 60 ? ` ${r.summary.toLowerCase()}` : ''
  return `Good day${first ? `, ${first}` : ''}. Your item is ready. The I T S D admin has released your borrowed${item || ' equipment'}. Please return it to the I T S D office when you are done. Thank you.`
}

/** What the client hears when the technician finished the service request (it depends on the section that handled it). */
export function completedMessage(r: { name: string; section?: string | null }): string {
  const first = titleCase(r.name.trim().split(/\s+/)[0] ?? '')
  const greeting = `Good day${first ? `, ${first}` : ''}.`
  const section = (r.section ?? '').toLowerCase()
  const closing = 'Please confirm on this page that you received it. Thank you.'

  if (section.includes('hardware')) {
    return `${greeting} Good news! Your equipment has been repaired by the Hardware Section and is ready for pick up at the I T S D office. ${closing}`
  }
  if (section.includes('software')) {
    return `${greeting} Good news! Your software concern has been resolved by the Software Section. Your unit is ready for you. ${closing}`
  }
  if (section.includes('web')) {
    return `${greeting} Good news! Your web service request has been completed by the Web Section. Everything is up and running. ${closing}`
  }
  return `${greeting} Good news! Your service request has been completed by the I T S D. It is ready for you. ${closing}`
}

interface Announceable {
  kind: string
  status: string
  name: string
  summary: string | null
  section?: string | null
}

/** The line to speak for this ticket right now, or null when there is nothing to announce. */
export function announcementFor(r: Announceable): string | null {
  if (r.kind === 'borrow-slip' && r.status === 'released') return releasedMessage(r)
  if (r.kind === 'service-request' && r.status === 'completed') return completedMessage(r)
  return null
}
