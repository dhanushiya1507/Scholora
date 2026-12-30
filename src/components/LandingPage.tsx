import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Lock, Menu, ShieldCheck, X } from 'lucide-react';
import { api } from '../lib/api.ts';
import type { SafeUser } from '../lib/types.ts';
import { BrandMark } from './BrandMark.tsx';
import {
  AnimatedEmeraldRule,
  MaskedHeadingReveal,
  SpotlightCard,
  SpotlightGridBackdrop,
} from './aceternity/AceternityEffects.tsx';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from './ui/accordion.tsx';
import { Button } from './ui/button.tsx';
import { Card } from './ui/card.tsx';

export type PublicPage = 'home' | 'scholarships' | 'how-it-works' | 'contact' | 'about';

const HERO_IMG = '/src/assets/images/hero_scholars_campus_1798607834951.jpg';
const ABOUT_IMG = '/src/assets/images/about_mentorship_study_1798607833075.jpg';

const COVERAGE_AREAS = [
  {
    title: 'National Scholarship Portal (NSP)',
    desc: 'Central sector schemes such as PM-USP, AICTE Pragati, AICTE Saksham, NMMSS, and UGC Ishan Uday.',
  },
  {
    title: 'Tamil Nadu State Government',
    desc: 'Pudhumai Penn, Tamil Pudhalvan, Post-Matric welfare schemes (SC/ST/BC/MBC/DNC), and First Graduate fee concession.',
  },
  {
    title: 'Central Government Ministries',
    desc: 'DST INSPIRE-SHE science scholarships and Top Class Education support for premier institutions.',
  },
  {
    title: 'Private & CSR Providers',
    desc: 'Reliance Foundation Undergraduate, Kotak Kanya, HDFC Bank Parivartan ECSS, and Foundation For Excellence (FFE).',
  },
  {
    title: 'Merit & Need-Based Programs',
    desc: 'Awards recognizing board percentile, entrance exam merit, financial hardship, and first-generation college learners.',
  },
  {
    title: 'College & University Aid',
    desc: 'Degree, diploma, postgraduate, and research-oriented funding links mapped directly to official portals.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Are the scholarships inside Scholora real?',
    a: 'Yes. After signing in, the Explore Scholarships page lists verified schemes sourced directly from official portals including scholarships.gov.in, penkalvi.tn.gov.in, umis.tn.gov.in, online-inspire.gov.in, reliancefoundation.org, kotakeducationfoundation.org, and ffe.org. Any sample record added by an admin is clearly labeled as Sample.',
  },
  {
    q: 'Why do some scholarships display "Not announced" for dates?',
    a: 'Opening and closing dates change each academic cycle. To avoid showing unverified or fabricated deadlines, Scholora displays "Not announced" until official dates are published and links directly to the provider portal for live notices.',
  },
  {
    q: 'Does Scholora submit my official government application automatically?',
    a: 'No. Scholora helps you discover matching scholarships, check eligibility rules, organize documents, and track your status. Official applications must always be submitted on the respective government or provider website.',
  },
  {
    q: 'Does an "Eligible" result guarantee scholarship selection?',
    a: 'No. Eligibility matching uses transparent rule-based comparisons against your profile and never guarantees approval. Final verification and selection rest strictly with the scholarship provider.',
  },
  {
    q: 'How are uploaded documents protected?',
    a: 'Documents you attach inside your application tracker are stored outside the public web folder with randomized filenames and served exclusively through authenticated endpoints accessible only to you and authorized administrators.',
  },
];

interface LandingPageProps {
  page: PublicPage;
  user: SafeUser | null;
  onNavigatePage: (page: PublicPage) => void;
  onOpenAuth: (mode: 'login' | 'register', redirectToExplorer?: boolean) => void;
  onGoToDashboard: (section?: 'overview' | 'explorer') => void;
  onLogout: () => void;
}

const pageMotion = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] as const },
};

export function LandingPage({
  page,
  user,
  onNavigatePage,
  onOpenAuth,
  onGoToDashboard,
  onLogout,
}: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Contact form
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactBusy, setContactBusy] = useState(false);
  const [contactFeedback, setContactFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const navLinks: Array<{ id: PublicPage; label: string }> = [
    { id: 'home', label: 'Home' },
    { id: 'scholarships', label: 'Scholarships' },
    { id: 'how-it-works', label: 'How It Works' },
    { id: 'contact', label: 'Contact' },
    { id: 'about', label: 'About' },
  ];

  const handleNavClick = (id: PublicPage) => {
    setMobileMenuOpen(false);
    if (id === 'scholarships' && user?.role === 'student') {
      onGoToDashboard('explorer');
      return;
    }
    onNavigatePage(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactFeedback(null);
    if (contactName.trim().length < 2) {
      setContactFeedback({ type: 'err', text: 'Please enter your name.' });
      return;
    }
    if (!contactEmail.includes('@')) {
      setContactFeedback({ type: 'err', text: 'Please enter a valid email address.' });
      return;
    }
    if (contactSubject.trim().length < 3) {
      setContactFeedback({ type: 'err', text: 'Please add a short subject.' });
      return;
    }
    if (contactMessage.trim().length < 10) {
      setContactFeedback({
        type: 'err',
        text: 'Please write a message of at least 10 characters.',
      });
      return;
    }

    setContactBusy(true);
    try {
      const res = await api.submitContact({
        name: contactName.trim(),
        email: contactEmail.trim(),
        subject: contactSubject.trim(),
        message: contactMessage.trim(),
      });
      setContactFeedback({ type: 'ok', text: res.message });
      setContactName('');
      setContactEmail('');
      setContactSubject('');
      setContactMessage('');
    } catch (err) {
      setContactFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to send message.',
      });
    } finally {
      setContactBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F0E6] text-[#24332D]">
      {/* Exact 3-zone header: Brand — [Home, Scholarships, How It Works, Contact, About] — [Login, Sign Up] */}
      <header className="sticky top-0 z-40 bg-[#F4F0E6]/92 backdrop-blur-md border-b border-[#E3DCCD]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandMark className="w-7 h-7" />
            <span className="font-display text-lg font-semibold tracking-tight text-[#145C45]">
              Scholora
            </span>
          </button>

          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#52645C]"
            aria-label="Primary navigation"
          >
            {navLinks.map((link) => {
              const active = page === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleNavClick(link.id)}
                  className={`relative py-2 transition-colors whitespace-nowrap shrink-0 hover:text-[#145C45] cursor-pointer ${
                    active ? 'text-[#145C45] font-semibold' : ''
                  }`}
                >
                  {link.label}
                  {active && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute left-0 right-0 -bottom-[1px] h-[2px] rounded-full bg-[#145C45]"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            {user ? (
              <>
                <Button onClick={() => onGoToDashboard('overview')}>
                  {user.role === 'admin' ? 'Admin Dashboard' : 'Dashboard'}
                </Button>
                <Button variant="ghost" onClick={onLogout}>
                  Log out
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" onClick={() => onOpenAuth('login')}>
                  Login
                </Button>
                <Button onClick={() => onOpenAuth('register')}>Sign Up</Button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 rounded-lg text-[#24332D] hover:bg-[#ECE6D8]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="md:hidden overflow-hidden border-t border-[#E3DCCD] bg-[#F4F0E6]"
            >
              <div className="px-5 py-4 space-y-3">
                <nav className="flex flex-col gap-1">
                  {navLinks.map((link) => (
                    <button
                      key={link.id}
                      type="button"
                      onClick={() => handleNavClick(link.id)}
                      className={`py-2 text-left text-sm font-medium ${
                        page === link.id ? 'text-[#145C45] font-semibold' : 'text-[#24332D]'
                      }`}
                    >
                      {link.label}
                    </button>
                  ))}
                </nav>
                <div className="pt-3 border-t border-[#E3DCCD] flex gap-3">
                  {user ? (
                    <>
                      <Button
                        className="flex-1"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onGoToDashboard('overview');
                        }}
                      >
                        Dashboard
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onLogout();
                        }}
                      >
                        Log out
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        variant="emeraldOutline"
                        className="flex-1"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onOpenAuth('login');
                        }}
                      >
                        Login
                      </Button>
                      <Button
                        className="flex-1"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onOpenAuth('register');
                        }}
                      >
                        Sign Up
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">
        <AnimatePresence mode="wait">
          {/* ================= HOME PAGE (No search bar, no filters) ================= */}
          {page === 'home' && (
            <motion.div key="home" {...pageMotion}>
              <SpotlightGridBackdrop>
                <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
                    <div className="lg:col-span-6 flex flex-col justify-center">
                      <motion.p
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35 }}
                        className="text-xs font-semibold tracking-wider text-[#145C45] mb-3"
                      >
                        Scholora — Smart Scholarship Management System
                      </motion.p>

                      <MaskedHeadingReveal
                        text="Your Dreams, Our Opportunities."
                        className="text-4xl sm:text-5xl lg:text-[56px] font-semibold tracking-tight text-[#24332D] leading-[1.08]"
                      />

                      <motion.p
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.42, delay: 0.2 }}
                        className="mt-5 text-base sm:text-lg leading-relaxed text-[#52645C] max-w-xl"
                      >
                        A calm, trustworthy platform helping students discover officially
                        sourced scholarships, verify eligibility against their profile, organize
                        required documents, and apply through official portals with confidence.
                      </motion.p>

                      <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: 0.28 }}
                        className="mt-9 flex flex-wrap items-center gap-4"
                      >
                        <Button
                          size="lg"
                          onClick={() =>
                            user ? onGoToDashboard('overview') : onOpenAuth('register')
                          }
                          className="px-7 shadow-sm"
                        >
                          <span>Get Started</span>
                          <ArrowRight className="w-4 h-4" />
                        </Button>
                        <Button
                          size="lg"
                          variant="outline"
                          onClick={() => handleNavClick('how-it-works')}
                        >
                          See How It Works
                        </Button>
                      </motion.div>

                      <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.4, delay: 0.36 }}
                        className="mt-6 text-xs text-[#52645C]"
                      >
                        Official sources linked for every verified listing · Free student account
                      </motion.p>
                    </div>

                    <motion.div
                      initial={{ opacity: 0, scale: 0.97, y: 14 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ duration: 0.55, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                      className="lg:col-span-6"
                    >
                      <div className="relative h-72 sm:h-96 lg:h-full lg:min-h-[460px] rounded-3xl overflow-hidden border border-[#DDD5C4] bg-[#ECE6D8] shadow-[0_24px_56px_-28px_rgba(20,92,69,0.28)] group">
                        <img
                          src={HERO_IMG}
                          alt="University students collaborating outdoors in a sunlit campus courtyard"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/5 rounded-3xl"
                        />
                      </div>
                    </motion.div>
                  </div>

                  <div className="mt-16 pt-8 border-t border-[#DDD5C4] grid grid-cols-2 md:grid-cols-4 gap-6">
                    {[
                      { value: '15 Verified', label: 'Official government & CSR schemes' },
                      { value: 'Official Links', label: 'Direct source citations & portals' },
                      { value: 'Smart Match', label: 'Rule-based profile comparison' },
                      { value: 'Zero Guesswork', label: 'Unconfirmed dates marked clearly' },
                    ].map((stat, idx) => (
                      <motion.div
                        key={stat.value}
                        initial={{ opacity: 0, y: 12 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.4 }}
                        transition={{ duration: 0.35, delay: idx * 0.06 }}
                      >
                        <p className="font-display text-2xl font-semibold text-[#145C45] tabular-nums">
                          {stat.value}
                        </p>
                        <p className="mt-1 text-sm text-[#52645C]">{stat.label}</p>
                      </motion.div>
                    ))}
                  </div>
                </section>
              </SpotlightGridBackdrop>

              {/* Benefits of Scholora with Aceternity SpotlightCards */}
              <section className="py-16 lg:py-24 bg-[#FAF8F3] border-y border-[#E3DCCD]">
                <div className="max-w-7xl mx-auto px-5 sm:px-8">
                  <div className="max-w-2xl mb-12">
                    <p className="text-xs font-semibold tracking-wider text-[#145C45] mb-2">
                      Benefits of Scholora
                    </p>
                    <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#24332D] text-balance">
                      Everything students need to navigate scholarships clearly
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[
                      {
                        num: '01.',
                        title: 'Verified official sources only',
                        body: 'Browse real scholarships from the National Scholarship Portal, Tamil Nadu Government, Central Ministries, and recognized foundations — with source attribution and last verified date.',
                      },
                      {
                        num: '02.',
                        title: 'Honest dates & requirements',
                        body: 'Whenever official application dates for a cycle are not yet published, Scholora clearly displays "Not announced" instead of showing misleading or fabricated deadlines.',
                      },
                      {
                        num: '03.',
                        title: 'Personalized eligibility matching',
                        body: 'Enter your state, course, marks, income, and category once. Scholora compares every rule and explains Eligible, Needs Verification, or Not Eligible with alternative matches.',
                      },
                      {
                        num: '04.',
                        title: 'Document readiness & checklist',
                        body: 'Track which required certificates you already have available or missing before opening the official portal, with private file tracking inside Scholora.',
                      },
                      {
                        num: '05.',
                        title: 'Compare & track every opportunity',
                        body: 'Compare up to four verified schemes side by side, monitor saved deadline reminders, and follow tracked applications across Submitted, Under Review, Approved, and Rejected.',
                      },
                      {
                        num: '06.',
                        title: 'Focused, clutter-free workspace',
                        body: 'Separate portals for students and administrators keep verified scholarship data organized, accurate, and easy to manage on desktop, tablet, or mobile.',
                      },
                    ].map((item, idx) => (
                      <motion.div
                        key={item.num}
                        initial={{ opacity: 0, y: 14 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.25 }}
                        transition={{ duration: 0.32, delay: idx * 0.04 }}
                      >
                        <SpotlightCard className="h-full">
                          <p className="font-mono text-sm font-semibold text-[#145C45] tabular-nums">
                            {item.num}
                          </p>
                          <h3 className="mt-3 font-display text-lg font-semibold text-[#24332D]">
                            {item.title}
                          </h3>
                          <p className="mt-2 text-sm leading-relaxed text-[#52645C]">
                            {item.body}
                          </p>
                        </SpotlightCard>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </section>

              {/* Clean Call-to-Action Band */}
              <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
                <div className="relative overflow-hidden rounded-3xl bg-[#145C45] text-[#F4F0E6] p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#38A581]/20 blur-3xl"
                  />
                  <div className="relative max-w-2xl">
                    <p className="text-xs font-semibold tracking-wider text-[#D6B66A] mb-2">
                      Ready to Begin?
                    </p>
                    <h2 className="font-display text-3xl sm:text-4xl font-semibold text-white text-balance">
                      Create your student profile and explore verified scholarships.
                    </h2>
                    <p className="mt-3 text-sm sm:text-base text-[#DCE5DF] leading-relaxed">
                      Sign in to access full search filters, smart eligibility matching,
                      official portal links, comparison tables, and your application tracker.
                    </p>
                  </div>
                  <div className="relative flex flex-wrap gap-3 shrink-0">
                    <Button
                      variant="gold"
                      size="lg"
                      onClick={() =>
                        user ? onGoToDashboard('explorer') : onOpenAuth('register')
                      }
                    >
                      {user ? 'Explore Scholarships' : 'Get Started'}
                    </Button>
                    <Button
                      size="lg"
                      variant="outline"
                      onClick={() => handleNavClick('scholarships')}
                      className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white hover:border-white/50"
                    >
                      View Scholarship Categories
                    </Button>
                  </div>
                </div>
              </section>
            </motion.div>
          )}

          {/* ================= SCHOLARSHIPS GATE PAGE ================= */}
          {page === 'scholarships' && (
            <motion.section
              key="scholarships"
              {...pageMotion}
              className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 space-y-12"
            >
              <div className="max-w-3xl">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#145C45] mb-3">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Verified Official Scholarship Directory</span>
                </div>
                <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#24332D] text-balance leading-tight">
                  Curated scholarship opportunities, verified from official portals
                </h1>
                <p className="mt-4 text-base sm:text-lg leading-relaxed text-[#52645C]">
                  Sign in to Scholora to unlock the full Explore Scholarships workspace with
                  live search, multi-criteria filtering, rule-based eligibility matching,
                  side-by-side comparison, document readiness tracking, and direct official
                  portal links.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Button
                    size="lg"
                    onClick={() =>
                      user ? onGoToDashboard('explorer') : onOpenAuth('login', true)
                    }
                    className="px-7"
                  >
                    <Lock className="w-4 h-4" />
                    <span>{user ? 'Open Explore Scholarships' : 'Login to Explore'}</span>
                  </Button>
                  {!user && (
                    <Button
                      size="lg"
                      variant="emeraldOutline"
                      onClick={() => onOpenAuth('register', true)}
                    >
                      Create Student Account
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {COVERAGE_AREAS.map((area, idx) => (
                  <motion.div
                    key={area.title}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: idx * 0.04 }}
                  >
                    <SpotlightCard className="h-full">
                      <h2 className="font-display text-lg font-semibold text-[#24332D]">
                        {area.title}
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-[#52645C]">{area.desc}</p>
                    </SpotlightCard>
                  </motion.div>
                ))}
              </div>
            </motion.section>
          )}

          {/* ================= HOW IT WORKS PAGE ================= */}
          {page === 'how-it-works' && (
            <motion.section
              key="how-it-works"
              {...pageMotion}
              className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 space-y-12"
            >
              <div className="max-w-2xl">
                <p className="text-xs font-semibold tracking-wider text-[#145C45] mb-2">
                  How It Works
                </p>
                <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#24332D] text-balance">
                  Four simple steps to discover and track scholarships
                </h1>
                <p className="mt-4 text-base text-[#52645C] leading-relaxed">
                  Scholora streamlines your scholarship journey from account creation to
                  official submission and status tracking.
                </p>
              </div>

              <AnimatedEmeraldRule />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[
                  {
                    step: '01.',
                    title: 'Register on Scholora',
                    desc: 'Create a free student account with your name, email address, and a secure password. Student and administrator accounts stay strictly separated.',
                  },
                  {
                    step: '02.',
                    title: 'Complete your student profile',
                    desc: 'Fill in your state, district, college, education level, course, current year, academic percentage, family annual income, category, and institution type.',
                  },
                  {
                    step: '03.',
                    title: 'Discover matching scholarships',
                    desc: 'Open Explore Scholarships and Eligibility Results to filter verified listings, compare schemes side by side, and see exact reasons for Eligible, Needs Verification, or Not Eligible.',
                  },
                  {
                    step: '04.',
                    title: 'Apply through the official scholarship portal and track your application',
                    desc: 'Follow the direct Apply Now link to submit your official application, organize your document checklist, and track every update from Submitted to Approved or Rejected.',
                  },
                ].map((item, idx) => (
                  <motion.div
                    key={item.step}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: idx * 0.05 }}
                  >
                    <SpotlightCard className="h-full p-8">
                      <p className="font-mono text-base font-semibold text-[#145C45] tabular-nums">
                        {item.step}
                      </p>
                      <h2 className="mt-3 font-display text-xl font-semibold text-[#24332D]">
                        {item.title}
                      </h2>
                      <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#52645C]">
                        {item.desc}
                      </p>
                    </SpotlightCard>
                  </motion.div>
                ))}
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-4">
                <Button
                  size="lg"
                  onClick={() => (user ? onGoToDashboard('overview') : onOpenAuth('register'))}
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => handleNavClick('scholarships')}
                >
                  Explore Scholarships
                </Button>
              </div>
            </motion.section>
          )}

          {/* ================= CONTACT PAGE (Form + Email + Support + Shadcn FAQ) ================= */}
          {page === 'contact' && (
            <motion.div
              key="contact"
              {...pageMotion}
              className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 space-y-20"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                <div className="lg:col-span-5">
                  <p className="text-xs font-semibold tracking-wider text-[#145C45] mb-2">
                    Contact & Support
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#24332D] text-balance">
                    We are here to help with scholarship questions
                  </h1>
                  <p className="mt-4 text-base leading-relaxed text-[#52645C]">
                    Reach out for platform assistance, reporting an updated official scholarship
                    link, or institutional queries. Messages are delivered directly to the
                    administrator notification centre.
                  </p>

                  <dl className="mt-8 space-y-5 text-sm pt-6 border-t border-[#DDD5C4]">
                    <div>
                      <dt className="text-xs font-medium text-[#52645C]">Email Address</dt>
                      <dd className="mt-0.5 font-semibold text-[#145C45]">
                        support@scholora.edu
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[#52645C]">Support Hours</dt>
                      <dd className="mt-0.5 font-medium text-[#24332D]">
                        Monday – Friday, 9:00 AM – 6:00 PM IST
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[#52645C]">Important Notice</dt>
                      <dd className="mt-0.5 text-[#52645C] leading-relaxed">
                        For scheme-specific application disputes, payments, or certificate
                        verification, always contact the official scholarship provider or portal
                        helpdesk listed on each scholarship record.
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="lg:col-span-7">
                  <Card className="p-6 sm:p-8">
                    <form onSubmit={handleContactSubmit} className="space-y-4">
                      <h2 className="font-display text-xl font-semibold text-[#24332D]">
                        Send us a message
                      </h2>
                      {contactFeedback && (
                        <div
                          className={`rounded-xl px-4 py-3 text-sm border ${
                            contactFeedback.type === 'ok'
                              ? 'bg-[#EDF5F1] border-[#C3DEC9] text-[#145C45]'
                              : 'bg-[#FDF2F2] border-[#F1C5C5] text-[#8C2B2B]'
                          }`}
                        >
                          {contactFeedback.text}
                        </div>
                      )}

                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                            Your name
                          </label>
                          <input
                            type="text"
                            value={contactName}
                            onChange={(e) => setContactName(e.target.value)}
                            placeholder="Full name"
                            className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm focus:border-[#145C45] focus:outline-none"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                            Email address
                          </label>
                          <input
                            type="email"
                            value={contactEmail}
                            onChange={(e) => setContactEmail(e.target.value)}
                            placeholder="name@example.edu"
                            className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm focus:border-[#145C45] focus:outline-none"
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                          Subject
                        </label>
                        <input
                          type="text"
                          value={contactSubject}
                          onChange={(e) => setContactSubject(e.target.value)}
                          placeholder="How can we help?"
                          className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm focus:border-[#145C45] focus:outline-none"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                          Message
                        </label>
                        <textarea
                          rows={4}
                          value={contactMessage}
                          onChange={(e) => setContactMessage(e.target.value)}
                          placeholder="Share details about your inquiry…"
                          className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm leading-relaxed focus:border-[#145C45] focus:outline-none"
                          required
                        />
                      </div>

                      <Button type="submit" size="lg" disabled={contactBusy}>
                        {contactBusy ? 'Sending…' : 'Send message'}
                      </Button>
                    </form>
                  </Card>
                </div>
              </div>

              {/* Shadcn Accordion FAQ Section */}
              <section className="max-w-4xl">
                <div className="mb-8">
                  <p className="text-xs font-semibold tracking-wider text-[#145C45] mb-2">
                    Frequently Asked Questions
                  </p>
                  <h2 className="font-display text-3xl font-semibold text-[#24332D]">
                    Common questions answered clearly
                  </h2>
                </div>

                <Accordion
                  type="single"
                  collapsible
                  defaultValue="faq-0"
                  className="border-t border-[#DDD5C4]"
                >
                  {FAQ_ITEMS.map((item, idx) => (
                    <AccordionItem key={item.q} value={`faq-${idx}`}>
                      <AccordionTrigger>{item.q}</AccordionTrigger>
                      <AccordionContent>{item.a}</AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </section>
            </motion.div>
          )}

          {/* ================= ABOUT PAGE ================= */}
          {page === 'about' && (
            <motion.section
              key="about"
              {...pageMotion}
              className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 space-y-16"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center">
                  <p className="text-xs font-semibold tracking-wider text-[#145C45] mb-2">
                    About Scholora
                  </p>
                  <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#24332D] text-balance leading-tight">
                    Making verified scholarship discovery clear for every student
                  </h1>
                  <p className="mt-5 text-base leading-relaxed text-[#52645C]">
                    Scholora is a Smart Scholarship Management System built to connect deserving
                    students with verified government, state, institutional, and private
                    scholarship opportunities through transparent rules and direct official
                    links.
                  </p>
                  <p className="mt-4 text-base leading-relaxed text-[#52645C]">
                    We developed Scholora because students routinely lose hours navigating
                    fragmented PDFs, outdated blogs, and inconsistent deadlines — and too often
                    miss financial aid they genuinely qualify for.
                  </p>
                </div>
                <div className="lg:col-span-6">
                  <div className="h-72 sm:h-96 lg:h-full rounded-3xl overflow-hidden border border-[#DDD5C4] bg-[#ECE6D8] shadow-sm">
                    <img
                      src={ABOUT_IMG}
                      alt="Student organizing scholarship certificates and notes beside a sunlit window"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-[#DDD5C4]">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#24332D]">
                    The problems students face
                  </h2>
                  <ul className="mt-4 space-y-3 text-sm sm:text-base text-[#52645C] leading-relaxed">
                    <li>· Scholarship announcements scattered across national, state, and private websites.</li>
                    <li>· Unverified third-party portals listing expired dates or inaccurate income ceilings.</li>
                    <li>· Confusion around required certificates such as income, community, EMIS, or bonafide documents.</li>
                    <li>· No single place to track submitted applications and upcoming renewals.</li>
                  </ul>
                </div>
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#24332D]">
                    How Scholora simplifies discovery
                  </h2>
                  <ul className="mt-4 space-y-3 text-sm sm:text-base text-[#52645C] leading-relaxed">
                    <li>· Organizes verified scholarships with official source links and last verified dates.</li>
                    <li>· Labels unconfirmed cycle dates strictly as “Not announced” instead of guessing.</li>
                    <li>· Matches your saved academic and financial profile against clear rule-based criteria.</li>
                    <li>· Keeps your saved scholarships, document checklist, and status notes organized securely.</li>
                  </ul>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <SpotlightCard className="p-8">
                  <p className="text-xs font-semibold tracking-wider text-[#145C45] mb-2">
                    Our Vision
                  </p>
                  <h2 className="font-display text-2xl font-semibold text-[#24332D]">
                    No qualified student misses education due to missing information
                  </h2>
                  <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#52645C]">
                    A transparent academic ecosystem where financial aid is discoverable,
                    trustworthy, and straightforward for every household.
                  </p>
                </SpotlightCard>
                <SpotlightCard className="p-8">
                  <p className="text-xs font-semibold tracking-wider text-[#145C45] mb-2">
                    Our Mission
                  </p>
                  <h2 className="font-display text-2xl font-semibold text-[#24332D]">
                    Pair verified public sources with thoughtful guidance tools
                  </h2>
                  <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#52645C]">
                    Empower learners to evaluate real eligibility criteria early, prepare
                    accurate documentation, and apply confidently through official scholarship
                    portals.
                  </p>
                </SpotlightCard>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="bg-[#145C45] text-[#F4F0E6]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#F4F0E6] text-[#145C45] font-display font-bold text-sm">
                S
              </span>
              <span className="font-display text-lg font-semibold tracking-tight">
                Scholora
              </span>
            </div>
            <p className="mt-3 text-sm text-[#DCE5DF] max-w-sm leading-relaxed">
              Your Dreams, Our Opportunities. Verified listings link directly to official
              government and scholarship-provider portals.
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-display text-sm font-semibold text-[#D6B66A] mb-3">
              Navigation
            </h3>
            <ul className="space-y-2 text-sm text-[#DCE5DF]">
              {navLinks.map((link) => (
                <li key={link.id}>
                  <button
                    type="button"
                    onClick={() => handleNavClick(link.id)}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="font-display text-sm font-semibold text-[#D6B66A] mb-3">
              Student Access
            </h3>
            <p className="text-sm text-[#DCE5DF] mb-4">
              Sign in to explore verified scholarships, check rule-based eligibility, and track
              your applications.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button variant="gold" onClick={() => onOpenAuth('register')}>
                Sign Up
              </Button>
              <Button
                variant="outline"
                onClick={() => onOpenAuth('login')}
                className="border-[#F4F0E6]/35 bg-transparent text-white hover:bg-white/10 hover:text-white hover:border-white/60"
              >
                Login
              </Button>
            </div>
          </div>
        </div>
        <div className="border-t border-white/15">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#C7D4CD]">
            <span>© {new Date().getFullYear()} Scholora. All rights reserved.</span>
            <span>Eligibility matching is guidance only and never guarantees approval.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
