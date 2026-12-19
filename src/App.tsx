import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { BottomNavigation } from '@/components/layout/BottomNavigation';
import { HomePage } from '@/pages/HomePage';
import { GalleryPage } from '@/pages/GalleryPage';
import { AboutPage } from '@/pages/AboutPage';
import { CampusLifePage } from '@/pages/CampusLifePage';
import { PublicEnrollmentPage } from '@/pages/PublicEnrollmentPage';
import { StaffApplicationPage } from '@/pages/StaffApplicationPage';
import { CoursesPage } from '@/pages/CoursesPage';
import { LearningPage } from '@/pages/LearningPage';
import { EnrollmentPage } from '@/pages/EnrollmentPage';
import { StudentPasswordSetupPage } from '@/pages/StudentPasswordSetupPage';
import { AdminPage } from '@/pages/AdminPage';
import { MeetingRoomPage } from '@/pages/MeetingRoomPage';
import { MeetingsPage } from '@/pages/MeetingsPage';
import { PublicMeetCreatePage } from '@/pages/PublicMeetCreatePage';
import { EventTicketPage } from '@/pages/EventTicketPage';
import { EventsPage } from '@/pages/EventsPage';
import { PollsPage } from '@/pages/PollsPage';
import { Base44MigrationPage } from '@/pages/Base44MigrationPage';
import { ServicesPage } from '@/pages/ServicesPage';
import { DonationsPage } from '@/pages/DonationsPage';
import { PortalsPage } from '@/pages/PortalsPage';
import { LoginPage } from '@/pages/LoginPage';
import { StudentPortalPage } from '@/pages/StudentPortalPage';
import { StudentRecoveryPage } from '@/pages/StudentRecoveryPage';
import { ChangePasswordPage } from '@/pages/ChangePasswordPage';
import { FirstAdminSetupPage } from '@/pages/FirstAdminSetupPage';
import { CustomerAccountPage } from '@/pages/CustomerAccountPage';
import { DigitalHubPage } from '@/pages/DigitalHubPage';
import { ForumPage } from '@/pages/ForumPage';
import { AdminCommunityPage } from '@/pages/AdminCommunityPage';
import { PaymentReceiptsPage } from '@/pages/PaymentReceiptsPage';
import { PublicResultVerificationPage } from '@/pages/PublicResultVerificationPage';
import { CertificateVerificationPage } from '@/pages/CertificateVerificationPage';
import { OnlineFormPage } from '@/pages/OnlineFormPage';
import { PublicContentPage } from '@/pages/PublicContentPage';
import { PayPage } from '@/pages/PayPage';
import { MusicPage } from '@/pages/MusicPage';
import { PortalNotificationsPage } from '@/pages/PortalNotificationsPage';
import { MyAccountPage } from '@/pages/MyAccountPage';
import { AIPage } from '@/pages/AIPage';
import { CVBuilderWorkspace } from '@/components/CVBuilderWorkspace';
import { PublicFeeStructurePage } from '@/pages/PublicFeeStructurePage';
import { CourseBookletPage } from '@/pages/CourseBookletPage';
import { AcademicCalendarPage } from '@/pages/AcademicCalendarPage';
import { CampaignStudioWorkspace } from '@/components/CampaignStudioWorkspace';
import { ParcelDeliveryPage } from '@/pages/ParcelDeliveryPage';
import { PortalMaintenanceGate } from '@/components/PortalMaintenanceGate';
import { Toaster } from '@/components/ui/sonner';

function ScrollToTop() {
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, search, hash]);
  return null;
}

const publicSeoPages: Record<string, { title: string; description: string }> = {
  "/": { title: "Navstar Digital Hub | ICT Training, Courses & Digital Services in Kenya", description: "Discover Navstar Digital Hub: practical computer and ICT training, professional courses, digital services, student support and secure online services in Kenya. Home of Technocrats." },
  "/about": { title: "Navstar Digital Hub | About, Founder & History", description: "Learn about Navstar Digital Hub, our mission, digital solutions, ICT training and commitment to practical technology skills in Kenya." },
  "/courses": { title: "Navstar Digital Hub | Computer & ICT Courses in Kenya", description: "Explore computer programming, web design, graphic design, automation, robotics, video editing and professional ICT courses at Navstar Digital Hub." },
  "/services": { title: "Navstar Digital Hub | Digital & Professional Services", description: "Access digital support, printing, document services, online applications and professional technology services from Navstar Digital Hub." },
  "/enrollment": { title: "Navstar Digital Hub | Apply & Enrol", description: "Explore enrolment information and apply for practical computer and ICT training at Navstar Digital Hub." },
  "/portals": { title: "Navstar Digital Hub Portals | Student, Tutor & Staff Access", description: "Find the official Navstar Digital Hub portal gateways for students, tutors, admissions, finance, principals and administrators." },
  "/cv-builder": { title: "Navstar Digital Hub | Professional CV Builder", description: "Create a professionally designed CV with editable sections, AI writing assistance and PDF or Word export using Navstar CV Studio." },
  "/ai": { title: "Navstar Digital Hub | AI Tools & Digital Learning", description: "Explore AI learning and digital assistance from Navstar Digital Hub." },
  "/analytics": { title: "Navstar Digital Hub | Navstar Analytics", description: "Navstar Analytics helps partner schools turn education data into insight and impact through academic reporting, school information and performance analytics." },
  "/campus-life": { title: "Navstar Digital Hub | Campus Life", description: "Explore student life, learning activities and community at Navstar Digital Hub." },
  "/gallery": { title: "Navstar Digital Hub | Photo Gallery", description: "View photos and highlights from Navstar Digital Hub." },
  "/learning": { title: "Navstar Digital Hub | Learning Resources", description: "Access learning information and digital study resources from Navstar Digital Hub." },
  "/events": { title: "Navstar Digital Hub | Events & Activities", description: "Discover upcoming events and activities at Navstar Digital Hub." },
  "/news": { title: "Navstar Digital Hub | News & Updates", description: "Read public news, announcements and updates from Navstar Digital Hub." },
  "/polls": { title: "Navstar Polls | Public Polls, Surveys & Elections", description: "Explore public polls, surveys and election-style voting experiences powered by Navstar Polls." },
  "/fee-structure": { title: "Navstar Digital Hub | Fees & Charges", description: "View published course fees and fee information for Navstar Digital Hub." },
  "/resources/course-booklet": { title: "Navstar Digital Hub | Course Booklet", description: "Read the Navstar Digital Hub course booklet and explore available training programmes." },
  "/resources/calendar": { title: "Navstar Digital Hub | Academic Calendar", description: "View the academic calendar and important dates for Navstar Digital Hub." },
  "/resources/posters": { title: "Navstar Digital Hub | Posters & Intake Promotions", description: "Explore Navstar Digital Hub course and intake promotion materials." },
  "/music": { title: "Navstar Digital Hub | Music", description: "Explore the music section of Navstar Digital Hub." },
  "/pay": { title: "Navstar Digital Hub | Secure Service Payments", description: "Pay for Navstar Digital Hub services securely using supported payment methods, including M-Pesa." },
  "/donations": { title: "Navstar Digital Hub | Donations & Support", description: "Learn how to support Navstar Digital Hub initiatives and digital learning programmes." },
  "/staff-application": { title: "Navstar Digital Hub | Careers & Staff Applications", description: "Explore opportunities and submit a staff application to Navstar Digital Hub." },
  "/admissions-letters": { title: "Navstar Digital Hub | Admissions Letters", description: "Access public admissions information and admissions letter services from Navstar Digital Hub." },
  "/forum": { title: "Navstar Digital Hub | Community Forum", description: "Join public discussions, share ideas and connect with the Navstar Digital Hub community." },
};

function RouteSeoMetadata() {
  const { pathname } = useLocation();
  useEffect(() => {
    const privateHost = ["admin.navstardigitalhub.co.ke", "student.navstardigitalhub.co.ke", "tutor.navstardigitalhub.co.ke", "finance.navstardigitalhub.co.ke"].includes(window.location.hostname.toLowerCase());
    const privateRoute = privateHost || pathname.startsWith("/admin") || ["/student", "/tutor", "/finance", "/admissions", "/principal"].includes(pathname) || pathname.startsWith("/login") || pathname.startsWith("/portals/") || pathname.startsWith("/payment-receipt/") || ["/student-portal", "/student-recovery", "/change-password", "/set-password", "/setup", "/my-account", "/account"].includes(pathname);
    const page = publicSeoPages[pathname] || (pathname.startsWith("/verify-result/") ? { title: "Verify Academic Result | Navstar Digital Hub", description: "Public verification of a Navstar Digital Hub academic result." } : pathname.startsWith("/verify-certificate/") ? { title: "Verify Certificate | Navstar Digital Hub", description: "Public verification of a Navstar Digital Hub certificate." } : null);
    document.title = page?.title || (privateRoute ? "Secure Portal | Navstar Digital Hub" : "Navstar Digital Hub | Home of Technocrats");
    const setMeta = (selector: string, attribute: string, value: string) => {
      let element = document.head.querySelector(selector) as HTMLMetaElement | null;
      if (!element) { element = document.createElement("meta"); document.head.appendChild(element); }
      element.setAttribute(attribute, value);
    };
    setMeta('meta[name="description"]', "content", page?.description || "Official Navstar Digital Hub website and secure digital services.");
    setMeta('meta[name="robots"]', "content", privateRoute ? "noindex, nofollow" : "index, follow");
    setMeta('meta[property="og:title"]', "content", document.title);
    setMeta('meta[property="og:description"]', "content", page?.description || "Official Navstar Digital Hub website and secure digital services.");
    setMeta('meta[property="og:url"]', "content", window.location.origin + pathname);
    let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) { canonical = document.createElement("link"); canonical.rel = "canonical"; document.head.appendChild(canonical); }
    canonical.href = window.location.origin + pathname;
  }, [pathname]);
  return null;
}

function IdleSessionGuard() {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const protectedPath = pathname.startsWith('/admin') || ['/student','/tutor','/finance','/admissions','/principal'].includes(pathname) || pathname.startsWith('/portals/') || pathname === '/student-portal' || pathname === '/my-account' || pathname === '/change-password'
    || pathname === '/set-password';
    if (!protectedPath) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let timeoutMs = 8 * 60 * 60 * 1000;
    const portalPathRole = pathname.startsWith('/portals/') ? pathname.split('/')[2] : ['student','tutor','finance','admissions','principal'].includes(pathname.slice(1)) ? pathname.slice(1) : '';
    let role = pathname === '/student-portal' ? 'student' : pathname.startsWith('/admin') || portalPathRole === 'admin' ? 'admin' : pathname.startsWith('/portals/') && portalPathRole !== 'notifications' ? portalPathRole : (localStorage.getItem('navstar:lastRole') || '');
    const returnTo = role === 'admin' ? '/admin' : role === 'student' ? '/student-portal' : role ? '/' + role : pathname + search + hash;
    const loginGate = () => role ? '/login?role=' + encodeURIComponent(role) + '&returnTo=' + encodeURIComponent(returnTo) : '/portals';
    let lastPing = 0;
    let active = true;
    const signOutForInactivity = async () => {
      await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
      if (active) navigate(loginGate(), { replace: true });
    };
    const resetIdleTimer = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { void signOutForInactivity(); }, timeoutMs);
      const now = Date.now();
      if (now - lastPing > 60000) {
        lastPing = now;
        void fetch('/api/auth/me').then(async response => {
          if (!response.ok) {
            if (active) navigate(loginGate(), { replace: true });
            return;
          }
          const result = await response.json() as { user?: { role?: string }; sessionTimeoutMinutes?: number };
          if (result.user?.role) role = result.user.role;
          if (result.sessionTimeoutMinutes) timeoutMs = Math.max(5, Math.min(480, result.sessionTimeoutMinutes)) * 60000;
          if (timer) { clearTimeout(timer); timer = setTimeout(() => { void signOutForInactivity(); }, timeoutMs); }
        }).catch(() => undefined);
      }
    };
    void fetch('/api/auth/me').then(async response => {
      if (!response.ok) { if (active) navigate(loginGate(), { replace: true }); return; }
      const result = await response.json() as { user?: { role?: string }; sessionTimeoutMinutes?: number };
      if (result.user?.role) role = result.user.role;
      if (result.sessionTimeoutMinutes) timeoutMs = Math.max(5, Math.min(480, result.sessionTimeoutMinutes)) * 60000;
      resetIdleTimer();
    }).catch(() => undefined);
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'mousemove', 'scroll', 'touchstart'];
    events.forEach(event => window.addEventListener(event, resetIdleTimer, { passive: true }));
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      events.forEach(event => window.removeEventListener(event, resetIdleTimer));
    };
  }, [pathname, search, hash, navigate]);

  return null;
}

function AppShell() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const host = window.location.hostname.toLowerCase();
    const hostEntry: Record<string, string> = {
      'admin.navstardigitalhub.co.ke': '/login?role=admin&returnTo=%2Fadmin',
      'student.navstardigitalhub.co.ke': '/login?role=student&returnTo=%2Fstudent-portal',
      'tutor.navstardigitalhub.co.ke': '/login?role=tutor&returnTo=%2Ftutor',
      'finance.navstardigitalhub.co.ke': '/login?role=finance&returnTo=%2Ffinance',
      'portals.navstardigitalhub.co.ke': '/portals',
    };
    const entry = hostEntry[host];
    if (!entry) return;

    if (pathname === '/') {
      navigate(entry, { replace: true });
      return;
    }

    const role = host.startsWith('admin.') ? 'admin'
      : host.startsWith('student.') ? 'student'
      : host.startsWith('tutor.') ? 'tutor'
      : host.startsWith('finance.') ? 'finance' : '';
    const returnTo = role === 'admin' ? '/admin' : role === 'student' ? '/student-portal' : role === 'tutor' ? '/tutor' : role === 'finance' ? '/finance' : '';
    if (role && pathname === '/portals/admin' && role === 'admin') {
      navigate('/admin', { replace: true });
      return;
    }
    if (role && pathname === '/login' && (new URLSearchParams(search).get('role') !== role || new URLSearchParams(search).get('returnTo') !== returnTo)) {
      navigate('/login?role=' + role + '&returnTo=' + encodeURIComponent(returnTo), { replace: true });
    }
  }, [navigate, pathname, search]);

  const standalone = pathname.startsWith('/admin')
    || pathname.startsWith('/portals/')
    || pathname === '/student-portal'
    || ['/student','/tutor','/finance','/admissions','/principal'].includes(pathname)
    || pathname === '/student-recovery'
    || pathname === '/login'
    || pathname === '/setup'
    || pathname === '/admin-reset'
    || pathname === '/change-password'
    || pathname === '/my-account'
    || pathname === '/staff-application'
    || pathname.startsWith('/delivery/')
    || pathname === '/meetings' || pathname.startsWith('/meetings/')
    || pathname === '/meet' || pathname.startsWith('/meet/');

  return (
    <>
      <div className={standalone ? 'min-h-screen' : 'flex min-h-screen flex-col pb-20 md:pb-0'}>
        {!standalone && <Navbar />}
        <div className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/courses" element={<CoursesPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/gallery" element={<GalleryPage />} />
            <Route path="/enrollment" element={<PublicEnrollmentPage />} />
            <Route path="/staff-application" element={<StaffApplicationPage />} />
            <Route path="/learning" element={<LearningPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/ai" element={<AIPage />} />
            <Route path="/cv-builder" element={<CVBuilderWorkspace />} />
            <Route path="/pay" element={<PayPage />} />
            <Route path="/donations" element={<DonationsPage />} />
            <Route path="/portals" element={<PortalsPage />} />
            <Route path="/portals/admin" element={<Navigate to="/admin" replace />} />
            <Route path="/portals/student" element={<Navigate to="/student" replace />} />
            <Route path="/portals/tutor" element={<Navigate to="/tutor" replace />} />
            <Route path="/portals/finance" element={<Navigate to="/finance" replace />} />
            <Route path="/portals/admissions" element={<Navigate to="/admissions" replace />} />
            <Route path="/portals/principal" element={<Navigate to="/principal" replace />} />
            <Route path="/student" element={<Navigate to="/student-portal" replace />} />
            <Route path="/tutor" element={<PortalsPage />} />
            <Route path="/finance" element={<PortalsPage />} />
            <Route path="/admissions" element={<PortalsPage />} />
            <Route path="/principal" element={<PortalsPage />} />
            <Route path="/student-portal" element={<PortalMaintenanceGate role="student"><StudentPortalPage /></PortalMaintenanceGate>} />
            <Route path="/portals/notifications" element={<PortalNotificationsPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/student-recovery" element={<StudentRecoveryPage />} />
            <Route path="/account" element={<CustomerAccountPage />} />
            <Route path="/my-account" element={<MyAccountPage />} />
            <Route path="/campus-life" element={<CampusLifePage />} />
            <Route path="/admissions-letters" element={<DigitalHubPage />} />
            <Route path="/analytics" element={<DigitalHubPage />} />
            <Route path="/forum" element={<ForumPage />} />
            <Route path="/forum/post/:id" element={<ForumPage />} />
            <Route path="/:id" element={<ForumPage />} />
            <Route path="/music" element={<MusicPage />} />
            <Route path="/change-password" element={<ChangePasswordPage />} />
            <Route path="/set-password" element={<StudentPasswordSetupPage />} />
            <Route path="/setup" element={<FirstAdminSetupPage />} />
            <Route path="/admin-reset" element={<Navigate to="/student-recovery" replace />} />
            <Route path="/enroll/:id" element={<EnrollmentPage />} />
            <Route path="/admin" element={<PortalMaintenanceGate role="admin"><AdminPage /></PortalMaintenanceGate>} />
            <Route path="/admin/migration" element={<PortalMaintenanceGate role="admin"><Base44MigrationPage /></PortalMaintenanceGate>} />
            <Route path="/admin/community" element={<PortalMaintenanceGate role="admin"><AdminCommunityPage /></PortalMaintenanceGate>} />
            <Route path="/admin/receipts" element={<PortalMaintenanceGate role="admin"><PaymentReceiptsPage /></PortalMaintenanceGate>} />
            <Route path="/payment-receipt/:id" element={<PaymentReceiptsPage />} />
            <Route path="/verify-result/:token" element={<PublicResultVerificationPage />} />
            <Route path="/verify-certificate/:token" element={<CertificateVerificationPage />} />
            <Route path="/forms/:slug" element={<OnlineFormPage />} />
            <Route path="/news" element={<PublicContentPage type="news" />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/polls/:pollId" element={<PollsPage />} />
            <Route path="/polls" element={<PollsPage />} />
            <Route path="/meet" element={<PublicMeetCreatePage />} />
            <Route path="/meet/:id" element={<MeetingRoomPage />} />
            <Route path="/meetings" element={<MeetingsPage />} />
            <Route path="/meetings/:id" element={<MeetingRoomPage />} />
            <Route path="/event-tickets/:slug" element={<EventTicketPage />} />
            <Route path="/delivery/:token" element={<ParcelDeliveryPage />} />
            <Route path="/fee-structure" element={<PublicFeeStructurePage />} />
            <Route path="/downloads" element={<Navigate to="/resources/course-booklet" replace />} />
            <Route path="/downloads/*" element={<Navigate to="/resources/course-booklet" replace />} />
            <Route path="/resources/course-booklet" element={<CourseBookletPage />} />
            <Route path="/resources/calendar" element={<AcademicCalendarPage />} />
            <Route path="/resources/posters" element={<main className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12"><div className="mx-auto max-w-7xl"><div className="mb-6 rounded-2xl bg-gradient-to-r from-[#071b37] via-[#104477] to-[#087b70] p-6 text-white"><p className="text-xs font-black uppercase tracking-widest text-amber-300">Downloads & Resources</p><h1 className="mt-2 text-3xl font-black">AI Posters & Intake Promotions</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-blue-100">Choose the current intake or a course, create a premium Navstar campaign and export a high-quality JPG for WhatsApp Status and Facebook.</p></div><CampaignStudioWorkspace /></div></main>} />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </div>
        {!standalone && pathname !== '/ai' && pathname !== '/login' && <Footer />}
        {!standalone && <BottomNavigation />}
      </div>
      <Toaster position="top-center" />
    </>
  );
}

function App() {
  return (
    <Router basename={import.meta.env.BASE_URL}>
      <ScrollToTop />
      <RouteSeoMetadata />
      <IdleSessionGuard />
      <AppShell />
    </Router>
  );
}

export default App;
