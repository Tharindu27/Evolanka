import Link from 'next/link';

import Footer from '@/components/common/footer';
import ProviderAuthLink from '@/components/common/provider-common/auth-link';
import ProviderNavbar from '@/components/common/provider-common/navbar';
import type { RoleLandingContent } from '@/data/provider-landing-data';
import { Reveal } from '@/components/home/motion';
import StatsBand, { CountUpText } from '@/components/home/stats-band';

import Icon from './icons';
import { BenefitCard, CtaBand, Faq, HowItWorks, SectionHeading } from './sections';

// "Welcome hotel owners" -> "Hotel Owners", shown large under "Welcome" in the hero.
function audienceName(eyebrow: string) {
  return eyebrow.replace(/^welcome\s+/i, '').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function RoleLanding({ content }: { content: RoleLandingContent }) {
  const backTo = `/provider/main-page/${content.slug}`;

  return (
    <main className="bg-[#f9f9ff] text-[#001a43]">
      <ProviderNavbar />

      <section className="relative isolate flex min-h-[88svh] items-center overflow-hidden pt-24">
        <div className="absolute inset-0 -z-20 bg-[#001a43]">
          <img src={content.image} alt={content.imageAlt} className="home-kenburns h-full w-full object-cover object-center" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#001a43]/80 via-[#001a43]/60 to-[#001a43]/85" />
          <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#001a43] to-transparent" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(242,196,86,0.14),transparent_40%)]" />
        </div>

        <div className="mx-auto w-full max-w-[1440px] px-4 pb-20 md:px-8 lg:px-12">
          <div className="mx-auto max-w-[1100px] text-center">
            <Reveal>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.24em] text-[#f5e6b8] backdrop-blur-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-[#c9a227]" aria-hidden="true" />
                Partner with EVOLANKA
              </span>
            </Reveal>

            <Reveal delay={120}>
              <h1 className="mt-7 text-4xl font-black leading-[1.05] tracking-[-0.05em] text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.3)] md:text-6xl lg:whitespace-nowrap lg:text-[4.5rem]">
                Welcome{' '}
                <span className="bg-gradient-to-r from-[#ffd977] to-[#c9a227] bg-clip-text text-transparent">
                  {audienceName(content.eyebrow)}
                </span>
              </h1>
            </Reveal>

            <Reveal delay={240}>
              <p className="mt-6 text-lg font-bold text-white md:text-xl">{content.title}</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-white/75 md:text-base">{content.subtitle}</p>
            </Reveal>

            <Reveal delay={360} className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <ProviderAuthLink
                href="/provider/profile/listings"
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-[#c9a227] px-7 py-3.5 text-sm font-bold text-[#001a43] shadow-[0_16px_40px_rgba(201,162,39,0.35)] transition hover:-translate-y-0.5 hover:bg-[#ffd977]"
              >
                Add Your Services
                <Icon name="arrow" className="h-4 w-4 transition group-hover:translate-x-1" />
              </ProviderAuthLink>
              <ProviderAuthLink
                href={`/provider/profile/account?backTo=${backTo}`}
                className="inline-flex items-center justify-center rounded-full border border-white/30 bg-white/10 px-7 py-3.5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                Go To Your Account
              </ProviderAuthLink>
            </Reveal>
          </div>
        </div>

        {/* Photos that take turns sliding in at the bottom corners. */}
        {(['left', 'right'] as const).map((side, sideIndex) => (
          <div
            key={side}
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-16 hidden h-48 w-64 lg:block xl:h-56 xl:w-72 ${
              side === 'left' ? 'left-8 xl:left-14' : 'right-8 xl:right-14'
            }`}
          >
            {[0, 1].map((turn) => {
              const photo = content.heroImages[turn * 2 + sideIndex];
              if (!photo) return null;
              return (
                <div
                  key={photo.image}
                  data-side={side}
                  data-turn={turn}
                  className="role-side-card absolute inset-0 overflow-hidden rounded-[26px] border border-white/30 shadow-[0_28px_60px_rgba(0,0,0,0.45)]"
                  // Turns are half a cycle apart; the right side starts a quarter cycle after the left.
                  style={{ animationDelay: `${turn * 6 + sideIndex * 3 - 12}s` }}
                >
                  <img src={photo.image} alt="" className="h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#001a43]/85 via-transparent to-transparent" />
                  <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-white backdrop-blur-md">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#ffd977]" />
                    {photo.label}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
        <div
          className="pointer-events-none absolute bottom-7 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 text-white/70"
          aria-hidden="true"
        >
          <span className="text-[10px] font-bold uppercase tracking-[0.32em]">Scroll</span>
          <span className="relative flex h-10 w-6 justify-center rounded-full border border-white/40">
            <span className="mt-2 h-2 w-1 animate-[home-scroll-dot_1.8s_ease-in-out_infinite] rounded-full bg-white" />
          </span>
        </div>
      </section>

      <StatsBand stats={content.stats} ribbon={content.audience} label={`${content.eyebrow} in numbers`} />

      <section id="overview" className="mx-auto max-w-[1440px] px-4 py-20 md:px-8 lg:px-12">
        <Reveal>
          <SectionHeading
            eyebrow={content.benefitsEyebrow}
            title={content.benefitsTitle}
            description={content.benefitsDescription}
          />
        </Reveal>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {content.benefits.map((benefit, index) => (
            <Reveal key={benefit.title} delay={index * 120} className="h-full [&>*]:h-full">
              <BenefitCard {...benefit} />
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-[#eef3ff] py-20">
        <div className="mx-auto grid max-w-[1440px] items-stretch gap-8 px-4 md:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:px-12">
          <Reveal
            from="left"
            className="rounded-[2rem] border border-[#d7e0f4] bg-white p-8 shadow-[0_18px_50px_rgba(0,26,67,0.06)] md:p-10"
          >
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#63759e]">{content.featuresEyebrow}</p>
            <h3 className="mt-4 text-3xl font-black tracking-[-0.05em] text-[#001a43] md:text-4xl">{content.featuresTitle}</h3>

            <ul className="mt-8 space-y-5">
              {content.features.map((feature, index) => (
                <Reveal as="li" key={feature.title} delay={150 + index * 90} className="flex items-start gap-4">
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#001a43] text-[#ffd977]">
                    <Icon name="check" className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-base font-bold text-[#001a43]">{feature.title}</span>
                    <span className="mt-1 block text-sm leading-6 text-[#475268]">{feature.description}</span>
                  </span>
                </Reveal>
              ))}
            </ul>
          </Reveal>

          <Reveal
            from="right"
            delay={120}
            className="relative flex flex-col justify-between overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#001a43] via-[#002d6b] to-[#001a43] p-8 text-white shadow-[0_24px_80px_rgba(0,26,67,0.22)] md:p-10"
          >
            <div
              className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#c9a227]/25 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative">
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#d7c787]">Why it pays to partner</p>
              <div className="mt-6 flex items-baseline gap-3">
                <span className="text-7xl font-black tracking-[-0.06em] text-[#ffd977] md:text-8xl">
                  <CountUpText value={content.highlight.value} />
                </span>
                <span className="text-lg font-semibold text-white/85">{content.highlight.label}</span>
              </div>
              <p className="mt-5 max-w-md text-base leading-8 text-white/75">{content.highlight.text}</p>
            </div>

            <div className="relative mt-10 flex flex-wrap gap-3">
              <Link
                href={`/provider/register?backTo=${backTo}`}
                className="btn-secondary inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white shadow-[0_18px_42px_rgba(176,141,31,0.3)] transition-all hover:-translate-y-0.5 hover:text-white"
              >
                Register now
                <Icon name="arrow" className="h-4 w-4" />
              </Link>
              <Link
                href={`/provider/login?backTo=${backTo}`}
                className="inline-flex items-center justify-center rounded-full border border-white/30 bg-white/10 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/15"
              >
                Sign in
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <Reveal>
        <HowItWorks />
      </Reveal>
      <Reveal>
        <Faq items={content.faqs} />
      </Reveal>
      <Reveal from="scale">
        <CtaBand
          eyebrow="Ready when you are"
          title={content.ctaTitle}
          description={content.ctaDescription}
          registerHref={`/provider/register?backTo=${backTo}`}
          loginHref={`/provider/login?backTo=${backTo}`}
        />
      </Reveal>

      <Footer />
    </main>
  );
}
