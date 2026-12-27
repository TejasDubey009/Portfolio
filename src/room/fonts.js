// The page does not wait for its lettering, so whatever is written into a picture waits here instead (at most 2.5 seconds).
const sheet = (el) => el.media === 'all' || new Promise((ok) => { el.addEventListener('load', ok); el.addEventListener('error', ok) })
const loaded = Promise.all([...document.querySelectorAll('link[data-fonts]')].map(sheet))
  .then(() => Promise.all(['900 40px "Public Sans"', '700 40px Caveat', '500 40px Caveat', '150px "Mrs Saint Delafield"', '150px "Mr De Haviland"'].map((f) => document.fonts.load(f, 'Tejaswi'))))
export const fonts = Promise.race([loaded, new Promise((ok) => setTimeout(ok, 2500))]).catch(() => {})
