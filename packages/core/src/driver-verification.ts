/**
 * Driver Onboarding & Verification domain model.
 *
 * A driver must submit identity and vehicle documents before they can go online.
 * The backend runs an automated identity check (MIE stub for now) followed by
 * a manual admin review. Push notifications fire on approval or rejection.
 *
 * Status flow:
 *   unverified → pending → under_review → approved
 *                                       ↘ rejected
 *
 * A rejected driver may re-submit (new record, previous one kept for audit).
 */

export type DriverVerificationStatus =
  | 'unverified'    // default — no documents submitted yet
  | 'pending'       // documents received, queued for identity check
  | 'under_review'  // identity check passed, awaiting manual admin review
  | 'approved'      // cleared to drive
  | 'rejected';     // rejected — driver may re-submit

export interface DriverVerification {
  readonly id: string;
  readonly driverId: string;
  /** URL of the uploaded identity document (ID book, Smart Card or Passport). */
  idDocumentUrl: string;
  /** URL of the uploaded driver's licence. */
  licenceUrl: string;
  /** URL of the uploaded vehicle photo (number plate visible). */
  vehiclePhotoUrl: string;
  /** URL of the driver selfie (must match ID document). */
  selfieUrl: string;
  /** SA ID number submitted for the MIE check. */
  idNumber: string;
  status: Exclude<DriverVerificationStatus, 'unverified'>;
  /** Admin notes — required when rejecting. */
  notes: string | null;
  readonly submittedAt: Date;
  reviewedAt: Date | null;
}

export function createDriverVerification(input: {
  id: string;
  driverId: string;
  idDocumentUrl: string;
  licenceUrl: string;
  vehiclePhotoUrl: string;
  selfieUrl: string;
  idNumber: string;
  now?: Date;
}): DriverVerification {
  return {
    id:              input.id,
    driverId:        input.driverId,
    idDocumentUrl:   input.idDocumentUrl,
    licenceUrl:      input.licenceUrl,
    vehiclePhotoUrl: input.vehiclePhotoUrl,
    selfieUrl:       input.selfieUrl,
    idNumber:        input.idNumber,
    status:          'pending',
    notes:           null,
    submittedAt:     input.now ?? new Date(),
    reviewedAt:      null,
  };
}
