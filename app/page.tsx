import StudioPreview from '@/components/StudioPreview'
import Nav from '@/components/Nav'
import MotionRoot from '@/components/MotionRoot'
import PriceDial from '@/components/PriceDial'
import Closing from '@/components/Closing'
import Footer from '@/components/Footer'
import WaveTerrain from '@/components/WaveTerrain'
import Showcase from '@/components/landing/Showcase'
import Features from '@/components/landing/Features'
import DevSection from '@/components/landing/DevSection'
import landing from '@/components/landing/landing.module.css'

/** Every section opens the same way: a ruled label, a two-part headline, one short supporting line. */
function SectionHead({ id, label, aside, title, payoff, children }: {
  id: string
  label: string
  aside?: string
  title: string
  payoff: string
  children: React.ReactNode
}) {
  return (
    <header className="shead" data-reveal>
      <div className="shead-rule">
        <span>{label}</span>
        {aside && <span className="hide-sm">{aside}</span>}
      </div>
      <div className="shead-body">
        <h2 id={id}>
          {title} <span className="grad-text">{payoff}</span>
        </h2>
        <p>{children}</p>
      </div>
    </header>
  )
}

/** Each figure is a row of the comparison table on /pricing. */
const STATS = [
  ['Free storage on Creator, no card', '100', 'GB'],
  ['Per upload, resumable in parts', '50', 'GB'],
  ['Top streaming resolution, on Studio', '8', 'K'],
  ['Bandwidth fees, on every plan', '$0', ''],
]

export default function Home() {
  return (
    <>
      <MotionRoot />
      <Nav />
      <main id="top">
        <StudioPreview />

        {/* straight after the hero, and deliberately tall: the field needs room between the headline and the figures */}
        <section className="engine" id="engine" aria-labelledby="engine-title">
          <WaveTerrain />
          <div className="engine-inner">
            <header className="shead" data-reveal>
              <div className="shead-rule">
                <span>Engine</span>
                <span className="hide-sm">Move your cursor across the field</span>
              </div>
              <div className="shead-body">
                <h2 id="engine-title">
                  A realtime pipeline, <span className="grad-text">tuned to the millisecond.</span>
                </h2>
                <p>Parallel encoding ladders, uploads that survive a dropped connection, and a player that reports every stall.</p>
              </div>
            </header>
            <div className="stats" data-reveal>
              {STATS.map(([label, value, unit]) => (
                <div className="stat" key={label}>
                  <p>{label}</p>
                  <div className="stat-num">
                    {value}
                    <em>{unit}</em>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className={`section ${landing.tight}`} id="features" aria-labelledby="how-title">
          <SectionHead id="how-title" label="How it works" title="From raw file" payoff="to a player you can share.">
            Three steps, one workspace.
          </SectionHead>
          {/* the reveal sits on a wrapper: Showcase re-renders its own class list, which would drop the reveal class */}
          <div data-reveal>
            <Showcase />
          </div>
        </section>

        <section className={`section ${landing.tight}`} id="platform" aria-labelledby="platform-title">
          <SectionHead id="platform-title" label="Platform" title="Everything between" payoff="upload and play.">
            Included on every plan.
          </SectionHead>
          <Features />
        </section>

        <section className={`section ${landing.tight}`} id="developers" aria-labelledby="dev-title">
          <SectionHead id="dev-title" label="Developers" title="Three calls" payoff="from a file to a stream.">
            Copy a sample, add your key, run it.
          </SectionHead>
          <DevSection />
        </section>

        <section className={`section ${landing.tight}`} id="pricing" aria-labelledby="pricing-title">
          <SectionHead id="pricing-title" label="Pricing" title="Find the plan" payoff="that fits your library.">
            Drag to your library size. The plan and price follow.
          </SectionHead>
          <div data-reveal>
            <PriceDial />
          </div>
        </section>

        <Closing />
      </main>
      <Footer />
    </>
  )
}
