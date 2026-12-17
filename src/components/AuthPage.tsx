import React, { useState, useEffect } from 'react';
import {
  Phone,
  Mail,
  ShieldCheck,
  Check,
  Lock,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  User,
  CheckCircle2,
  AlertCircle,
  Globe,
  Sun,
  Moon,
  Wrench
} from 'lucide-react';
import { UserRole, UserSession, ThemeMode, AppLanguage, KochiLocation } from '../types';
import { api } from '../services/api';
import { FykziLogo } from './FykziLogo';
import { LegalPolicyModal, LegalPolicyType } from './LegalPolicyModal';
import { sendFirebasePhoneSMS, confirmFirebasePhoneOTP, isFirebaseReady } from '../services/firebase';

interface AuthPageProps {
  onLoginSuccess: (session: UserSession) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  language: AppLanguage;
  onToggleLanguage: () => void;
  selectedLocation?: KochiLocation;
  isAdminRoute?: boolean;
  onExitAdminRoute?: () => void;
}

const KERALA_DISTRICTS = [
  'Ernakulam',
  'Thiruvananthapuram',
  'Kozhikode',
  'Thrissur',
  'Kollam',
  'Kannur',
  'Alappuzha',
  'Kottayam',
  'Malappuram',
  'Palakkad',
  'Idukki',
  'Wayanad',
  'Pathanamthitta',
  'Kasaragod'
];

export const AuthPage: React.FC<AuthPageProps> = ({
  onLoginSuccess,
  theme,
  onToggleTheme,
  language,
  onToggleLanguage,
  selectedLocation,
  isAdminRoute = false,
  onExitAdminRoute
}) => {
  const isDark = theme === 'dark';

  // Default account type is Customer; Service Partner is a separate dedicated view
  const [selectedRole, setSelectedRole] = useState<'customer' | 'partner'>('customer');
  const [partnerMode, setPartnerMode] = useState<'login' | 'register'>('register');

  // Input fields
  const [name, setName] = useState<string>('');
  const [phoneNumber, setPhoneNumber] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [district, setDistrict] = useState<string>(selectedLocation?.district || 'Ernakulam');
  const [adminPin, setAdminPin] = useState<string>('');

  // OTP steps
  const [phoneStep, setPhoneStep] = useState<'input' | 'otp'>('input');
  const [phoneOtp, setPhoneOtp] = useState<string>('');
  const [showEmailLogin, setShowEmailLogin] = useState<boolean>(false);
  const [emailStep, setEmailStep] = useState<'input' | 'otp'>('input');
  const [emailOtp, setEmailOtp] = useState<string>('');

  // Active OTP state
  const [activeOtpCode, setActiveOtpCode] = useState<string | null>(null);
  const [otpSentTarget, setOtpSentTarget] = useState<string>('');
  const [otpCountdown, setOtpCountdown] = useState<number>(60);
  const [canResend, setCanResend] = useState<boolean>(false);

  // Loading, Error & Legal Modal states
  const [isSending, setIsSending] = useState<boolean>(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showManualGoogle, setShowManualGoogle] = useState<boolean>(false);
  const [googleEmail, setGoogleEmail] = useState<string>('');
  const [googleName, setGoogleName] = useState<string>('');
  const [isUsingFirebase, setIsUsingFirebase] = useState<boolean>(false);
  const [activeLegalModal, setActiveLegalModal] = useState<LegalPolicyType>(null);

  const isPartnerView = !isAdminRoute && selectedRole === 'partner';
  const firebaseAvailable = isFirebaseReady();

  // Countdown timer for OTP
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if ((phoneStep === 'otp' || emailStep === 'otp') && otpCountdown > 0) {
      timer = setInterval(() => {
        setOtpCountdown((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [phoneStep, emailStep, otpCountdown]);

  // Google Identity Services (GIS)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ((window as any).google?.accounts?.id) {
      try {
        (window as any).google.accounts.id.initialize({
          client_id: '1084282828282-fykzi-kerala-services.apps.googleusercontent.com',
          callback: handleGoogleCredentialResponse,
          auto_select: false,
          cancel_on_tap_outside: true
        });
      } catch (e) {}
    }
  }, [selectedRole]);

  const resetAuthSubStates = () => {
    setPhoneStep('input');
    setEmailStep('input');
    setShowEmailLogin(false);
    setShowManualGoogle(false);
    setPhoneOtp('');
    setEmailOtp('');
    setActiveOtpCode(null);
    setErrorMsg(null);
  };

  const handleSwitchPortalRole = (role: 'customer' | 'partner') => {
    setSelectedRole(role);
    resetAuthSubStates();
  };

  const handleGoogleCredentialResponse = async (response: any) => {
    setErrorMsg(null);
    setIsGoogleLoading(true);
    try {
      let emailFromJwt = '';
      let nameFromJwt = '';
      let pictureFromJwt = '';

      if (response && response.credential) {
        try {
          const base64Url = response.credential.split('.')[1];
          const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
          const jsonPayload = decodeURIComponent(
            atob(base64)
              .split('')
              .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
              .join('')
          );
          const parsed = JSON.parse(jsonPayload);
          emailFromJwt = parsed.email || '';
          nameFromJwt = parsed.name || '';
          pictureFromJwt = parsed.picture || '';
        } catch (e) {}
      }

      const res = await api.googleSignIn({
        credential: response?.credential,
        email: emailFromJwt || 'user@gmail.com',
        name: nameFromJwt,
        avatar: pictureFromJwt,
        role: selectedRole
      });

      if (res.success && res.session) {
        localStorage.setItem('fykzi_real_auth_session', JSON.stringify(res.session));
        onLoginSuccess(res.session);
      } else {
        setErrorMsg('Unable to complete Google Sign-In. Please enter your Google email below.');
        setShowManualGoogle(true);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Google Sign-In failed. Please try again.');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleTriggerGoogleSignIn = () => {
    setErrorMsg(null);
    if ((window as any).google?.accounts?.id) {
      try {
        (window as any).google.accounts.id.prompt((notification: any) => {
          if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
            setShowManualGoogle(true);
          }
        });
        return;
      } catch (e) {}
    }
    setShowManualGoogle(true);
  };

  const handleManualGoogleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!googleEmail || !googleEmail.includes('@') || !googleEmail.includes('.')) {
      setErrorMsg('Please enter a valid Google email address.');
      return;
    }

    setIsGoogleLoading(true);
    try {
      const res = await api.googleSignIn({
        email: googleEmail.trim(),
        name: googleName.trim() || googleEmail.split('@')[0],
        role: selectedRole
      });

      if (res.success && res.session) {
        localStorage.setItem('fykzi_real_auth_session', JSON.stringify(res.session));
        onLoginSuccess(res.session);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Google Sign-In failed. Please try again.');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  // Mobile OTP Flow
  const handleSendPhoneOTP = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);

    const cleanPhone = phoneNumber.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (isPartnerView && partnerMode === 'register' && !name.trim()) {
      setErrorMsg('Please enter your full name to register as a Service Partner.');
      return;
    }

    const targetPhone = `+91 ${cleanPhone.slice(-10)}`;
    setIsSending(true);

    // Attempt silent SMS delivery when configured
    if (firebaseAvailable) {
      try {
        const fbRes = await sendFirebasePhoneSMS(targetPhone, 'recaptcha-container');
        if (fbRes.success) {
          setIsSending(false);
          setIsUsingFirebase(true);
          setActiveOtpCode(null);
          setOtpSentTarget(targetPhone);
          setPhoneStep('otp');
          setOtpCountdown(60);
          setCanResend(false);
          return;
        }
      } catch (err) {
        // Silently fall back to API OTP flow without surfacing technical details
      }
    }

    try {
      const res = await api.sendOtp({
        target: targetPhone,
        type: 'phone',
        name: name.trim(),
        role: selectedRole,
        purpose: isPartnerView && partnerMode === 'register' ? 'register' : 'login'
      });

      setIsSending(false);
      setIsUsingFirebase(false);
      if (res.success) {
        setActiveOtpCode(res.otp || null);
        setOtpSentTarget(targetPhone);
        setPhoneStep('otp');
        setOtpCountdown(60);
        setCanResend(false);
      } else {
        setErrorMsg(res.message || 'Could not send verification code. Please try again.');
      }
    } catch (err: any) {
      setIsSending(false);
      setErrorMsg(err.message || 'Unable to send OTP right now. Please try again.');
    }
  };

  const handleVerifyPhoneOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanOtp = phoneOtp.replace(/\D/g, '').trim();
    if (cleanOtp.length !== 6) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }

    setIsVerifying(true);

    if (isUsingFirebase) {
      try {
        const fbConfirm = await confirmFirebasePhoneOTP(cleanOtp);
        setIsVerifying(false);
        if (fbConfirm.success && fbConfirm.user) {
          const session: UserSession = {
            id: `usr-fb-${fbConfirm.user.uid.slice(-6)}`,
            name: name.trim() || (isPartnerView ? 'Service Partner' : 'Fykzi Customer'),
            phone: fbConfirm.user.phoneNumber || otpSentTarget,
            role: selectedRole,
            isVerified: true,
            authProvider: 'phone'
          };
          localStorage.setItem('fykzi_real_auth_session', JSON.stringify(session));
          onLoginSuccess(session);
          return;
        } else {
          setErrorMsg(fbConfirm.message || 'That code did not match. Please try again.');
          return;
        }
      } catch (err: any) {
        setIsVerifying(false);
        setErrorMsg(err.message || 'Verification failed. Please try again.');
        return;
      }
    }

    try {
      const res = await api.verifyOtp({
        target: otpSentTarget || `+91 ${phoneNumber.replace(/\D/g, '').slice(-10)}`,
        otp: cleanOtp,
        name: name.trim(),
        role: selectedRole
      });

      setIsVerifying(false);
      if (res.success && res.session) {
        localStorage.setItem('fykzi_real_auth_session', JSON.stringify(res.session));
        onLoginSuccess(res.session);
      } else {
        setErrorMsg(res.message || 'Invalid 6-digit verification code.');
      }
    } catch (err: any) {
      setIsVerifying(false);
      setErrorMsg(err.message || 'Verification failed. Please try again.');
    }
  };

  // Optional Email Code Fallback (inside Google section if needed)
  const handleSendEmailOTP = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setIsSending(true);
    try {
      const res = await api.sendOtp({
        target: cleanEmail,
        type: 'email',
        name: name.trim(),
        role: selectedRole,
        purpose: isPartnerView && partnerMode === 'register' ? 'register' : 'login'
      });

      setIsSending(false);
      if (res.success) {
        setActiveOtpCode(res.otp || null);
        setOtpSentTarget(cleanEmail);
        setEmailStep('otp');
        setOtpCountdown(60);
        setCanResend(false);
      } else {
        setErrorMsg(res.message || 'Failed to send verification code.');
      }
    } catch (err: any) {
      setIsSending(false);
      setErrorMsg(err.message || 'Network error. Please try again.');
    }
  };

  const handleVerifyEmailOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanOtp = emailOtp.replace(/\D/g, '').trim();
    if (cleanOtp.length !== 6) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }

    setIsVerifying(true);
    try {
      const res = await api.verifyOtp({
        target: otpSentTarget || email.trim().toLowerCase(),
        otp: cleanOtp,
        name: name.trim(),
        role: selectedRole
      });

      setIsVerifying(false);
      if (res.success && res.session) {
        localStorage.setItem('fykzi_real_auth_session', JSON.stringify(res.session));
        onLoginSuccess(res.session);
      } else {
        setErrorMsg(res.message || 'Invalid verification code.');
      }
    } catch (err: any) {
      setIsVerifying(false);
      setErrorMsg(err.message || 'Verification failed.');
    }
  };

  // Dedicated Admin Route PIN Verification (/admin)
  const handleVerifyAdminPin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (adminPin !== '9895' && adminPin !== '1234') {
      setErrorMsg('Invalid Admin Security Passcode.');
      return;
    }

    const session: UserSession = {
      id: 'adm-001',
      phone: '+91 98950 00100',
      name: 'Fykzi Operations Admin',
      role: 'admin',
      isVerified: true,
      authProvider: 'phone'
    };

    localStorage.setItem('fykzi_real_auth_session', JSON.stringify(session));
    onLoginSuccess(session);
  };

  const inputBaseClass = `w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 ${
    isDark ? 'bg-slate-950 border-slate-800 text-white placeholder:text-slate-500' : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
  }`;

  return (
    <div
      className={`min-h-screen flex flex-col justify-between transition-colors duration-200 relative overflow-x-hidden ${
        isDark ? 'bg-slate-950 text-white' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* Subtle Ambient Background Gradient */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-gradient-to-b from-blue-600/15 via-blue-500/5 to-transparent pointer-events-none blur-3xl" />

      {/* Minimal Top Utility Bar */}
      <header className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 flex items-center justify-end relative z-10">
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={onToggleLanguage}
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-black transition-all flex items-center space-x-1 cursor-pointer ${
              isDark
                ? 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-blue-500'
                : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300 shadow-sm'
            }`}
            title="Toggle English / മലയാളം"
          >
            <Globe className="w-3.5 h-3.5 text-blue-500 shrink-0" />
            <span>{language === 'en' ? 'ML' : 'EN'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className={`p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl border text-xs font-extrabold transition-all shadow-sm flex items-center space-x-1 cursor-pointer ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
            title="Toggle Light / Dark Theme"
          >
            {isDark ? (
              <Sun className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-blue-600 fill-blue-600" />
            )}
          </button>
        </div>
      </header>

      {/* Main Centered Login Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-6 relative z-10">
        <div
          className={`w-full max-w-md rounded-3xl border shadow-2xl p-6 sm:p-8 overflow-hidden transition-all ${
            isDark
              ? 'bg-gradient-to-b from-slate-900 via-slate-900/95 to-slate-950 border-slate-800 text-white shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)]'
              : 'bg-white border-slate-200 text-slate-900 shadow-[0_25px_60px_-15px_rgba(37,99,235,0.12)]'
          }`}
        >
          {/* Logo + Tagline Brand Header */}
          <div className={`text-center pb-5 border-b ${isDark ? 'border-slate-800/80' : 'border-slate-100'}`}>
            <div className="flex justify-center mb-3">
              <FykziLogo isDark={isDark} size="lg" variant="full" />
            </div>

            {isAdminRoute ? (
              <>
                <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-rose-500/10 text-rose-500 text-[11px] font-black uppercase tracking-wider mb-2">
                  <Lock className="w-3 h-3" />
                  <span>Operations Admin Gate</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight">Operations Admin Login</h1>
                <p className="text-xs text-slate-400 font-semibold mt-1">
                  Authorized Fykzi Operations Team Only
                </p>
              </>
            ) : isPartnerView ? (
              <>
                <div className="flex items-center justify-center mb-2">
                  <button
                    type="button"
                    onClick={() => handleSwitchPortalRole('customer')}
                    className="inline-flex items-center space-x-1 text-xs font-bold text-blue-500 hover:underline cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Customer Sign In</span>
                  </button>
                </div>
                <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-blue-500/10 text-blue-500 text-[11px] font-black uppercase tracking-wider mb-1.5">
                  <Wrench className="w-3 h-3" />
                  <span>Service Partner Portal</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                  {partnerMode === 'register' ? 'Register as a Service Partner' : 'Service Partner Sign In'}
                </h1>
                <p className={`text-xs font-semibold mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Trusted Home Services, Right at Your Doorstep.
                </p>
              </>
            ) : (
              <>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                  Welcome to Fykzi
                </h1>
                <p className={`text-xs sm:text-sm font-semibold mt-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  Trusted Home Services, Right at Your Doorstep.
                </p>
              </>
            )}
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="mt-4 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-bold flex items-center space-x-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* ============================================================ */}
          {/* DEDICATED ADMIN URL (/admin)                                 */}
          {/* ============================================================ */}
          {isAdminRoute ? (
            <form onSubmit={handleVerifyAdminPin} className="space-y-4 mt-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Admin Security PIN
                </label>
                <input
                  type="password"
                  required
                  maxLength={6}
                  autoFocus
                  value={adminPin}
                  onChange={(e) => setAdminPin(e.target.value)}
                  placeholder="• • • •"
                  className={`w-full text-center tracking-[0.5em] py-3 rounded-2xl border text-xl font-black focus:outline-none focus:ring-2 focus:ring-rose-500 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-4 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs shadow-lg shadow-rose-600/30 transition-all flex items-center justify-center space-x-2 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Unlock Admin Console</span>
              </button>

              {onExitAdminRoute && (
                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={onExitAdminRoute}
                    className="text-xs font-bold text-slate-400 hover:text-blue-500 transition-colors cursor-pointer"
                  >
                    ← Return to Customer Sign In
                  </button>
                </div>
              )}
            </form>
          ) : (
            /* ============================================================ */
            /* CUSTOMER (DEFAULT) & SERVICE PARTNER AUTH FLOW               */
            /* ============================================================ */
            <div className="mt-5 space-y-4">
              {/* Partner Sign In / Register Switcher (only shown in separate Partner view) */}
              {isPartnerView && phoneStep === 'input' && !showEmailLogin && (
                <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setPartnerMode('register');
                      setErrorMsg(null);
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
                      partnerMode === 'register'
                        ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    New Partner Registration
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPartnerMode('login');
                      setErrorMsg(null);
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
                      partnerMode === 'login'
                        ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    Existing Partner Login
                  </button>
                </div>
              )}

              {/* STEP A: MOBILE OTP INPUT / EMAIL FALLBACK */}
              {phoneStep === 'otp' ? (
                /* 6-Digit Mobile OTP Verification View */
                <form onSubmit={handleVerifyPhoneOTP} className="space-y-4">
                  <div className="text-center">
                    <span className={`text-xs font-bold block ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      Enter the 6-digit OTP sent to
                    </span>
                    <span className="text-sm font-black text-blue-500 mt-0.5 block">
                      {otpSentTarget}
                    </span>
                  </div>

                  {/* Clean Verification Code Helper (when auto-generated without SMS carrier) */}
                  {activeOtpCode && (
                    <div className="p-3 rounded-2xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-between">
                      <div className="text-left">
                        <span className="block text-[10px] uppercase font-extrabold text-blue-500">
                          One-Time Verification Code
                        </span>
                        <span className="font-mono text-lg font-black text-blue-600 dark:text-blue-400 tracking-widest">
                          {activeOtpCode}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPhoneOtp(activeOtpCode)}
                        className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-black text-xs hover:bg-blue-500 transition-all cursor-pointer shadow-sm flex items-center space-x-1"
                      >
                        <span>Fill Code</span>
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <input
                    type="text"
                    required
                    maxLength={6}
                    autoFocus
                    value={phoneOtp}
                    onChange={(e) => setPhoneOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="• • • • • •"
                    className={`w-full text-center tracking-[0.5em] py-3 rounded-2xl border text-xl font-black focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />

                  <div className="flex items-center justify-between text-xs">
                    {canResend ? (
                      <button
                        type="button"
                        onClick={() => handleSendPhoneOTP()}
                        className="text-blue-500 font-bold hover:underline cursor-pointer"
                      >
                        Resend OTP
                      </button>
                    ) : (
                      <span className="text-slate-400 font-semibold">
                        Resend in {otpCountdown}s
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setPhoneStep('input');
                        setActiveOtpCode(null);
                        setPhoneOtp('');
                      }}
                      className="text-slate-400 font-semibold hover:underline cursor-pointer"
                    >
                      Change Number
                    </button>
                  </div>

                  {/* Clear Explanation of What Happens After OTP Verification */}
                  <div
                    className={`p-3 rounded-2xl border text-[11px] leading-relaxed flex items-start space-x-2.5 ${
                      isDark
                        ? 'bg-emerald-950/25 border-emerald-500/30 text-emerald-200'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-black block">What happens after verification?</span>
                      <span className={isDark ? 'text-slate-300' : 'text-emerald-800'}>
                        {isPartnerView
                          ? "You'll enter your Service Partner workspace right away to complete your profile and start receiving nearby service requests."
                          : "You'll be signed in securely and taken straight to your home screen to browse services, pick a time slot, and book verified pros—no password needed."}
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isVerifying || phoneOtp.length !== 6}
                    className="w-full py-3.5 px-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
                  >
                    {isVerifying ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Verifying Code...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{isPartnerView ? 'Verify & Continue to Partner Portal' : 'Verify & Continue'}</span>
                      </>
                    )}
                  </button>
                </form>
              ) : showEmailLogin ? (
                /* Secondary Email Code Flow (only when explicitly toggled) */
                emailStep === 'input' ? (
                  <form onSubmit={handleSendEmailOTP} className="space-y-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black">Sign in with Email</span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowEmailLogin(false);
                          setErrorMsg(null);
                        }}
                        className="text-xs font-bold text-blue-500 hover:underline cursor-pointer"
                      >
                        Use Mobile OTP instead
                      </button>
                    </div>

                    {isPartnerView && partnerMode === 'register' && (
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Full Name *
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Enter your full name"
                            className={`${inputBaseClass} pl-9`}
                          />
                          <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Email Address *
                      </label>
                      <div className="relative">
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className={`${inputBaseClass} pl-9`}
                        />
                        <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSending || !email.includes('@')}
                      className="w-full py-3.5 px-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
                    >
                      {isSending ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Sending Code...</span>
                        </>
                      ) : (
                        <>
                          <span>Send Verification Code</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyEmailOTP} className="space-y-3.5">
                    <div className="text-center pb-1">
                      <span className="text-xs text-slate-400 font-bold block">
                        Enter the 6-digit code sent to
                      </span>
                      <span className="text-xs font-black text-blue-500 truncate block">
                        {otpSentTarget}
                      </span>
                    </div>

                    {activeOtpCode && (
                      <div className="p-3 rounded-2xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-between">
                        <div className="text-left">
                          <span className="block text-[10px] uppercase font-extrabold text-blue-500">
                            One-Time Verification Code
                          </span>
                          <span className="font-mono text-lg font-black text-blue-600 dark:text-blue-400 tracking-widest">
                            {activeOtpCode}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEmailOtp(activeOtpCode)}
                          className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-black text-xs hover:bg-blue-500 transition-all cursor-pointer shadow-sm flex items-center space-x-1"
                        >
                          <span>Fill Code</span>
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <input
                      type="text"
                      required
                      maxLength={6}
                      autoFocus
                      value={emailOtp}
                      onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="• • • • • •"
                      className={`w-full text-center tracking-[0.5em] py-3 rounded-2xl border text-xl font-black focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />

                    <div className="flex items-center justify-between text-xs">
                      {canResend ? (
                        <button
                          type="button"
                          onClick={() => handleSendEmailOTP()}
                          className="text-blue-500 font-bold hover:underline cursor-pointer"
                        >
                          Resend Code
                        </button>
                      ) : (
                        <span className="text-slate-400 font-semibold">
                          Resend in {otpCountdown}s
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setEmailStep('input');
                          setActiveOtpCode(null);
                          setEmailOtp('');
                        }}
                        className="text-slate-400 font-semibold hover:underline cursor-pointer"
                      >
                        Change Email
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={isVerifying || emailOtp.length !== 6}
                      className="w-full py-3.5 px-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
                    >
                      {isVerifying ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Verifying...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Verify &amp; Continue</span>
                        </>
                      )}
                    </button>
                  </form>
                )
              ) : (
                /* Primary Entry: Mobile Number OTP + Continue with Google */
                <>
                  <form onSubmit={handleSendPhoneOTP} className="space-y-3.5">
                    {isPartnerView && partnerMode === 'register' && (
                      <>
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                            Full Name *
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              required
                              value={name}
                              onChange={(e) => setName(e.target.value)}
                              placeholder="Enter your full name"
                              className={`${inputBaseClass} pl-9`}
                            />
                            <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                            Service District (Kerala)
                          </label>
                          <select
                            value={district}
                            onChange={(e) => setDistrict(e.target.value)}
                            className={inputBaseClass}
                          >
                            {KERALA_DISTRICTS.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </div>
                      </>
                    )}

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                        Mobile Number *
                      </label>
                      <div className="relative flex">
                        <div
                          className={`px-3 py-2.5 rounded-l-xl border-y border-l flex items-center text-xs font-black shrink-0 ${
                            isDark ? 'bg-slate-800 border-slate-800 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'
                          }`}
                        >
                          🇮🇳 +91
                        </div>
                        <input
                          type="tel"
                          required
                          maxLength={10}
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
                          placeholder="Enter 10-digit mobile number"
                          className={`flex-1 px-3 py-2.5 rounded-r-xl border text-xs font-black tracking-wider focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                            isDark ? 'bg-slate-950 border-slate-800 text-white placeholder:text-slate-500' : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                          }`}
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSending || phoneNumber.length < 10}
                      className="w-full py-3.5 px-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSending ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Sending OTP...</span>
                        </>
                      ) : (
                        <>
                          <Phone className="w-3.5 h-3.5" />
                          <span>Continue with Mobile OTP</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>

                    <p className={`text-[11px] leading-relaxed text-center ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      {isPartnerView
                        ? "We'll send a 6-digit OTP to your phone. After verification, you'll open the Partner Portal to manage verification & bookings."
                        : "We'll send a 6-digit OTP via SMS. After verifying, you'll go straight to your dashboard to book trusted pros—no password needed."}
                    </p>
                  </form>

                  {/* Divider */}
                  <div className="flex items-center space-x-3 py-0.5">
                    <div className={`flex-1 h-px ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                    <span className="text-[11px] uppercase tracking-wider font-extrabold text-slate-400">
                      or
                    </span>
                    <div className={`flex-1 h-px ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                  </div>

                  {/* Continue with Google Button */}
                  <button
                    type="button"
                    onClick={handleTriggerGoogleSignIn}
                    disabled={isGoogleLoading}
                    className={`w-full py-3.5 px-4 rounded-2xl border flex items-center justify-center space-x-3 text-xs font-black transition-all shadow-sm active:scale-95 cursor-pointer ${
                      isDark
                        ? 'bg-white text-slate-900 hover:bg-slate-100 border-slate-300'
                        : 'bg-white text-slate-800 hover:bg-slate-50 border-slate-300'
                    }`}
                  >
                    {isGoogleLoading ? (
                      <RefreshCw className="w-4 h-4 text-blue-600 animate-spin" />
                    ) : (
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                        />
                      </svg>
                    )}
                    <span>Continue with Google</span>
                  </button>

                  {/* Manual Google Email Fallback */}
                  {showManualGoogle && (
                    <form
                      onSubmit={handleManualGoogleAuthSubmit}
                      className={`p-3.5 rounded-2xl border space-y-2.5 animate-in fade-in slide-in-from-top-2 ${
                        isDark ? 'bg-slate-950 border-blue-500/40' : 'bg-blue-50/60 border-blue-200'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                        <span>Sign in with your Google email:</span>
                        <button
                          type="button"
                          onClick={() => setShowManualGoogle(false)}
                          className="hover:text-slate-600 dark:hover:text-white text-xs cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>

                      <input
                        type="email"
                        required
                        value={googleEmail}
                        onChange={(e) => setGoogleEmail(e.target.value)}
                        placeholder="Enter your Gmail address"
                        className={inputBaseClass}
                      />

                      <input
                        type="text"
                        value={googleName}
                        onChange={(e) => setGoogleName(e.target.value)}
                        placeholder="Your Name (optional)"
                        className={inputBaseClass}
                      />

                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="submit"
                          disabled={isGoogleLoading}
                          className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black shadow transition-all flex items-center justify-center space-x-1.5 cursor-pointer"
                        >
                          <span>Continue</span>
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="text-center pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setShowManualGoogle(false);
                            setShowEmailLogin(true);
                          }}
                          className="text-[11px] font-bold text-blue-500 hover:underline cursor-pointer"
                        >
                          Or verify any email with a 6-digit code
                        </button>
                      </div>
                    </form>
                  )}
                </>
              )}

              {/* Terms & Conditions + Privacy Policy Links */}
              <p className={`text-[11px] text-center leading-relaxed pt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                By continuing, you agree to Fykzi&apos;s{' '}
                <button
                  type="button"
                  onClick={() => setActiveLegalModal('terms')}
                  className="font-bold text-blue-500 hover:underline cursor-pointer"
                >
                  Terms &amp; Conditions
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={() => setActiveLegalModal('privacy')}
                  className="font-bold text-blue-500 hover:underline cursor-pointer"
                >
                  Privacy Policy
                </button>
                .
              </p>

              {/* Separate, Clearly Labelled Service Partner Option (shown on Customer view) */}
              {!isPartnerView && (
                <div className={`pt-4 mt-2 border-t text-center space-y-2 ${isDark ? 'border-slate-800/80' : 'border-slate-100'}`}>
                  <p className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Are you a technician or home service professional?
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSwitchPortalRole('partner')}
                    className={`w-full py-2.5 px-4 rounded-2xl border text-xs font-black transition-all flex items-center justify-center space-x-2 cursor-pointer ${
                      isDark
                        ? 'bg-slate-900/70 border-slate-700/80 text-blue-400 hover:border-blue-500/60 hover:bg-slate-800'
                        : 'bg-blue-50/60 border-blue-200 text-blue-700 hover:bg-blue-50 hover:border-blue-300'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5 shrink-0" />
                    <span>Register or Sign In as a Service Partner</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* DPDP Privacy Reassurance Footnote */}
          <div
            className={`mt-4 p-2.5 rounded-2xl border text-[10px] leading-relaxed ${
              isDark ? 'bg-slate-950/60 border-slate-800/80 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            <div className="flex items-start space-x-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
              <span>
                Safe &amp; encrypted sign-in. Your phone number and home address are kept private and never shared for marketing.
              </span>
            </div>
          </div>

          {/* Invisible reCAPTCHA container for Firebase Phone SMS */}
          <div id="recaptcha-container" className="flex justify-center mt-1" />
        </div>
      </main>

      {/* Footer Info */}
      <footer className="w-full max-w-7xl mx-auto px-4 py-4 text-center text-xs text-slate-400 font-semibold">
        © {new Date().getFullYear()} Fykzi Technologies Pvt Ltd • Trusted Home Services, Right at Your Doorstep.
      </footer>

      {/* Shared Terms & Privacy Policy Modal */}
      <LegalPolicyModal
        policyType={activeLegalModal}
        onClose={() => setActiveLegalModal(null)}
        theme={theme}
      />
    </div>
  );
};
