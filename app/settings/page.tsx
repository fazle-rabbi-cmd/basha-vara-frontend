'use client';

import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { useLocale } from '@/components/shared/language-provider';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Save,
  Settings,
  Bell,
  Shield,
  Globe,
  Trash2,
  Download,
  Camera,
  Lock,
  Eye,
  EyeOff,
  LogOut,
  Moon,
  Sun,
  AlertTriangle,
  Languages,
  FileText,
  DollarSign,
  ShieldCheck,
  ChevronDown,
  TrendingUp,
  CheckCircle2
} from 'lucide-react';
import { useAuth } from '@/features/auth/auth-context';
import { useToast } from '@/components/shared/toast';
import { applyThemePreference, setThemePreference } from '@/components/shared/theme-provider';
import { useState, useEffect, useRef, Suspense } from 'react';
import { apiClient } from '@/lib/api-client';
import React from 'react';
import { UserDocumentUpload, UserDocumentType } from '@/components/shared/user-document-upload';
import { TenantProfileForm } from '@/components/features/profile/tenant-profile-form';
import { useSearchParams, useRouter } from 'next/navigation';
import { useTranslations } from '@/i18n';
import { LocationAutocomplete } from '@/components/shared/location-autocomplete';

type ContactVisibility = 'PLATFORM_ONLY' | 'MASKED' | 'FULL';
type ContactMilestone = 'NEVER' | 'VISIT_SCHEDULED' | 'APPLICATION_SUBMITTED' | 'APPLICATION_SHORTLISTED' | 'APPLICATION_ACCEPTED' | 'PAYMENT_INITIATED';

const contactVisibilityOptions: { value: ContactVisibility; label: string; description: string }[] = [
  { value: 'PLATFORM_ONLY', label: 'Platform only', description: 'Hide your contact details from other users.' },
  { value: 'MASKED', label: 'Masked', description: 'Show partially hidden contact details.' },
  { value: 'FULL', label: 'Fully visible', description: 'Show your full contact details when access is allowed.' },
];

const contactMilestoneOptions: { value: ContactMilestone; label: string }[] = [
  { value: 'NEVER', label: 'Never automatically reveal' },
  { value: 'VISIT_SCHEDULED', label: 'After a visit is scheduled' },
  { value: 'APPLICATION_SUBMITTED', label: 'After an application is submitted' },
  { value: 'APPLICATION_SHORTLISTED', label: 'After an application is shortlisted' },
  { value: 'APPLICATION_ACCEPTED', label: 'After an application is accepted' },
  { value: 'PAYMENT_INITIATED', label: 'After payment is initiated' },
];

function SettingsPageContent() {
  const { user, isAuthenticated, logout, refreshUser, userVersion } = useAuth();
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();
  const t = useTranslations();
  const [activeTab, setActiveTab] = useState('profile');
  const [isSaving, setIsSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [hasPassword, setHasPassword] = useState<boolean | undefined>(user?.hasPassword);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [menuCollapsed, setMenuCollapsed] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [completionPercentage, setCompletionPercentage] = useState(0);
  const [completionDetails, setCompletionDetails] = useState<{
    completed: string[];
    missing: string[];
  }>({ completed: [], missing: [] });
  const [showAllMissing, setShowAllMissing] = useState(false);

  // Profile settings
  const [profileData, setProfileData] = useState({
    fullName: '',
    email: '',
    phone: '',
    homeDistrict: '',
    photoUrl: '',
  });

  // Bio settings (landlord only - tenants have it in tenant profile tab)
  const [bio, setBio] = useState('');

  // Location settings
  const [locationEnabled, setLocationEnabled] = useState(true);
  const [locationData, setLocationData] = useState({
    district: '',
    city: '',
    preferredAreas: '',
  });
  const [locationErrors, setLocationErrors] = useState<Record<string, string>>({});

  // Notification settings
  const [notifications, setNotifications] = useState({
    email: true,
    push: true,
    inApp: true,
    visitRequests: true,
    applicationUpdates: true,
    marketing: false,
  });

  const [emailVisibility, setEmailVisibility] = useState<ContactVisibility>('MASKED');
  const [phoneVisibility, setPhoneVisibility] = useState<ContactVisibility>('MASKED');
  const [revealContactAfterMilestone, setRevealContactAfterMilestone] = useState<ContactMilestone>('APPLICATION_SHORTLISTED');
  const [isContactPrivacyLoading, setIsContactPrivacyLoading] = useState(false);

  // Theme settings
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('light');

  // Language settings
  const { locale, setLocale } = useLocale();

  // Password change
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  // Tabs - computed after user is loaded to avoid hydration mismatch
  const [tabs, setTabs] = useState<Array<{ id: string; label: string; icon: any }>>([]);

  useEffect(() => {
    if (user) {
      setTabs([
        { id: 'profile', label: t.common.settings.profile, icon: User },
        ...(user.roles?.includes('tenant') ? [{ id: 'tenant-profile', label: t.common.settings.tenantDetails, icon: User }] : []),
        ...(user.roles?.includes('tenant') ? [{ id: 'documents', label: t.common.settings.documents, icon: FileText }] : []),
        { id: 'location', label: t.common.settings.location, icon: MapPin },
        { id: 'notifications', label: t.common.settings.notifications, icon: Bell },
        { id: 'contact-privacy', label: t.common.settings.contactPrivacy, icon: Shield },
        { id: 'security', label: t.common.settings.security, icon: Lock },
        { id: 'appearance', label: t.common.settings.appearance, icon: Globe },
        { id: 'account', label: t.common.settings.account, icon: Settings },
      ]);
    }
  }, [user, t]);

  useEffect(() => {
    if (user) {
      setHasPassword(user.hasPassword);
      setProfileData({
        fullName: user.name,
        email: user.email,
        phone: user.phone || '',
        homeDistrict: user.roles?.includes('landlord') ? (user.homeDistrict || '') : '',
        photoUrl: user.avatarUrl || '',
      });

      // Load bio for landlords only (tenants have it in tenant profile tab)
      if (user.roles?.includes('landlord') && user.landlordProfile?.bio) {
        setBio(user.landlordProfile.bio);
      }
    }

    // Load settings from localStorage (client-side only)
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('theme');
      const themePreference = savedTheme === 'dark' || savedTheme === 'system' ? savedTheme : 'light';
      setTheme(themePreference);
      applyThemePreference(themePreference);

      const savedLocation = localStorage.getItem('locationEnabled');
      if (savedLocation !== null) {
        setLocationEnabled(JSON.parse(savedLocation));
      }
    }
  }, [user]);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    setIsContactPrivacyLoading(true);
    apiClient.users.getMyProfile()
      .then((profile) => {
        if (!active) return;
        setEmailVisibility(profile.emailVisibility || 'MASKED');
        setPhoneVisibility(profile.phoneVisibility || 'MASKED');
        setRevealContactAfterMilestone(profile.revealContactAfterMilestone || 'APPLICATION_SHORTLISTED');
      })
      .catch((error) => {
        if (active) console.error('Failed to load contact privacy settings:', error);
      })
      .finally(() => {
        if (active) setIsContactPrivacyLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  // Handle tab from URL query param
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [searchParams, activeTab]);

  // Fetch location preferences
  useEffect(() => {
    if (user) {
      const fetchLocationPreferences = async () => {
        try {
          const prefs = await apiClient.users.getLocationPreference();
          setLocationData({
            district: prefs.district || '',
            city: prefs.city || '',
            preferredAreas: prefs.preferredAreas || '',
          });
          setLocationEnabled(prefs.locationEnabled);
        } catch (error) {
          console.error('Failed to fetch location preferences:', error);
        }
      };
      fetchLocationPreferences();
    }
  }, [user]);

  // Fetch profile completion
  const fetchCompletion = async () => {
    try {
      const response = await apiClient.users.getProfileCompletion();
      setCompletionPercentage(response.percentage);
      setCompletionDetails({
        completed: response.completed,
        missing: response.missing,
      });
    } catch (error) {
      console.error('Failed to fetch completion:', error);
    }
  };

  useEffect(() => {
    if (user) {
      fetchCompletion();
    }
  }, [user, userVersion]);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      // Update basic user info
      await apiClient.users.updateMe({
        fullName: profileData.fullName,
        phone: profileData.phone,
        avatarUrl: profileData.photoUrl,
        homeDistrict: user?.roles?.includes('landlord') ? profileData.homeDistrict : undefined,
      });

      // Update bio for landlords only (tenants have it in tenant profile tab)
      if (user?.roles?.includes('landlord')) {
        await apiClient.users.updateLandlordProfile({ bio });
      }

      await refreshUser();
      await fetchCompletion();
      showToast('success', 'Profile updated successfully');
    } catch (error) {
      showToast('error', 'Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      showToast('error', 'File size must be less than 2MB');
      return;
    }

    if (!file.type.startsWith('image/')) {
      showToast('error', 'Only image files are allowed');
      return;
    }

    setIsUploadingPhoto(true);
    try {
      const intent = await apiClient.uploads.createIntent(
        'profile_photo',
        undefined,
        file.type,
        file.size.toString(),
      );

      const uploadResponse = await fetch(intent.uploadUrl, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': file.type,
        },
      });

      if (!uploadResponse.ok) {
        const errorText = await uploadResponse.text();
        console.error('Upload error:', errorText);
        throw new Error('Failed to upload file to storage');
      }

      const result = await apiClient.uploads.completeProfileUpload(intent.storageKey);
      setProfileData({ ...profileData, photoUrl: result.publicUrl });
      showToast('success', 'Photo uploaded successfully');
    } catch (error: any) {
      console.error('Photo upload error:', error);
      const errorMessage = error?.response?.data?.message || error?.message || 'Failed to upload photo';
      if (errorMessage.includes('Storage service not configured')) {
        showToast('error', 'Photo upload not configured. Please contact support.');
      } else {
        showToast('error', errorMessage);
      }
    } finally {
      setIsUploadingPhoto(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleLocationSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      // Validate inputs with hierarchical logic
      const errors: Record<string, string> = {};

      if (locationData.district && locationData.district.trim().length < 2) {
        errors.district = 'District name must be at least 2 characters';
      }

      if (locationData.city && locationData.city.trim().length < 2) {
        errors.city = 'City name must be at least 2 characters';
      }

      // City requires district to be selected first (for better suggestions)
      if (locationData.city && !locationData.district) {
        errors.city = 'Please select a district first for better city suggestions';
      }

      if (locationData.preferredAreas) {
        const areas = locationData.preferredAreas.split(',').map(a => a.trim()).filter(a => a);
        if (areas.length > 10) {
          errors.preferredAreas = 'Maximum 10 areas allowed';
        }
        for (const area of areas) {
          if (area.length < 2) {
            errors.preferredAreas = 'Each area name must be at least 2 characters';
            break;
          }
        }
      }

      if (Object.keys(errors).length > 0) {
        setLocationErrors(errors);
        showToast('error', 'Please fix the validation errors');
        setIsSaving(false);
        return;
      }

      setLocationErrors({});
      const preferredAreas = [...new Map(
        locationData.preferredAreas
          .split(',')
          .map((area) => area.trim())
          .filter(Boolean)
          .map((area) => [area.toLocaleLowerCase(), area]),
      ).values()].join(', ');

      await apiClient.users.updateLocationPreference({
        district: locationData.district.trim(),
        city: locationData.city.trim(),
        preferredAreas,
        locationEnabled,
      });
      await refreshUser();
      await fetchCompletion();
      showToast('success', 'Location settings updated');
    } catch (error: any) {
      console.error('Failed to update location settings:', error);
      showToast('error', error?.message || 'Failed to update location settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleNotificationSave = async () => {
    setIsSaving(true);
    try {
      localStorage.setItem('notifications', JSON.stringify(notifications));
      await new Promise(resolve => setTimeout(resolve, 500));
      showToast('success', 'Notification preferences updated');
    } catch (error) {
      showToast('error', 'Failed to update notifications');
    } finally {
      setIsSaving(false);
    }
  };

  const handleContactPrivacySave = async () => {
    setIsSaving(true);
    try {
      await apiClient.users.updateContactPrivacy({
        emailVisibility,
        phoneVisibility,
        revealContactAfterMilestone,
      });
      showToast('success', 'Privacy settings updated');
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to update contact privacy settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleThemeChange = (newTheme: 'light' | 'dark' | 'system') => {
    setTheme(newTheme);
    setThemePreference(newTheme);
    showToast('success', `Theme set to ${newTheme}`);
  };

  const handleLocaleChange = (newLocale: 'en' | 'bn') => {
    setLocale(newLocale);
    showToast('success', `Language set to ${newLocale === 'en' ? 'English' : 'Bangla'}`);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      showToast('error', 'Passwords do not match');
      return;
    }
    if (passwordData.newPassword.length < 8) {
      showToast('error', 'Password must be at least 8 characters');
      return;
    }
    setIsSaving(true);
    try {
      const result = await apiClient.auth.changePassword(
        passwordData.currentPassword,
        passwordData.newPassword,
      );
      showToast('success', result.message);
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setHasPassword(true);
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Failed to change password');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteAccount = () => {
    if (confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
      showToast('error', 'Account deletion requires backend API');
    }
  };

  const handleExportData = () => {
    const data = {
      user,
      profile: profileData,
      notifications,
      privacy,
      exportDate: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `basha-vara-data-${user?.id}.json`;
    a.click();
    showToast('success', 'Data exported successfully');
  };

  return (
    <div className="w-full max-w-7xl">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground mb-2">{t.common.settings.title}</h1>
            <p className="text-muted-foreground">
              {t.common.settings.description}
            </p>
          </div>

          {/* Profile Completion Card - Shows overall completion across all sections */}
          <Card className="mb-6 border-primary/20">
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row sm:items-start gap-6">
                <div className="flex-shrink-0 flex flex-col items-center">
                  <div className="relative w-24 h-24">
                    <svg className="w-24 h-24 transform -rotate-90">
                      <circle
                        cx="48"
                        cy="48"
                        r="40"
                        stroke="currentColor"
                        strokeWidth="8"
                        fill="none"
                        className="text-muted"
                      />
                      <circle
                        cx="48"
                        cy="48"
                        r="40"
                        stroke="currentColor"
                        strokeWidth="8"
                        fill="none"
                        strokeDasharray={`${2 * Math.PI * 40}`}
                        strokeDashoffset={`${2 * Math.PI * 40 * (1 - completionPercentage / 100)}`}
                        strokeLinecap="round"
                        className="text-primary transition-all duration-1000 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-2xl font-bold text-foreground">{completionPercentage}%</span>
                    </div>
                  </div>
                  {completionPercentage === 100 && (
                    <div className="flex items-center gap-1 text-emerald-600 mt-2">
                      <CheckCircle2 className="h-4 w-4" />
                      <span className="text-sm font-semibold">{t.common.forms.complete}</span>
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <TrendingUp className="h-5 w-5 text-primary" />
                    <h3 className="text-lg font-semibold text-foreground">{t.common.forms.profileCompletion}</h3>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">
                    {t.common.forms.completeYourProfile}
                  </p>
                  {completionPercentage < 100 && (
                    <div className="text-sm">
                      <div className="text-muted-foreground mb-2">{t.common.forms.stillMissing}</div>
                      <div className="flex flex-wrap gap-1">
                        {completionDetails.missing.slice(0, showAllMissing ? undefined : 3).map((item) => (
                          <Badge key={item} variant="outline" className="text-xs">
                            {item}
                          </Badge>
                        ))}
                        {completionDetails.missing.length > 3 && (
                          <Badge
                            variant="outline"
                            className="text-xs cursor-pointer hover:bg-primary/10"
                            onClick={() => setShowAllMissing(!showAllMissing)}
                          >
                            {showAllMissing ? t.common.forms.showLess : `+${completionDetails.missing.length - 3} ${t.common.forms.showMore}`}
                          </Badge>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Sidebar */}
            <div className="lg:col-span-1">
              <Card>
                <CardContent className="p-4">
                  {/* Mobile collapse toggle - only visible on mobile */}
                  <button
                    onClick={() => setMenuCollapsed(!menuCollapsed)}
                    className="lg:hidden w-full flex items-center justify-between px-4 py-2 mb-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <span>{t.common.forms.menu}</span>
                    {menuCollapsed ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4 rotate-180" />
                    )}
                  </button>
                  <nav className={`space-y-1 max-h-[70vh] overflow-y-auto ${menuCollapsed ? 'hidden lg:block' : ''}`} suppressHydrationWarning>
                    {tabs.map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => {
                          setActiveTab(tab.id);
                          router.push(`/settings?tab=${tab.id}`);
                        }}
                        className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                          activeTab === tab.id
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:bg-muted'
                        }`}
                        suppressHydrationWarning
                      >
                        <tab.icon className="h-4 w-4" />
                        <span>{tab.label}</span>
                      </button>
                    ))}
                  </nav>
                </CardContent>
              </Card>
            </div>

            {/* Main Content */}
            <div className="lg:col-span-3" suppressHydrationWarning>
              {activeTab === 'profile' && (
                <Card>
                  <CardHeader>
                    <CardTitle>{t.common.settings.profileSettings}</CardTitle>
                    <CardDescription>{t.common.settings.profileSettingsDesc}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleProfileSave} className="space-y-6">
                      {/* Photo Upload */}
                      <div className="flex items-center space-x-4">
                        <div className="h-20 w-20 rounded-full bg-muted flex items-center justify-center overflow-hidden">
                          {profileData.photoUrl ? (
                            <img src={profileData.photoUrl} alt="Profile" className="h-full w-full object-cover" />
                          ) : (
                            <User className="h-10 w-10 text-muted-foreground" />
                          )}
                        </div>
                        <div>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handlePhotoUpload}
                            className="hidden"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isUploadingPhoto}
                          >
                            <Camera className="h-4 w-4 mr-2" />
                            {isUploadingPhoto ? t.common.forms.uploading : t.common.forms.changePhoto}
                          </Button>
                          <p className="text-xs text-muted-foreground mt-1">
                            {t.common.forms.uploadPhotoHint}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="fullName">{t.common.forms.fullName}</Label>
                        <div className="relative">
                          <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                          <Input
                            id="fullName"
                            value={profileData.fullName}
                            onChange={(e) => setProfileData({ ...profileData, fullName: e.target.value })}
                            className="pl-10"
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="email">{t.common.forms.email}</Label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                          <Input
                            id="email"
                            type="email"
                            value={profileData.email}
                            className="pl-10 bg-muted"
                            disabled
                          />
                        </div>
                        <p className="text-xs text-muted-foreground">{t.common.forms.emailCannotBeChanged}</p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="phone">{t.common.forms.phoneNumber}</Label>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                          <Input
                            id="phone"
                            type="tel"
                            value={profileData.phone}
                            onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                            className="pl-10"
                            placeholder={t.common.forms.phonePlaceholder}
                          />
                        </div>
                      </div>

                      {user?.roles?.includes('landlord') && (
                        <div className="space-y-2">
                          <Label htmlFor="homeDistrict">{t.common.forms.homeDistrict}</Label>
                          <Input
                            id="homeDistrict"
                            value={profileData.homeDistrict}
                            onChange={(e) => setProfileData({ ...profileData, homeDistrict: e.target.value })}
                            placeholder={t.common.forms.homeDistrictPlaceholder}
                          />
                        </div>
                      )}

                      {user?.roles?.includes('landlord') && (
                        <div className="space-y-2">
                          <Label htmlFor="bio">{t.common.forms.bio}</Label>
                          <Input
                            id="bio"
                            value={bio}
                            onChange={(e) => setBio(e.target.value)}
                            placeholder={t.common.forms.bioPlaceholder}
                          />
                        </div>
                      )}

                      <Button type="submit" className="w-full" disabled={isSaving}>
                        <Save className="h-4 w-4 mr-2" />
                        {isSaving ? t.common.forms.saving : t.common.forms.saveChanges}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              )}

              {activeTab === 'tenant-profile' && user?.roles?.includes('tenant') && (
                <TenantProfileForm onSave={async () => {
                  await refreshUser();
                  showToast('success', 'Tenant profile updated!');
                }} />
              )}

              {activeTab === 'documents' && user?.roles?.includes('tenant') && (
                <>
                  <div className="bg-muted p-4 rounded-lg mb-6">
                    <p className="text-sm text-muted-foreground mb-2">
                      <strong>{t.common.forms.whyUploadDocuments}</strong>
                    </p>
                    <ul className="text-xs text-muted-foreground list-disc list-inside space-y-1">
                      <li>{t.common.forms.uploadOnce}</li>
                      <li>{t.common.forms.landlordsCanReview}</li>
                      <li>{t.common.forms.increasesChances}</li>
                      <li>{t.common.forms.industryStandard}</li>
                    </ul>
                    <div className="mt-3 pt-3 border-t border-border">
                      <p className="text-xs text-muted-foreground">
                        <strong>{t.common.forms.requiredForCompletion}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <ShieldCheck className="h-5 w-5 text-primary" />
                          {t.common.forms.governmentId}
                          <Badge variant="secondary" className="ml-auto text-xs">{t.common.forms.required}</Badge>
                        </CardTitle>
                        <CardDescription>
                          {t.common.forms.governmentIdDesc}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <UserDocumentUpload documentType={UserDocumentType.ID} autoSave={false} />
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <DollarSign className="h-5 w-5 text-primary" />
                          {t.common.forms.proofOfIncome}
                          <Badge variant="secondary" className="ml-auto text-xs">{t.common.forms.required}</Badge>
                        </CardTitle>
                        <CardDescription>
                          {t.common.forms.proofOfIncomeDesc}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <UserDocumentUpload documentType={UserDocumentType.INCOME} autoSave={false} />
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <User className="h-5 w-5 text-primary" />
                          Employment Letter
                          <Badge variant="outline" className="ml-auto text-xs">Optional</Badge>
                        </CardTitle>
                        <CardDescription>
                          Employment verification letter from your employer
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <UserDocumentUpload documentType={UserDocumentType.EMPLOYMENT} autoSave={false} />
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <FileText className="h-5 w-5 text-primary" />
                          References
                          <Badge variant="outline" className="ml-auto text-xs">Optional</Badge>
                        </CardTitle>
                        <CardDescription>
                          Previous landlord references or character references
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <UserDocumentUpload documentType={UserDocumentType.REFERENCE} autoSave={false} />
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <FileText className="h-5 w-5 text-primary" />
                          Rental History
                          <Badge variant="outline" className="ml-auto text-xs">Optional</Badge>
                        </CardTitle>
                        <CardDescription>
                          Previous rental agreements or history
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <UserDocumentUpload documentType={UserDocumentType.RENTAL_HISTORY} autoSave={false} />
                      </CardContent>
                    </Card>
                  </div>
                </>
              )}

              {activeTab === 'location' && (
                <Card>
                  <CardHeader>
                    <CardTitle>{t.common.settings.locationSettings}</CardTitle>
                    <CardDescription>{t.common.settings.locationSettingsDesc}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleLocationSave} className="space-y-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-medium">Use saved locations in property search</h3>
                          <p className="text-sm text-muted-foreground">
                            Lets you apply these locations while browsing. This does not access your device location.
                          </p>
                        </div>
                        <Switch
                          checked={locationEnabled}
                          onCheckedChange={setLocationEnabled}
                        />
                      </div>

                      <Separator />

                      <div className="space-y-4">
                        <LocationAutocomplete
                          label="District"
                          value={locationData.district}
                          onChange={(value) => {
                            setLocationData({ ...locationData, district: value, city: '', preferredAreas: '' });
                            if (locationErrors.district) {
                              setLocationErrors({ ...locationErrors, district: '' });
                            }
                          }}
                          placeholder="e.g., Dhaka, Chattogram, Sylhet"
                          level="district"
                          error={locationErrors.district}
                        />

                        <LocationAutocomplete
                          label="City"
                          value={locationData.city}
                          onChange={(value) => {
                            setLocationData({ ...locationData, city: value, preferredAreas: '' });
                            if (locationErrors.city) {
                              setLocationErrors({ ...locationErrors, city: '' });
                            }
                          }}
                          placeholder="e.g., Dhaka, Chattogram"
                          parentValue={locationData.district}
                          level="city"
                          error={locationErrors.city}
                        />

                        <LocationAutocomplete
                          label="Preferred Areas"
                          value={locationData.preferredAreas}
                          onChange={(value) => {
                            setLocationData({ ...locationData, preferredAreas: value });
                            if (locationErrors.preferredAreas) {
                              setLocationErrors({ ...locationErrors, preferredAreas: '' });
                            }
                          }}
                          placeholder="e.g., Dhanmondi, Gulshan, Banani"
                          parentValue={locationData.city}
                          districtValue={locationData.district}
                          level="area"
                          error={locationErrors.preferredAreas}
                        />
                        <p className="text-xs text-muted-foreground">
                          Suggestions combine OpenStreetMap data with published listings. Each selection narrows the next level; you can also enter locations manually and add up to 10 preferred areas.
                        </p>
                        <a
                          href="https://www.openstreetmap.org/copyright"
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
                        >
                          Map data © OpenStreetMap contributors
                        </a>
                      </div>

                      <Button type="submit" className="w-full" disabled={isSaving}>
                        <Save className="h-4 w-4 mr-2" />
                        {isSaving ? 'Saving...' : 'Save Location Settings'}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              )}

              {activeTab === 'notifications' && (
                <Card>
                  <CardHeader>
                    <CardTitle>Notification Preferences</CardTitle>
                    <CardDescription>Choose how you want to be notified</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium">Email Notifications</h3>
                        <p className="text-sm text-muted-foreground">Receive updates via email</p>
                      </div>
                      <Switch
                        checked={notifications.email}
                        onCheckedChange={(checked) => setNotifications({ ...notifications, email: checked })}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium">Push Notifications</h3>
                        <p className="text-sm text-muted-foreground">Receive push notifications on your device</p>
                      </div>
                      <Switch
                        checked={notifications.push}
                        onCheckedChange={(checked) => setNotifications({ ...notifications, push: checked })}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium">In-App Notifications</h3>
                        <p className="text-sm text-muted-foreground">Show notifications within the app</p>
                      </div>
                      <Switch
                        checked={notifications.inApp}
                        onCheckedChange={(checked) => setNotifications({ ...notifications, inApp: checked })}
                      />
                    </div>

                    <Separator />

                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium">Visit Request Alerts</h3>
                        <p className="text-sm text-muted-foreground">Get notified about visit requests</p>
                      </div>
                      <Switch
                        checked={notifications.visitRequests}
                        onCheckedChange={(checked) => setNotifications({ ...notifications, visitRequests: checked })}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium">Application Updates</h3>
                        <p className="text-sm text-muted-foreground">Get notified about application status</p>
                      </div>
                      <Switch
                        checked={notifications.applicationUpdates}
                        onCheckedChange={(checked) => setNotifications({ ...notifications, applicationUpdates: checked })}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium">Marketing Emails</h3>
                        <p className="text-sm text-muted-foreground">Receive promotional content</p>
                      </div>
                      <Switch
                        checked={notifications.marketing}
                        onCheckedChange={(checked) => setNotifications({ ...notifications, marketing: checked })}
                      />
                    </div>

                    <Button onClick={handleNotificationSave} className="w-full" disabled={isSaving}>
                      <Save className="h-4 w-4 mr-2" />
                      {isSaving ? 'Saving...' : 'Save Preferences'}
                    </Button>
                  </CardContent>
                </Card>
              )}

              {activeTab === 'contact-privacy' && (
                <div className="space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle>Contact Information Visibility</CardTitle>
                      <CardDescription>Choose how your email and phone are displayed to other users.</CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-6 md:grid-cols-2">
                      {([
                        ['Email', emailVisibility, setEmailVisibility],
                        ['Phone', phoneVisibility, setPhoneVisibility],
                      ] as const).map(([field, value, setValue]) => (
                        <fieldset key={field} className="space-y-3" disabled={isContactPrivacyLoading || isSaving}>
                          <legend className="text-sm font-medium">{field} visibility</legend>
                          {contactVisibilityOptions.map((option) => (
                            <label key={option.value} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 hover:bg-muted/50">
                              <input
                                type="radio"
                                name={`${field.toLowerCase()}Visibility`}
                                value={option.value}
                                checked={value === option.value}
                                onChange={() => setValue(option.value)}
                                className="mt-1 accent-primary"
                              />
                              <span>
                                <span className="block text-sm font-medium">{option.label}</span>
                                <span className="block text-xs text-muted-foreground">{option.description}</span>
                              </span>
                            </label>
                          ))}
                        </fieldset>
                      ))}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Automatic Contact Reveal</CardTitle>
                      <CardDescription>Choose when your contact information can be automatically revealed.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {contactMilestoneOptions.map((option) => (
                        <label key={option.value} className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-3 hover:bg-muted/50">
                          <input
                            type="radio"
                            name="revealContactAfterMilestone"
                            value={option.value}
                            checked={revealContactAfterMilestone === option.value}
                            onChange={() => setRevealContactAfterMilestone(option.value)}
                            disabled={isContactPrivacyLoading || isSaving}
                            className="accent-primary"
                          />
                          <span className="text-sm">{option.label}</span>
                        </label>
                      ))}
                      <p className="pt-2 text-sm text-muted-foreground">Automatic reveal applies when visibility is set to Masked.</p>
                      <Button onClick={handleContactPrivacySave} disabled={isSaving || isContactPrivacyLoading} className="mt-4 w-full">
                        <Save className="mr-2 h-4 w-4" />
                        {isSaving ? 'Saving...' : 'Save Contact Privacy'}
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeTab === 'security' && (
                <Card>
                  <CardHeader>
                    <CardTitle>{t.common.settings.securitySettings}</CardTitle>
                    <CardDescription>{t.common.settings.securitySettingsDesc}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <form onSubmit={handlePasswordChange} className="space-y-4">
                      {hasPassword !== false && (
                        <div className="space-y-2">
                          <Label htmlFor="currentPassword">Current Password</Label>
                          <div className="relative">
                            <Input
                              id="currentPassword"
                              type={showPassword ? 'text' : 'password'}
                              value={passwordData.currentPassword}
                              onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                              className="pr-10"
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground"
                            >
                              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>
                      )}
                      {hasPassword === false && (
                        <p className="text-sm text-muted-foreground">
                          You signed in with Google. Create a password now for email sign-in.
                        </p>
                      )}

                      <div className="space-y-2">
                        <Label htmlFor="newPassword">New Password</Label>
                        <div className="relative">
                          <Input
                            id="newPassword"
                            type={showNewPassword ? 'text' : 'password'}
                            value={passwordData.newPassword}
                            onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                            className="pr-10"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          >
                            {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        <p className="text-xs text-muted-foreground">Minimum 8 characters</p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="confirmPassword">Confirm New Password</Label>
                        <Input
                          id="confirmPassword"
                          type="password"
                          value={passwordData.confirmPassword}
                          onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                          required
                        />
                      </div>

                      <Button type="submit" className="w-full" disabled={isSaving}>
                        <Lock className="h-4 w-4 mr-2" />
                        {isSaving ? 'Changing...' : 'Change Password'}
                      </Button>
                    </form>

                    <Separator />

                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium">Two-Factor Authentication</h3>
                        <p className="text-sm text-muted-foreground">Add an extra layer of security</p>
                      </div>
                      <Badge variant="outline">Coming Soon</Badge>
                    </div>
                  </CardContent>
                </Card>
              )}

              {activeTab === 'appearance' && (
                <Card>
                  <CardHeader>
                    <CardTitle>Appearance</CardTitle>
                    <CardDescription>Customize your app experience</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="space-y-2">
                      <Label>Theme</Label>
                      <div className="grid grid-cols-3 gap-2">
                        <Button
                          type="button"
                          variant={theme === 'light' ? 'default' : 'outline'}
                          onClick={() => handleThemeChange('light')}
                        >
                          <Sun className="h-4 w-4 mr-2" />
                          Light
                        </Button>
                        <Button
                          type="button"
                          variant={theme === 'dark' ? 'default' : 'outline'}
                          onClick={() => handleThemeChange('dark')}
                        >
                          <Moon className="h-4 w-4 mr-2" />
                          Dark
                        </Button>
                        <Button
                          type="button"
                          variant={theme === 'system' ? 'default' : 'outline'}
                          onClick={() => handleThemeChange('system')}
                        >
                          <Globe className="h-4 w-4 mr-2" />
                          System
                        </Button>
                      </div>
                    </div>

                    <Separator />

                    <div className="space-y-2">
                      <Label>Language</Label>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant={locale === 'en' ? 'default' : 'outline'}
                          onClick={() => handleLocaleChange('en')}
                        >
                          <Globe className="h-4 w-4 mr-2" />
                          English
                        </Button>
                        <Button
                          type="button"
                          variant={locale === 'bn' ? 'default' : 'outline'}
                          onClick={() => handleLocaleChange('bn')}
                        >
                          <Languages className="h-4 w-4 mr-2" />
                          বাংলা
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {activeTab === 'account' && (
                <Card>
                  <CardHeader>
                    <CardTitle>Account Management</CardTitle>
                    <CardDescription>Manage your account data</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between p-4 border rounded-lg">
                        <div>
                          <h3 className="font-medium">Export Your Data</h3>
                          <p className="text-sm text-muted-foreground">Download all your data in JSON format</p>
                        </div>
                        <Button variant="outline" onClick={handleExportData}>
                          <Download className="h-4 w-4 mr-2" />
                          Export
                        </Button>
                      </div>

                      <Separator />

                      <div className="flex items-center justify-between p-4 border border-destructive/20 rounded-lg">
                        <div>
                          <h3 className="font-medium text-destructive">Delete Account</h3>
                          <p className="text-sm text-muted-foreground">Permanently delete your account and all data</p>
                        </div>
                        <Button variant="destructive" onClick={handleDeleteAccount}>
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </Button>
                      </div>
                    </div>

                    <Separator />

                    <div className="space-y-2">
                      <h3 className="font-medium">Account Information</h3>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Account Type:</span>
                          <Badge>{user?.role}</Badge>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Status:</span>
                          <Badge variant="outline">{user?.status || 'ACTIVE'}</Badge>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Member Since:</span>
                          <span>{user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}</span>
                        </div>
                      </div>
                    </div>

                    <Separator />

                    <Button variant="outline" onClick={logout} className="w-full">
                      <LogOut className="h-4 w-4 mr-2" />
                      Sign Out
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <DashboardLayout pageTitle="Settings">
      <Suspense fallback={<div className="flex items-center justify-center min-h-64">Loading...</div>}>
        <SettingsPageContent />
      </Suspense>
    </DashboardLayout>
  );
}
