import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Lock,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import type { SafeUser } from '../lib/types.ts';
import { BrandMark } from './BrandMark.tsx';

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

export function LandingPage({
  page,
  user,
  onNavigatePage,
  onOpenAuth,
  onGoToDashboard,
  onLogout,
}: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number>(0);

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
      <header className="sticky top-0 z-40 bg-[#F4F0E6]/95 backdrop-blur-sm border-b border-[#E3DCCD]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0"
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
                  className={`transition-colors whitespace-nowrap shrink-0 underline-offset-8 hover:text-[#145C45] ${
                    active ? 'text-[#145C45] font-semibold underline decoration-2' : ''
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => onGoToDashboard('overview')}
                  className="rounded-xl bg-[#145C45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0E4332] transition-colors whitespace-nowrap shrink-0"
                >
                  {user.role === 'admin' ? 'Admin Dashboard' : 'Dashboard'}
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="px-3 py-2 text-sm font-medium text-[#52645C] hover:text-[#145C45] transition-colors whitespace-nowrap shrink-0"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="px-3.5 py-2 text-sm font-semibold text-[#145C45] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="rounded-xl bg-[#145C45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0E4332] transition-colors whitespace-nowrap shrink-0"
                >
                  Sign Up
                </button>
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

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E3DCCD] bg-[#F4F0E6] px-5 py-4 space-y-3">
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
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onGoToDashboard('overview');
                    }}
                    className="flex-1 rounded-xl bg-[#145C45] py-2.5 text-sm font-semibold text-white"
                  >
                    Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onLogout();
                    }}
                    className="rounded-xl border border-[#DDD5C4] bg-white px-4 py-2.5 text-sm font-medium text-[#24332D]"
                  >
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAuth('login');
                    }}
                    className="flex-1 rounded-xl border border-[#145C45] py-2.5 text-sm font-semibold text-[#145C45]"
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAuth('register');
                    }}
                    className="flex-1 rounded-xl bg-[#145C45] py-2.5 text-sm font-semibold text-white"
                  >
                    Sign Up
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* ================= HOME PAGE (No search bar, no filters) ================= */}
        {page === 'home' && (
          <>
            <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center">
                  <p className="text-xs font-semibold tracking-wider text-[#145C45] mb-3">
                    Scholora — Smart Scholarship Management System
                  </p>
                  <h1 className="font-display text-balance text-4xl sm:text-5xl lg:text-[56px] font-semibold tracking-tight text-[#24332D] leading-[1.08]">
                    Your Dreams, Our Opportunities.
                  </h1>
                  <p className="mt-5 text-base sm:text-lg leading-relaxed text-[#52645C] max-w-xl">
                    A calm, trustworthy platform helping students discover officially sourced
                    scholarships, verify eligibility against their profile, organize required
                    documents, and apply through official portals with confidence.
                  </p>

                  <div className="mt-9 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() =>
                        user ? onGoToDashboard('overview') : onOpenAuth('register')
                      }
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#145C45] px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#0E4332] transition-colors whitespace-nowrap shadow-sm"
                    >
                      <span>Get Started</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavClick('how-it-works')}
                      className="inline-flex items-center justify-center rounded-xl border border-[#DDD5C4] bg-white px-6 py-3.5 text-sm font-semibold text-[#24332D] hover:bg-[#FAF8F3] transition-colors whitespace-nowrap"
                    >
                      See How It Works
                    </button>
                  </div>

                  <p className="mt-6 text-xs text-[#52645C]">
                    Official sources linked for every verified listing · Free student account
                  </p>
                </div>

                <div className="lg:col-span-6">
                  <div className="relative h-72 sm:h-96 lg:h-full lg:min-h-[460px] rounded-3xl overflow-hidden border border-[#DDD5C4] bg-[#ECE6D8] shadow-sm">
                    <img
                      src={HERO_IMG}
                      alt="University students collaborating outdoors in a sunlit campus courtyard"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-16 pt-8 border-t border-[#DDD5C4] grid grid-cols-2 md:grid-cols-4 gap-6">
                <div>
                  <p className="font-display text-2xl font-semibold text-[#145C45] tabular-nums">
                    15 Verified
                  </p>
                  <p className="mt-1 text-sm text-[#52645C]">Official government & CSR schemes</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-semibold text-[#145C45]">
                    Official Links
                  </p>
                  <p className="mt-1 text-sm text-[#52645C]">Direct source citations & portals</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-semibold text-[#145C45]">
                    Smart Match
                  </p>
                  <p className="mt-1 text-sm text-[#52645C]">Rule-based profile comparison</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-semibold text-[#145C45]">
                    Zero Guesswork
                  </p>
                  <p className="mt-1 text-sm text-[#52645C]">Unconfirmed dates marked clearly</p>
                </div>
              </div>
            </section>

            {/* Benefits of Scholora */}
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

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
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
                      body: 'Enter your state, course, marks, income, and category once. Scholora compares every rule and explains why each scheme fits or what profile detail is missing.',
                    },
                    {
                      num: '04.',
                      title: 'Centralized document checklist',
                      body: 'Review required certificates ahead of time and store supporting files securely in your private application tracker while submitting on the official portal.',
                    },
                    {
                      num: '05.',
                      title: 'Save & track every opportunity',
                      body: 'Bookmark promising scholarships, receive deadline alerts when dates are announced, and follow your tracked applications across Submitted, Under Review, Approved, and Rejected.',
                    },
                    {
                      num: '06.',
                      title: 'Focused, clutter-free workspace',
                      body: 'Separate portals for students and administrators keep verified scholarship data organized, accurate, and easy to manage on desktop, tablet, or mobile.',
                    },
                  ].map((item) => (
                    <div key={item.num} className="pt-6 border-t-2 border-[#145C45]/20">
                      <p className="font-mono text-sm font-semibold text-[#145C45] tabular-nums">
                        {item.num}
                      </p>
                      <h3 className="mt-3 font-display text-lg font-semibold text-[#24332D]">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#52645C]">{item.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Clean Call-to-Action Band */}
            <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
              <div className="rounded-3xl bg-[#145C45] text-[#F4F0E6] p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                <div className="max-w-2xl">
                  <p className="text-xs font-semibold tracking-wider text-[#D6B66A] mb-2">
                    Ready to Begin?
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-white text-balance">
                    Create your student profile and explore verified scholarships.
                  </h2>
                  <p className="mt-3 text-sm sm:text-base text-[#DCE5DF] leading-relaxed">
                    Sign in to access full search filters, smart eligibility matching, official
                    portal links, and your personal application tracker.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      user ? onGoToDashboard('explorer') : onOpenAuth('register')
                    }
                    className="rounded-xl bg-[#D6B66A] px-6 py-3.5 text-sm font-semibold text-[#1E2B25] hover:bg-[#e1c681] transition-colors whitespace-nowrap"
                  >
                    {user ? 'Explore Scholarships' : 'Get Started'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavClick('scholarships')}
                    className="rounded-xl border border-white/30 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/10 transition-colors whitespace-nowrap"
                  >
                    View Scholarship Categories
                  </button>
                </div>
              </div>
            </section>
          </>
        )}

        {/* ================= SCHOLARSHIPS GATE PAGE ================= */}
        {page === 'scholarships' && (
          <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 space-y-12">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#145C45] mb-3">
                <ShieldCheck className="w-4 h-4" />
                <span>Verified Official Scholarship Directory</span>
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#24332D] text-balance leading-tight">
                Curated scholarship opportunities, verified from official portals
              </h1>
              <p className="mt-4 text-base sm:text-lg leading-relaxed text-[#52645C]">
                Sign in to Scholora to unlock the full Explore Scholarships workspace with live
                search, multi-criteria filtering, rule-based eligibility matching, direct
                official portal links, and personal application tracking.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() =>
                    user
                      ? onGoToDashboard('explorer')
                      : onOpenAuth('login', true)
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-[#145C45] px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#0E4332] transition-colors whitespace-nowrap"
                >
                  <Lock className="w-4 h-4" />
                  <span>{user ? 'Open Explore Scholarships' : 'Login to Explore'}</span>
                </button>
                {!user && (
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register', true)}
                    className="rounded-xl border border-[#145C45] bg-white px-6 py-3.5 text-sm font-semibold text-[#145C45] hover:bg-[#EDF5F1] transition-colors whitespace-nowrap"
                  >
                    Create Student Account
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {COVERAGE_AREAS.map((area) => (
                <div key={area.title} className="card-surface rounded-2xl p-6">
                  <h2 className="font-display text-lg font-semibold text-[#24332D]">
                    {area.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#52645C]">{area.desc}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ================= HOW IT WORKS PAGE ================= */}
        {page === 'how-it-works' && (
          <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 space-y-14">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-[#145C45] mb-2">
                How It Works
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#24332D] text-balance">
                Four simple steps to discover and track scholarships
              </h1>
              <p className="mt-4 text-base text-[#52645C] leading-relaxed">
                Scholora streamlines your scholarship journey from account creation to official
                submission and status tracking.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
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
                  desc: 'Open Explore Scholarships and Smart Eligibility Matching to filter verified listings and see exact reasons why you match, might qualify, or need more details.',
                },
                {
                  step: '04.',
                  title: 'Apply through the official scholarship portal and track your application',
                  desc: 'Follow the direct official website link to submit your application, attach reference documents privately inside Scholora, and track every update from Submitted to Approved or Rejected.',
                },
              ].map((item) => (
                <div key={item.step} className="card-surface rounded-2xl p-8">
                  <p className="font-mono text-base font-semibold text-[#145C45] tabular-nums">
                    {item.step}
                  </p>
                  <h2 className="mt-3 font-display text-xl font-semibold text-[#24332D]">
                    {item.title}
                  </h2>
                  <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#52645C]">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => (user ? onGoToDashboard('overview') : onOpenAuth('register'))}
                className="inline-flex items-center gap-2 rounded-xl bg-[#145C45] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#0E4332] transition-colors"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('scholarships')}
                className="rounded-xl border border-[#DDD5C4] bg-white px-6 py-3.5 text-sm font-semibold text-[#24332D] hover:bg-[#FAF8F3]"
              >
                Explore Scholarships
              </button>
            </div>
          </section>
        )}

        {/* ================= CONTACT PAGE (Form + Email + Support + FAQ) ================= */}
        {page === 'contact' && (
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 space-y-20">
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
                <form
                  onSubmit={handleContactSubmit}
                  className="card-surface rounded-2xl p-6 sm:p-8 space-y-4"
                >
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

                  <button
                    type="submit"
                    disabled={contactBusy}
                    className="rounded-xl bg-[#145C45] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0E4332] disabled:opacity-60 transition-colors"
                  >
                    {contactBusy ? 'Sending…' : 'Send message'}
                  </button>
                </form>
              </div>
            </div>

            {/* FAQ Section on Contact Page */}
            <section className="max-w-4xl">
              <div className="mb-8">
                <p className="text-xs font-semibold tracking-wider text-[#145C45] mb-2">
                  Frequently Asked Questions
                </p>
                <h2 className="font-display text-3xl font-semibold text-[#24332D]">
                  Common questions answered clearly
                </h2>
              </div>

              <div className="divide-y divide-[#DDD5C4] border-y border-[#DDD5C4]">
                {FAQ_ITEMS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={item.q}>
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                        className="w-full py-5 flex items-center justify-between gap-4 text-left"
                        aria-expanded={isOpen}
                      >
                        <span className="font-display text-base font-medium text-[#24332D]">
                          {item.q}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#145C45] shrink-0 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="pb-5 text-sm leading-relaxed text-[#52645C] pr-8">
                          {item.a}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* ================= ABOUT PAGE ================= */}
        {page === 'about' && (
          <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 space-y-16">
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
                  scholarship opportunities through transparent rules and direct official links.
                </p>
                <p className="mt-4 text-base leading-relaxed text-[#52645C]">
                  We developed Scholora because students routinely lose hours navigating
                  fragmented PDFs, outdated blogs, and inconsistent deadlines — and too often
                  miss financial aid they genuinely qualify for.
                </p>
              </div>
              <div className="lg:col-span-6">
                <div className="h-72 sm:h-96 lg:h-full rounded-3xl overflow-hidden border border-[#DDD5C4] bg-[#ECE6D8]">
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
                  <li>· Keeps your saved scholarships, attached documents, and status notes organized securely.</li>
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="card-surface rounded-2xl p-8">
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
              </div>
              <div className="card-surface rounded-2xl p-8">
                <p className="text-xs font-semibold tracking-wider text-[#145C45] mb-2">
                  Our Mission
                </p>
                <h2 className="font-display text-2xl font-semibold text-[#24332D]">
                  Pair verified public sources with thoughtful guidance tools
                </h2>
                <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#52645C]">
                  Empower learners to evaluate real eligibility criteria early, prepare accurate
                  documentation, and apply confidently through official scholarship portals.
                </p>
              </div>
            </div>
          </section>
        )}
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
                    className="hover:text-white transition-colors"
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
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="rounded-xl bg-[#D6B66A] px-4 py-2 text-sm font-semibold text-[#1E2B25] hover:bg-[#e1c681] transition-colors"
              >
                Sign Up
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="rounded-xl border border-[#F4F0E6]/35 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Login
              </button>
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
