import Glyph, { type GlyphName } from './Glyph'
import styles from './landing.module.css'

/** What every workspace gets: a title and one line each. Every line matches a row of the comparison table on /pricing. */
const FEATURES: { icon: GlyphName; title: string; text: string }[] = [
  { icon: 'upload', title: 'Resumable uploads', text: 'Up to 50 GB a file. A dropped connection picks up where it stopped.' },
  { icon: 'layers', title: 'Adaptive streaming', text: 'Every video plays at the quality each viewer’s connection can hold.' },
  { icon: 'captions', title: 'Automatic captions', text: 'Generated for you, or upload your own.' },
  { icon: 'shield', title: 'Review queue', text: 'New uploads wait until someone approves them.' },
  { icon: 'link', title: 'Links and embeds', text: 'One player for every page, with links that can expire.' },
  { icon: 'chart', title: 'Analytics', text: 'Views, watch time and drop-off, by country and device.' },
]

export default function Features() {
  return (
    <div className={styles.scope}>
      <div className={styles.features} data-reveal>
        {FEATURES.map((f) => (
          <article key={f.title} className={`${styles.feature} spot`}>
            <span className={styles.fIcon}>
              <Glyph name={f.icon} size={19} />
            </span>
            <h3>{f.title}</h3>
            <p>{f.text}</p>
          </article>
        ))}
      </div>
      <div className={styles.afterGrid} data-reveal>
        <a href="/pricing#compare" className="link-arrow">
          Compare plans
          <svg className="arrow" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 8h9m-4-4 4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </div>
    </div>
  )
}
