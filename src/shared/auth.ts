import { z } from 'zod';
import { UserRole } from './roles';

export const RegisterSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters long').default('Member').optional(),
  email: z.string().email('Invalid email address format'),
  phone: z.string().optional(),
  password: z.string().min(8, 'Password must be at least 8 characters long'),
  // Referral codes are optional: accounts can be created without an
  // attribution. When a code is supplied it is normalised and validated
  // before any account is created.
  referralCode: z.preprocess(
    (value) => {
      if (typeof value !== 'string') return undefined;
      const trimmed = value.trim();
      return trimmed === '' ? undefined : trimmed;
    },
    z
      .string()
      .min(3, 'Please enter a valid referral code.')
      .max(64, 'Please enter a valid referral code.')
      .transform((value) => value.toUpperCase())
      .optional()
  ),
  turnstileToken: z.string().optional()
});

export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  identifier: z.string().min(3, 'Email or phone number is required'),
  password: z.string().min(6, 'Password is required'),
  turnstileToken: z.string().optional()
});

export type LoginInput = z.infer<typeof LoginSchema>;

export enum OtpPurpose {
  REGISTRATION = 'REGISTRATION',
  LOGIN = 'LOGIN',
  PASSWORD_RESET = 'PASSWORD_RESET'
}

export const VerifyOtpSchema = z.object({
  target: z.string().min(3, 'Target email or phone is required'),
  code: z.string().length(6, 'Verification code must be exactly 6 digits'),
  purpose: z.nativeEnum(OtpPurpose),
  turnstileToken: z.string().optional()
});

export type VerifyOtpInput = z.infer<typeof VerifyOtpSchema>;

export const ResendOtpSchema = z.object({
  target: z.string().min(3, 'Target email or phone is required'),
  purpose: z.nativeEnum(OtpPurpose),
  turnstileToken: z.string().optional()
});

export type ResendOtpInput = z.infer<typeof ResendOtpSchema>;

export const ForgotPasswordSchema = z.object({
  target: z.string().min(3, 'Email or phone number is required'),
  turnstileToken: z.string().optional()
});

export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;

export const ResetPasswordSchema = z.object({
  target: z.string().min(3, 'Target email or phone is required'),
  code: z.string().length(6, 'Verification code must be 6 digits'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters long'),
  turnstileToken: z.string().optional()
});

export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;

export const ChangePasswordSchema = z.object({
  oldPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters long')
});

export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;

export interface AuthUser {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  role: UserRole;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  isActive: boolean;
  mustChangePassword?: boolean;
  passwordChangedAt?: string;
  referralCode?: string;
  hasActiveSubscription: boolean;
  subscriptionPlanId?: string;
  subscriptionExpiresAt?: string;
  adminTwoFactorEnabled?: boolean;
  adminTwoFactorVerified?: boolean;
  createdAt: string;
}

export interface Admin2FASetupData {
  otpauthUrl: string;
  manualKey: string;
  issuer: string;
  accountName: string;
  expiresAt: string;
}

export interface AuthResponse {
  user: AuthUser;
  token?: string;
  requiresVerification?: boolean;
  verificationTarget?: string;
  verificationPurpose?: OtpPurpose;
  /**
   * Present only when a transactional email could not be handed to the
   * configured mail transport. The OTP itself is never returned to clients.
   */
  emailDeliveryPending?: boolean;
  requiresAdmin2FA?: boolean;
  adminTwoFactorMode?: 'SETUP' | 'VERIFY' | 'REPLACE';
  adminTwoFactorChallengeToken?: string;
  adminTwoFactorExpiresAt?: string;
  adminTwoFactorSetup?: Admin2FASetupData;
  recoveryCodes?: string[];
  recoveryCodeUsed?: boolean;
}
