import { Phone, Stage } from '../../kit'
import draw from './draw.png'
import drawDark from './draw-dark.png'
import './hero.css'

// Snip's Devpost gallery image. A brand moment: the cutting-mat green is the
// ground, the wordmark sits left, and the real cutting screen (scissors four
// snips into the tree, aiming the next) is the hero phone, pinned top and
// running off the bottom.
// The satellite is a Reddit comment carrying the spoiler-free share line; it
// straddles the phone's left edge over the mat. Real words: the name, the
// line, the comment.

function Mascot() {
  return (
    <svg viewBox="0 0 64 64" className="sh-mascot" aria-hidden>
      <g strokeLinecap="round">
        <path d="M30 34 L12 6" stroke="#ffffff" strokeWidth="7" />
        <path d="M34 34 L52 6" stroke="#ffffff" strokeWidth="7" />
        <circle cx="20" cy="50" r="9" fill="none" stroke="#ff6b35" strokeWidth="5" />
        <circle cx="44" cy="50" r="9" fill="none" stroke="#ff6b35" strokeWidth="5" />
        <path d="M28 38 L23 43 M36 38 L41 43" stroke="#ff6b35" strokeWidth="5" />
      </g>
      <circle cx="32" cy="34" r="9" fill="#ff6b35" />
      <circle cx="29" cy="32.5" r="1.6" fill="#121213" />
      <circle cx="35" cy="32.5" r="1.6" fill="#121213" />
      <path d="M29 36.5 Q32 39.5 35 36.5" stroke="#121213" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </svg>
  )
}

// `&dark` in the capture URL films the dark-mode variant (the demo video's opening card)
const dark = new URLSearchParams(location.search).has('dark')

export default function SnipHero() {
  return (
    <Stage width={1200} height={800} className="sh-stage">
      {() => (
        <div className="sh-ground" data-dark={dark || undefined}>
          <div className="sh-copy">
            <div className="sh-mark">
              <Mascot />
              <span>Snip</span>
            </div>
            <p className="sh-line">Fold the paper. Snip a&nbsp;shape. Unfold to match.</p>
            <p className="sh-sub">A daily paper-cutting puzzle for Reddit</p>
          </div>

          <Phone width={372} frame="pro" dark={dark} wallpaper={dark ? '#121213' : '#faf8f3'} className="sh-phone">
            <img src={dark ? drawDark : draw} alt="" className="sh-screen" />
          </Phone>

          <div className="sh-comment">
            <span className="sh-avatar" />
            <div>
              <p className="sh-meta">
                <b>u/you</b> · just now
              </p>
              <p className="sh-share">✂️ Snip #3 · 2/6 🟨🟩 · ✂ 7 snips · −1 ⛳</p>
            </div>
          </div>
        </div>
      )}
    </Stage>
  )
}
