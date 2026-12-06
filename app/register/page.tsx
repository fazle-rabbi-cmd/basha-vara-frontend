'use client';

import { PageLayout } from '@/components/layout/page-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { useAuth } from '@/features/auth/auth-context';
import { useToast } from '@/components/shared/toast';
import { useState, Suspense } from 'react';
import Link from 'next/link';
import { Building2, User, Building } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { GoogleSignInButton } from '@/features/auth/google-sign-in-button';
import { useTranslations } from '@/i18n';

function RegisterContent() {
  const { register, googleLogin } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations();
  const roleParam = searchParams.get('role') as 'tenant' | 'landlord' | null;

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    role: roleParam || 'tenant',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    // Name validation
    if (!formData.name.trim()) {
      newErrors.name = t.common.auth.nameRequired;
    } else if (formData.name.trim().length < 2) {
      newErrors.name = t.common.auth.nameTooShort;
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim()) {
      newErrors.email = t.common.auth.emailRequired;
    } else if (!emailRegex.test(formData.email)) {
      newErrors.email = t.common.auth.invalidEmail;
    }

    // Phone validation (optional but must be valid if provided)
    if (formData.phone && formData.phone.trim()) {
      const phoneRegex = /^\+?[\d\s-]{10,}$/;
      if (!phoneRegex.test(formData.phone)) {
        newErrors.phone = t.common.auth.invalidPhone;
      }
    }

    // Password validation
    if (!formData.password) {
      newErrors.password = t.common.auth.passwordRequired;
    } else if (formData.password.length < 6) {
      newErrors.password = t.common.auth.passwordTooShort;
    }

    // Confirm password validation
    if (!formData.confirmPassword) {
      newErrors.confirmPassword = t.common.auth.confirmPasswordRequired;
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = t.common.auth.passwordsDoNotMatch;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
      const user = await register({
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        password: formData.password,
        role: formData.role as 'tenant' | 'landlord',
      });
      showToast('success', t.common.auth.registrationSuccess);
      // Redirect based on role
      if (user.role === 'tenant') {
        router.push('/tenant/dashboard');
      } else if (user.role === 'landlord') {
        router.push('/landlord/dashboard');
      } else {
        router.push('/');
      }
    } catch (error: any) {
      showToast('error', error.message || t.common.auth.registrationFailed);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    try {
      const user = await googleLogin(credential, formData.role as 'tenant' | 'landlord');
      showToast('success', t.common.auth.googleLoginSuccess);
      if (user.role === 'tenant') {
        router.push('/tenant/dashboard');
      } else if (user.role === 'landlord') {
        router.push('/landlord/dashboard');
      } else if (user.role === 'admin') {
        router.push('/admin/dashboard');
      } else {
        router.push('/');
      }
    } catch (error: any) {
      const errorMessage = error.message || t.common.auth.googleLoginFailed;
      showToast('error', errorMessage);
    }
  };

  const handleRoleSelect = (role: 'tenant' | 'landlord') => {
    setFormData(prev => ({ ...prev, role }));
  };

  return (
    <PageLayout hideBottomNav>
      <div className="min-h-[calc(100vh-200px)] flex items-center justify-center py-12 px-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-primary text-primary-foreground mx-auto mb-4">
              <Building2 className="h-8 w-8" />
            </div>
            <h1 className="text-3xl font-bold text-foreground mb-2">{t.common.auth.registerTitle}</h1>
            <p className="text-muted-foreground">{t.common.auth.registerDescription}</p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{t.common.auth.signUp}</CardTitle>
              <CardDescription>Choose your role and fill in your details</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 mb-6">
                <button
                  type="button"
                  onClick={() => handleRoleSelect('tenant')}
                  className={`p-4 rounded-lg border-2 transition-colors ${
                    formData.role === 'tenant'
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                  }`}
                >
                  <User className={`h-6 w-6 mx-auto mb-2 ${formData.role === 'tenant' ? 'text-primary' : 'text-muted-foreground'}`} />
                  <div className="font-medium text-foreground">{t.common.auth.iAmTenant}</div>
                  <div className="text-xs text-muted-foreground mt-1">Looking for a home</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleSelect('landlord')}
                  className={`p-4 rounded-lg border-2 transition-colors ${
                    formData.role === 'landlord'
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                  }`}
                >
                  <Building className={`h-6 w-6 mx-auto mb-2 ${formData.role === 'landlord' ? 'text-primary' : 'text-muted-foreground'}`} />
                  <div className="font-medium text-foreground">{t.common.auth.iAmLandlord}</div>
                  <div className="text-xs text-muted-foreground mt-1">Listing properties</div>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name</Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder="John Doe"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    required
                    aria-invalid={errors.name ? 'true' : 'false'}
                    aria-describedby={errors.name ? 'name-error' : undefined}
                  />
                  {errors.name && (
                    <p id="name-error" className="text-sm text-error" role="alert">{errors.name}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">{t.common.auth.email}</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="john@example.com"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    required
                    aria-invalid={errors.email ? 'true' : 'false'}
                    aria-describedby={errors.email ? 'email-error' : undefined}
                  />
                  {errors.email && (
                    <p id="email-error" className="text-sm text-error" role="alert">{errors.email}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">{t.common.auth.phone} (Optional)</Label>
                  <Input
                    type="tel"
                    placeholder="+880 1XXX-XXXXXX"
                    value={formData.phone}
                    onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                    aria-invalid={errors.phone ? 'true' : 'false'}
                    aria-describedby={errors.phone ? 'phone-error' : undefined}
                  />
                  {errors.phone && (
                    <p id="phone-error" className="text-sm text-error" role="alert">{errors.phone}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">{t.common.auth.password}</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={formData.password}
                    onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                    required
                    minLength={6}
                    aria-invalid={errors.password ? 'true' : 'false'}
                    aria-describedby={errors.password ? 'password-error' : undefined}
                  />
                  {errors.password && (
                    <p id="password-error" className="text-sm text-error" role="alert">{errors.password}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">{t.common.auth.confirmPassword}</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    placeholder="••••••••"
                    value={formData.confirmPassword}
                    onChange={(e) => setFormData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                    required
                    aria-invalid={errors.confirmPassword ? 'true' : 'false'}
                    aria-describedby={errors.confirmPassword ? 'confirmPassword-error' : undefined}
                  />
                  {errors.confirmPassword && (
                    <p id="confirmPassword-error" className="text-sm text-error" role="alert">{errors.confirmPassword}</p>
                  )}
                </div>
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? t.common.auth.registering : t.common.auth.registerTitle}
                </Button>
              </form>

              <div className="mt-6">
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-border" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-card px-2 text-muted-foreground">{t.common.auth.orContinueWith}</span>
                  </div>
                </div>
                {!process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID === 'your-google-client-id.apps.googleusercontent.com' ? (
                  <p className="text-xs text-muted-foreground mt-2 text-center">
                    {t.common.auth.googleNotConfigured}
                  </p>
                ) : (
                  <GoogleSignInButton
                    clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID}
                    text="signup_with"
                    role={formData.role as 'tenant' | 'landlord'}
                    disabled={isLoading}
                    onCredential={handleGoogleCredential}
                    onError={(error) => showToast('error', error.message)}
                  />
                )}
              </div>
            </CardContent>
          </Card>

          <div className="mt-6 text-center text-sm">
            <span className="text-muted-foreground">{t.common.auth.alreadyHaveAccount} </span>
            <Link href="/login" className="text-primary hover:underline font-medium">
              {t.common.auth.signIn}
            </Link>
          </div>

          <div className="mt-4 text-center text-xs text-muted-foreground">
            {t.common.auth.bySigningUp}{' '}
            <Link href="/terms" className="hover:text-primary">{t.common.auth.termsOfService}</Link>
            {' '}{t.common.auth.and}{' '}
            <Link href="/privacy" className="hover:text-primary">{t.common.auth.privacyPolicy}</Link>
          </div>
        </div>
      </div>
    </PageLayout>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <RegisterContent />
    </Suspense>
  );
}
