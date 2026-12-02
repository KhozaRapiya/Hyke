/**
 * Driver Verification Screen
 *
 * Shows the driver's current verification status and, if unverified/rejected,
 * lets them submit their documents (ID, licence, vehicle photo, selfie).
 *
 * Note: In a real app the user would pick files from their camera/gallery and
 * upload them to storage (S3 / Cloudinary). For MVP we accept text URLs so
 * the flow can be tested without a file storage integration.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useDriverVerification } from '@/hooks/useDriverVerification';
import { HykeInput } from '@/components/HykeInput';
import { HykeButton } from '@/components/HykeButton';
import { colors, spacing, font, radius } from '@/theme';
import type { DriverVerificationStatus } from '@/api/client';

// ── Status display helpers ────────────────────────────────────────────────────

interface StatusConfig {
  icon:    React.ComponentProps<typeof Ionicons>['name'];
  color:   string;
  label:   string;
  message: string;
}

function getStatusConfig(status: DriverVerificationStatus): StatusConfig {
  switch (status) {
    case 'pending':
      return {
        icon:    'time-outline',
        color:   colors.warning,
        label:   'Submission Received',
        message: 'Your documents have been received and are being processed.',
      };
    case 'under_review':
      return {
        icon:    'search-outline',
        color:   colors.primary,
        label:   'Under Review',
        message: 'Our team is reviewing your documents. This usually takes 1–2 business days.',
      };
    case 'approved':
      return {
        icon:    'checkmark-circle',
        color:   colors.success,
        label:   'Verified ✓',
        message: 'Your driver profile is verified. You can go online and accept trips.',
      };
    case 'rejected':
      return {
        icon:    'close-circle',
        color:   colors.error,
        label:   'Not Approved',
        message: 'Your verification was not approved. Please re-submit with correct documents.',
      };
    default:
      return {
        icon:    'document-text-outline',
        color:   colors.textSub,
        label:   'Not Submitted',
        message: 'Submit your documents to become a verified Hyke driver.',
      };
  }
}

// ── Screen ────────────────────────────────────────────────────────────────────

export default function VerifyScreen() {
  const router = useRouter();
  const { driverStatus, verification, isLoading, submitDocuments, isSubmitting, submitError } =
    useDriverVerification();

  const [idDocumentUrl,   setIdDocumentUrl]   = useState('');
  const [licenceUrl,      setLicenceUrl]      = useState('');
  const [vehiclePhotoUrl, setVehiclePhotoUrl] = useState('');
  const [selfieUrl,       setSelfieUrl]       = useState('');
  const [idNumber,        setIdNumber]        = useState('');

  const statusConfig = getStatusConfig(driverStatus);

  const canSubmit =
    driverStatus === 'unverified' || driverStatus === 'rejected';

  async function handleSubmit() {
    if (!idDocumentUrl || !licenceUrl || !vehiclePhotoUrl || !selfieUrl || !idNumber) {
      Alert.alert('Missing fields', 'Please fill in all document URLs and your ID number.');
      return;
    }
    try {
      await submitDocuments({ idDocumentUrl, licenceUrl, vehiclePhotoUrl, selfieUrl, idNumber });
      Alert.alert('Submitted!', 'Your documents have been received. We\'ll notify you once reviewed.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Submission failed. Please try again.';
      Alert.alert('Error', msg);
    }
  }

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xxl }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Driver Verification</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Status badge */}
        <View style={[styles.statusCard, { borderColor: statusConfig.color + '44' }]}>
          <Ionicons name={statusConfig.icon} size={36} color={statusConfig.color} />
          <View style={styles.statusText}>
            <Text style={[styles.statusLabel, { color: statusConfig.color }]}>
              {statusConfig.label}
            </Text>
            <Text style={styles.statusMessage}>{statusConfig.message}</Text>
          </View>
        </View>

        {/* Show admin notes if rejected */}
        {driverStatus === 'rejected' && verification?.notes && (
          <View style={styles.notesCard}>
            <Text style={styles.notesHeading}>Review Notes</Text>
            <Text style={styles.notesText}>{verification.notes}</Text>
          </View>
        )}

        {/* Submission form */}
        {canSubmit && (
          <>
            <Text style={styles.sectionHeading}>Submit Your Documents</Text>
            <Text style={styles.sectionSub}>
              Provide URLs for each document. In the full app you'll be able to
              take photos directly from your camera.
            </Text>

            <HykeInput
              label="SA ID Document URL"
              placeholder="https://…"
              value={idDocumentUrl}
              onChangeText={setIdDocumentUrl}
              autoCapitalize="none"
              keyboardType="url"
            />
            <HykeInput
              label="Driver's Licence URL"
              placeholder="https://…"
              value={licenceUrl}
              onChangeText={setLicenceUrl}
              autoCapitalize="none"
              keyboardType="url"
            />
            <HykeInput
              label="Vehicle Photo URL"
              placeholder="https://…"
              value={vehiclePhotoUrl}
              onChangeText={setVehiclePhotoUrl}
              autoCapitalize="none"
              keyboardType="url"
            />
            <HykeInput
              label="Selfie URL"
              placeholder="https://…"
              value={selfieUrl}
              onChangeText={setSelfieUrl}
              autoCapitalize="none"
              keyboardType="url"
            />
            <HykeInput
              label="SA ID Number"
              placeholder="e.g. 9001015009087"
              value={idNumber}
              onChangeText={setIdNumber}
              keyboardType="numeric"
              maxLength={13}
            />

            {submitError && (
              <Text style={styles.errorText}>
                {submitError instanceof Error ? submitError.message : 'Submission failed'}
              </Text>
            )}

            <HykeButton
              label={isSubmitting ? 'Submitting…' : 'Submit Documents'}
              onPress={() => void handleSubmit()}
              disabled={isSubmitting}
              style={{ marginTop: spacing.md }}
            />
          </>
        )}

        {/* Info when already submitted */}
        {!canSubmit && driverStatus !== 'unverified' && (
          <View style={styles.infoCard}>
            <Ionicons name="information-circle-outline" size={18} color={colors.textSub} />
            <Text style={styles.infoText}>
              {driverStatus === 'approved'
                ? 'Head back to the home screen and go online to start accepting trips.'
                : 'You\'ll receive a push notification when your review is complete.'}
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex:            1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    padding:        spacing.lg,
    paddingBottom:  spacing.md,
  },
  title: {
    color:      colors.text,
    fontSize:   font.size.md,
    fontWeight: font.weight.bold,
  },
  content: {
    padding:       spacing.lg,
    paddingBottom: spacing.xxl,
    gap:           spacing.md,
  },
  statusCard: {
    flexDirection:  'row',
    alignItems:     'flex-start',
    gap:            spacing.md,
    backgroundColor: colors.surface,
    borderRadius:   radius.lg,
    borderWidth:    1,
    padding:        spacing.lg,
  },
  statusText: {
    flex: 1,
    gap:  spacing.xs,
  },
  statusLabel: {
    fontSize:   font.size.base,
    fontWeight: font.weight.semibold,
  },
  statusMessage: {
    color:      colors.textSub,
    fontSize:   font.size.sm,
    lineHeight: 20,
  },
  notesCard: {
    backgroundColor: colors.error + '1A',
    borderColor:     colors.error + '44',
    borderWidth:     1,
    borderRadius:    radius.md,
    padding:         spacing.md,
    gap:             spacing.xs,
  },
  notesHeading: {
    color:      colors.error,
    fontSize:   font.size.sm,
    fontWeight: font.weight.semibold,
  },
  notesText: {
    color:    colors.text,
    fontSize: font.size.sm,
  },
  sectionHeading: {
    color:      colors.text,
    fontSize:   font.size.base,
    fontWeight: font.weight.semibold,
    marginTop:  spacing.sm,
  },
  sectionSub: {
    color:      colors.textSub,
    fontSize:   font.size.sm,
    lineHeight: 20,
    marginBottom: spacing.xs,
  },
  errorText: {
    color:    colors.error,
    fontSize: font.size.sm,
  },
  infoCard: {
    flexDirection:   'row',
    alignItems:      'flex-start',
    gap:             spacing.sm,
    backgroundColor: colors.surface,
    borderRadius:    radius.md,
    padding:         spacing.md,
  },
  infoText: {
    flex:       1,
    color:      colors.textSub,
    fontSize:   font.size.sm,
    lineHeight: 20,
  },
});
