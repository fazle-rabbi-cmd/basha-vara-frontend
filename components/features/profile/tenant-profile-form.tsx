'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/features/auth/auth-context';
import { useToast } from '@/components/shared/toast';
import { apiClient } from '@/lib/api-client';
import { User, Save, CheckCircle } from 'lucide-react';
import { TenantProfile } from '@/types';

interface TenantProfileFormProps {
  onSave?: () => Promise<void>;
}

type TenantProfileFormState = {
  occupation: string;
  maritalStatus: string;
  householdSize: string;
  hasChildren: boolean;
  childrenCount: string;
  youngestChildAge: string;
  oldestChildAge: string;
  hasPets: boolean;
  petType: string;
  smokingStatus: string;
  returnTimePreference: string;
  gender: string;
  religion: string;
  nationality: string;
  homeDistrict: string;
  bio: string;
  shareProfileWithVisitLandlords: boolean;
};

const mapTenantProfile = (profile?: Partial<TenantProfile> | null, user?: any): TenantProfileFormState => ({
  occupation: profile?.occupation || '',
  maritalStatus: profile?.maritalStatus || '',
  householdSize: profile?.householdSize?.toString() || '',
  hasChildren: profile?.hasChildren || false,
  childrenCount: profile?.childrenCount?.toString() || '',
  youngestChildAge: profile?.youngestChildAge?.toString() || '',
  oldestChildAge: profile?.oldestChildAge?.toString() || '',
  hasPets: profile?.hasPets || false,
  petType: profile?.petType || '',
  smokingStatus: profile?.smokingStatus || '',
  returnTimePreference: profile?.returnTimePreference || '',
  gender: profile?.gender || '',
  religion: profile?.religion || '',
  nationality: profile?.nationality || '',
  homeDistrict: user?.homeDistrict || '',
  bio: profile?.bio || '',
  shareProfileWithVisitLandlords: profile?.shareProfileWithVisitLandlords || false,
});

export function TenantProfileForm({ onSave }: TenantProfileFormProps) {
  const { user, userVersion } = useAuth();
  const { showToast } = useToast();
  const [isSaving, setIsSaving] = useState(false);

  const [tenantProfile, setTenantProfile] = useState<TenantProfileFormState>(() => mapTenantProfile());

  useEffect(() => {
    setTenantProfile(mapTenantProfile(user?.tenantProfile, user));
  }, [user?.tenantProfile, user, userVersion]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    try {
      const savedProfile = await apiClient.users.updateTenantProfile({
        occupation: tenantProfile.occupation || undefined,
        maritalStatus: tenantProfile.maritalStatus || undefined,
        householdSize: tenantProfile.householdSize ? parseInt(tenantProfile.householdSize) : undefined,
        hasChildren: tenantProfile.hasChildren,
        childrenCount: tenantProfile.childrenCount ? parseInt(tenantProfile.childrenCount) : undefined,
        youngestChildAge: tenantProfile.youngestChildAge ? parseInt(tenantProfile.youngestChildAge) : undefined,
        oldestChildAge: tenantProfile.oldestChildAge ? parseInt(tenantProfile.oldestChildAge) : undefined,
        hasPets: tenantProfile.hasPets,
        petType: tenantProfile.petType || undefined,
        smokingStatus: tenantProfile.smokingStatus || undefined,
        returnTimePreference: tenantProfile.returnTimePreference || undefined,
        gender: tenantProfile.gender || undefined,
        religion: tenantProfile.religion || undefined,
        nationality: tenantProfile.nationality || undefined,
        homeDistrict: tenantProfile.homeDistrict || undefined,
        bio: tenantProfile.bio || undefined,
        shareProfileWithVisitLandlords: tenantProfile.shareProfileWithVisitLandlords,
      });

      setTenantProfile(mapTenantProfile(savedProfile));
      await onSave?.();
    } catch (error: any) {
      showToast('error', error.message || 'Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <User className="h-5 w-5" />
          <span>Tenant Profile</span>
        </CardTitle>
        <CardDescription>
          Your basic rental summary is shared with landlords handling your visit requests. You can separately opt in to sharing your full profile.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="occupation">Occupation</Label>
              <Input
                id="occupation"
                placeholder="e.g., Software Engineer, Teacher"
                value={tenantProfile.occupation}
                onChange={(e) => setTenantProfile(prev => ({ ...prev, occupation: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="gender">Gender</Label>
              <Select
                id="gender"
                value={tenantProfile.gender}
                onChange={(e) => setTenantProfile(prev => ({ ...prev, gender: e.target.value }))}
              >
                <option value="">Select gender</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="religion">Religion (Optional)</Label>
              <Input
                id="religion"
                placeholder="e.g., Islam, Hinduism, Christianity"
                value={tenantProfile.religion}
                onChange={(e) => setTenantProfile(prev => ({ ...prev, religion: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="nationality">Nationality (Optional)</Label>
              <Input
                id="nationality"
                placeholder="e.g., Bangladeshi"
                value={tenantProfile.nationality}
                onChange={(e) => setTenantProfile(prev => ({ ...prev, nationality: e.target.value }))}
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="homeDistrict">Home District</Label>
              <Input
                id="homeDistrict"
                placeholder="e.g., Dhaka, Chattogram, Sylhet"
                value={tenantProfile.homeDistrict}
                onChange={(e) => setTenantProfile(prev => ({ ...prev, homeDistrict: e.target.value }))}
              />
            </div>
          </div>

          {/* Personal Details */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="maritalStatus">Marital Status</Label>
              <Select
                id="maritalStatus"
                value={tenantProfile.maritalStatus}
                onChange={(e) => setTenantProfile(prev => ({ ...prev, maritalStatus: e.target.value }))}
              >
                <option value="">Select status</option>
                <option value="SINGLE">Single</option>
                <option value="MARRIED">Married</option>
                <option value="DIVORCED">Divorced</option>
                <option value="WIDOWED">Widowed</option>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="householdSize">Family Size</Label>
              <Input
                id="householdSize"
                type="number"
                min="1"
                placeholder="Number of family members"
                value={tenantProfile.householdSize}
                onChange={(e) => setTenantProfile(prev => ({ ...prev, householdSize: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="smokingStatus">Smoking Status</Label>
              <Select
                id="smokingStatus"
                value={tenantProfile.smokingStatus}
                onChange={(e) => setTenantProfile(prev => ({ ...prev, smokingStatus: e.target.value }))}
              >
                <option value="">Select status</option>
                <option value="NON_SMOKER">Non-smoker</option>
                <option value="SMOKER">Smoker</option>
                <option value="OCCASIONAL">Occasional</option>
              </Select>
            </div>
          </div>

          {/* Family Details */}
          <div className="space-y-4">
            <div className="flex items-center justify-between space-x-2">
              <Label htmlFor="hasChildren" className="flex flex-col space-y-1">
                <span>I have children</span>
                <span className="font-normal text-xs text-muted-foreground">
                  {tenantProfile.hasChildren ? 'Yes, I have children' : 'No, I don\'t have children'}
                </span>
              </Label>
              <Switch
                id="hasChildren"
                checked={tenantProfile.hasChildren}
                onCheckedChange={(checked) => setTenantProfile(prev => ({ ...prev, hasChildren: checked }))}
              />
            </div>

            {tenantProfile.hasChildren && (
              <div className="space-y-4 ml-8">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="childrenCount">Number of Children</Label>
                    <Input
                      id="childrenCount"
                      type="number"
                      min="0"
                      placeholder="How many children?"
                      value={tenantProfile.childrenCount}
                      onChange={(e) => setTenantProfile(prev => ({ ...prev, childrenCount: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="youngestChildAge">Youngest Child Age</Label>
                    <Input
                      id="youngestChildAge"
                      type="number"
                      min="0"
                      placeholder="e.g., 2"
                      value={tenantProfile.youngestChildAge}
                      onChange={(e) => setTenantProfile(prev => ({ ...prev, youngestChildAge: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="oldestChildAge">Oldest Child Age</Label>
                    <Input
                      id="oldestChildAge"
                      type="number"
                      min="0"
                      placeholder="e.g., 10"
                      value={tenantProfile.oldestChildAge}
                      onChange={(e) => setTenantProfile(prev => ({ ...prev, oldestChildAge: e.target.value }))}
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Helps landlords match properties with appropriate child age restrictions
                </p>
              </div>
            )}

            <div className="flex items-center justify-between space-x-2">
              <Label htmlFor="hasPets" className="flex flex-col space-y-1">
                <span>I have pets</span>
                <span className="font-normal text-xs text-muted-foreground">
                  {tenantProfile.hasPets ? 'Yes, I have pets' : 'No, I don\'t have pets'}
                </span>
              </Label>
              <Switch
                id="hasPets"
                checked={tenantProfile.hasPets}
                onCheckedChange={(checked) => setTenantProfile(prev => ({ ...prev, hasPets: checked }))}
              />
            </div>

            {tenantProfile.hasPets && (
              <div className="space-y-2 ml-8">
                <Label htmlFor="petType">Pet Type</Label>
                <Select
                  id="petType"
                  value={tenantProfile.petType}
                  onChange={(e) => setTenantProfile(prev => ({ ...prev, petType: e.target.value }))}
                >
                  <option value="">Select pet type</option>
                  <option value="DOG">Dog</option>
                  <option value="CAT">Cat</option>
                  <option value="BIRD">Bird</option>
                  <option value="OTHER">Other</option>
                </Select>
              </div>
            )}
          </div>

          {/* Return Time Preference */}
          <div className="space-y-2">
            <Label htmlFor="returnTimePreference">Preferred Return Time</Label>
            <Input
              id="returnTimePreference"
              type="time"
              value={tenantProfile.returnTimePreference}
              onChange={(e) => setTenantProfile(prev => ({ ...prev, returnTimePreference: e.target.value }))}
            />
            <p className="text-xs text-muted-foreground">
              The latest time you typically return home. This helps landlords match properties with suitable security arrangements, noise policies, and neighborhood characteristics.
            </p>
          </div>

          {/* Bio */}
          <div className="space-y-2">
            <Label htmlFor="bio">Bio</Label>
            <textarea
              id="bio"
              className="w-full min-h-[100px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              placeholder="Tell landlords about yourself..."
              value={tenantProfile.bio}
              onChange={(e) => setTenantProfile(prev => ({ ...prev, bio: e.target.value }))}
            />
          </div>

          <div className="flex items-start justify-between gap-4 border-t border-border pt-4">
            <Label htmlFor="shareProfileWithVisitLandlords" className="space-y-1">
              <span className="block font-medium">Share full profile with visit landlords</span>
              <span className="block max-w-2xl text-xs font-normal text-muted-foreground">
                When enabled, landlords for your active visit requests can also see marital status, child details, gender, religion, nationality, home district, and return-time preference. This is optional and can be changed at any time.
              </span>
            </Label>
            <Switch
              id="shareProfileWithVisitLandlords"
              checked={tenantProfile.shareProfileWithVisitLandlords}
              onCheckedChange={(checked) => setTenantProfile((prev) => ({
                ...prev,
                shareProfileWithVisitLandlords: checked,
              }))}
            />
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={isSaving} className="w-full md:w-auto">
              {isSaving ? 'Saving...' : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  Save Tenant Profile
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
