import Image from "next/image";
import Link from "next/link";
import { Inter } from "next/font/google";
import { BrandMark } from "@/components/brand/BrandMark";
import { StoreBadges } from "@/components/brand/StoreBadges";
import { cn } from "@/components/ui/cn";
import { PLATFORM_NAME, SITE_URL } from "@/config/site";
import { AnimatedLogo } from "./AnimatedLogo";
import { ClubFinder } from "./ClubFinder";
import type { LandingClub } from "./club-search";
import styles from "./landing.module.css";
// Unsplash, photo-1628779238951-be2c9f2a59f4 (licence Unsplash, usage commercial permis), marques du ballon remplacées par le logo BM.
import hoop from "./panier.jpg";

/** Police de cette page seulement (plan 32). */
const inter = Inter({ subsets: ["latin"], axes: ["opsz"] });

const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", name: PLATFORM_NAME, url: `${SITE_URL}/`, inLanguage: "fr" },
    { "@type": "Organization", name: PLATFORM_NAME, url: `${SITE_URL}/`, logo: `${SITE_URL}/icon-512.png` },
  ],
};

const title = "text-balance text-[37px] font-semibold leading-[1.06] tracking-[-0.042em] sm:text-5xl lg:text-[56px]";

/** Exemple de convocation dans un téléphone : décor, le texte à côté dit l'essentiel. */
function PhoneExample() {
  const row = "rounded-full py-2.5 text-center text-sm font-semibold";
  return (
    <div aria-hidden className="absolute left-1/2 top-[196px] h-[660px] w-[292px] -translate-x-1/2 rounded-[56px] bg-[linear-gradient(135deg,#d9d6d1,#8f8b86_30%,#e6e3df_52%,#8b8782_78%,#cfcbc6)] p-[11px] shadow-[0_40px_70px_rgb(0_0_0/0.18)] sm:w-[326px]">
      <div className="relative h-full overflow-hidden rounded-[46px] border-4 border-[#0b0b0c] bg-[#f3f4f7] px-3.5 pt-[52px]">
        <span className="absolute left-1/2 top-[11px] h-6 w-[84px] -translate-x-1/2 rounded-full bg-[#0b0b0c]" />
        <div className="rounded-[18px] bg-white p-4 shadow-[0_1px_3px_rgb(0_0_0/0.07)]">
          <p className="text-[12.5px] font-medium text-[#b8460f]">Convocation · Lina</p>
          <p className="mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">U13 F contre Étoile du Port</p>
          <p className="text-[12.5px] text-[#6e6e73]">Samedi, 15:00</p>
          <div className="my-3 flex flex-col gap-1.5 rounded-xl bg-[#f1f2f5] px-3 py-2.5 text-[13px] leading-normal">
            <p><span className="block text-[11.5px] text-[#6e6e73]">Rendez-vous</span>14:00, devant la salle</p>
            <p><span className="block text-[11.5px] text-[#6e6e73]">Lieu du match</span>Gymnase municipal</p>
          </div>
          <p className={cn(row, "bg-[#b8460f] text-white")}>Je confirme</p>
          <p className={cn(row, "mt-2 bg-[#f1f2f5]")}>Lina ne pourra pas venir</p>
        </div>
      </div>
    </div>
  );
}

/** Page d'accueil de www.ball-manager.fr pour une personne non connectée (design-plans/32-page-d-accueil-publique.md). */
export function Landing({ clubs }: { clubs: readonly LandingClub[] }) {
  return (
    <div className={cn(inter.className, "flex min-h-dvh flex-1 flex-col overflow-x-clip bg-[linear-gradient(#fbfbfd,#f5f5f7_800px)] text-[#1d1d1f]")}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c") }} />
      <a href="#main" className="sr-only z-[80] rounded-full bg-white px-4 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Aller au contenu</a>

      <header className={cn(styles.glass, "fixed left-1/2 top-[max(18px,env(safe-area-inset-top))] z-30 flex h-[58px] w-[min(760px,calc(100%-28px))] -translate-x-1/2 items-center justify-between rounded-full pl-3 pr-2")}>
        <span className="flex items-center gap-2.5 text-[15px] font-semibold"><BrandMark className="size-9 rounded-[11px]" />{PLATFORM_NAME}</span>
        <Link href="/login" className="inline-flex min-h-11 items-center rounded-full bg-[#1d1d1f] px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-black sm:px-5">Se connecter</Link>
      </header>

      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <section className="px-4 pb-16 pt-[76px] text-center sm:pb-20 sm:pt-0">
          <div className="sm:-mt-14"><AnimatedLogo /></div>
          <h1 className="mt-2 text-balance text-[50px] font-semibold leading-[1.03] tracking-[-0.044em] sm:-mt-2 sm:text-[80px]">Trouvez votre club.</h1>
          <p className="mx-auto mt-3.5 max-w-[34em] text-balance px-4 text-lg leading-snug tracking-[-0.018em] text-[#6e6e73] sm:text-[23px]">Matchs, convocations et entraînements, au même endroit.</p>
          {clubs.length > 0 ? (
            <div id="clubs" className="relative mx-auto mt-9 max-w-[540px] sm:mt-7 scroll-mt-24">
              <div aria-hidden className={cn(styles.glow, "pointer-events-none absolute inset-x-0 -bottom-12 h-40")} />
              <div className="relative"><ClubFinder clubs={clubs} /></div>
            </div>
          ) : null}
        </section>

        <section className="mx-auto max-w-[1120px] px-4 pt-10 sm:px-6 lg:pt-16">
          <h2 className={cn(title, "text-center")}>Une convocation arrive, <span className="sm:block">vous répondez.</span></h2>
          <p className="mx-auto mt-3.5 max-w-[30em] text-center text-lg leading-snug tracking-[-0.016em] text-[#6e6e73] sm:text-[21px]">Le coach sait tout de suite sur qui compter.</p>
          <div className="mt-9 grid gap-3.5 md:mt-14 md:grid-cols-2 md:gap-5">
            <article className="relative h-[560px] overflow-hidden rounded-[30px] bg-white sm:h-[640px] sm:rounded-[36px]">
              <h3 className="px-7 pt-8 text-[26px] font-semibold tracking-[-0.034em] sm:px-10 sm:pt-10 sm:text-[30px]">Joueurs et parents</h3>
              <p className="mt-2 px-7 text-[17px] leading-snug tracking-[-0.012em] text-[#6e6e73] sm:px-10 sm:text-lg">L&apos;heure, le lieu et le rendez-vous. Un geste pour confirmer.</p>
              <PhoneExample />
            </article>
            <article className="relative h-[560px] overflow-hidden rounded-[30px] bg-[#4a4136] sm:h-[640px] sm:rounded-[36px]">
              <Image src={hoop} alt="" fill sizes="(min-width: 1120px) 550px, (min-width: 768px) 50vw, 100vw" placeholder="blur" className="object-cover object-[50%_46%]" />
              <div aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-[linear-gradient(transparent,rgb(12_9_7/0.62))]" />
              <div className={cn(styles.glassDark, "absolute inset-x-3 bottom-3 rounded-[26px] px-6 py-6 text-white sm:inset-x-[18px] sm:bottom-[18px] sm:rounded-[30px] sm:px-[30px] sm:py-7")}>
                <h3 className="text-[28px] font-semibold leading-tight tracking-[-0.034em] sm:text-[33px]">Coachs et dirigeants</h3>
                <p className="mt-2 text-[18.5px] font-medium leading-[1.4] tracking-[-0.012em] sm:text-xl">Qui vient, qui manque, et qui tient la table samedi.</p>
              </div>
            </article>
          </div>
        </section>

        <section className="flex flex-col items-center px-5 py-20 text-center sm:py-24">
          <h2 className="text-balance text-[33px] font-semibold leading-[1.08] tracking-[-0.042em] sm:text-[44px]">Aussi sur votre téléphone.</h2>
          <p className="mb-7 mt-2.5 text-lg text-[#6e6e73]">L&apos;application vous prévient quand une convocation arrive.</p>
          <StoreBadges />
        </section>
      </main>

      <footer className="mx-auto flex w-full flex-wrap items-center gap-x-6 px-5 pb-8 text-[13px] text-[#6e6e73] sm:w-[calc(100%-48px)] sm:max-w-[1072px] sm:border-t sm:border-[#dcdce0] sm:px-0 sm:pt-3">
        <p className="w-full border-t border-[#dcdce0] pt-5 sm:mr-auto sm:w-auto sm:border-0 sm:pt-0">Ball Manager est indépendant de la FFBB</p>
        {([["/support", "Aide"], ["/confidentialite", "Confidentialité"], ["/suppression-compte", "Supprimer mon compte"], ["/login", "Se connecter"]] as const).map(([href, label]) => (
          <Link key={href} href={href} className="inline-flex min-h-11 items-center hover:text-[#1d1d1f] hover:underline">{label}</Link>
        ))}
      </footer>
    </div>
  );
}
