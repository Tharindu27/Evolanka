import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

export type LocationDecisionMail = {
  to: string;
  recipientName: string;
  locationName: string;
  approved: boolean;
  reason?: string | null;
  contributionsUrl: string;
};

export type ListingDecisionMail = {
  to: string;
  recipientName: string;
  // e.g. "tour guide profile" or "rental service"
  listingKind: string;
  listingName: string;
  decision: 'approved' | 'rejected' | 'suspended' | 'reinstated';
  reason?: string | null;
  listingsUrl: string;
};

export type AdminCredentialsMail = {
  to: string;
  roleLabel: string;
  password: string;
  invitedBy: string;
};

export type PasswordResetMail = {
  to: string;
  recipientName: string;
  resetUrl: string;
  minutesValid: number;
  // Shown in the subject and text, e.g. "admin" for the admin portal.
  accountLabel?: string;
};

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter?: Transporter;

  constructor() {
    const host = process.env.SMTP_HOST;
    if (!host) return;

    const port = Number(process.env.SMTP_PORT ?? 587);
    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }

  async sendAdminCredentials({ to, roleLabel, password, invitedBy }: AdminCredentialsMail) {
    const loginUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/admin/admin-login`;
    const subject = 'Your EVOLANKA admin account';
    const text = [
      `You have been added as ${roleLabel} on the EVOLANKA admin portal by ${invitedBy}.`,
      '',
      `Sign in at: ${loginUrl}`,
      `Username: ${to}`,
      `Password: ${password}`,
      '',
      'You can change this password from Admins & Settings after signing in.',
    ].join('\n');
    const html = `
      <p>You have been added as <strong>${escapeHtml(roleLabel)}</strong> on the EVOLANKA admin portal by ${escapeHtml(invitedBy)}.</p>
      <p><a href="${escapeHtml(loginUrl)}">Sign in to the admin portal</a></p>
      <p>Username: <strong>${escapeHtml(to)}</strong><br />Password: <strong>${escapeHtml(password)}</strong></p>
      <p>You can change this password from Admins &amp; Settings after signing in.</p>`;

    if (!this.transporter) {
      if (process.env.NODE_ENV === 'production') {
        throw new ServiceUnavailableException('Email service is not configured');
      }
      // Development fallback so the flow can be tried without an SMTP account.
      this.logger.warn(`SMTP_HOST is not set, so no email was sent. Message for ${to}:\n${text}`);
      return;
    }

    try {
      await this.transporter.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER || 'EVOLANKA <no-reply@evolanka.com>',
        to,
        subject,
        text,
        html,
      });
    } catch (error) {
      this.logger.error(`Failed to send admin credentials email to ${to}`, error instanceof Error ? error.stack : undefined);
      throw new ServiceUnavailableException('Could not send the credentials email, so the admin was not created. Please try again.');
    }
  }

  // Never throws: the review decision is already saved, so a mail problem is only reported back as `false`.
  async sendLocationDecision({ to, recipientName, locationName, approved, reason, contributionsUrl }: LocationDecisionMail) {
    const subject = approved
      ? `Your location "${locationName}" has been approved`
      : `Update on your location "${locationName}"`;
    const text = [
      `Hi ${recipientName},`,
      '',
      approved
        ? `Good news! Your location "${locationName}" was approved by the EVOLANKA team and is now live.`
        : `Thank you for suggesting "${locationName}". Unfortunately the EVOLANKA team could not approve it this time.`,
      ...(!approved && reason ? ['', `Reason: ${reason}`] : []),
      '',
      `You can see the status of all your contributions here: ${contributionsUrl}`,
    ].join('\n');
    const html = `
      <p>Hi ${escapeHtml(recipientName)},</p>
      <p>${
        approved
          ? `Good news! Your location <strong>${escapeHtml(locationName)}</strong> was approved by the EVOLANKA team and is now live.`
          : `Thank you for suggesting <strong>${escapeHtml(locationName)}</strong>. Unfortunately the EVOLANKA team could not approve it this time.`
      }</p>
      ${!approved && reason ? `<p><strong>Reason:</strong> ${escapeHtml(reason)}</p>` : ''}
      <p><a href="${escapeHtml(contributionsUrl)}">View your contributions</a></p>`;

    if (!this.transporter) {
      this.logger.warn(`SMTP_HOST is not set, so no email was sent. Message for ${to}:\n${text}`);
      return false;
    }

    try {
      await this.transporter.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER || 'EVOLANKA <no-reply@evolanka.com>',
        to,
        subject,
        text,
        html,
      });
      return true;
    } catch (error) {
      this.logger.error(`Failed to send location decision email to ${to}`, error instanceof Error ? error.stack : undefined);
      return false;
    }
  }

  // Never throws: the decision is already saved, so a mail problem is only reported back as `false`.
  async sendListingDecision({ to, recipientName, listingKind, listingName, decision, reason, listingsUrl }: ListingDecisionMail) {
    const name = `${listingKind} "${listingName}"`;
    const subjects = {
      approved: `Your ${name} is now active`,
      reinstated: `Your ${name} is active again`,
      rejected: `Update on your ${name}`,
      suspended: `Your ${name} has been suspended`,
    };
    const messages = {
      approved: `Good news! The EVOLANKA team approved your ${name}. It is now active and travelers can book it.`,
      reinstated: `Your ${name} has been reinstated by the EVOLANKA team and is active again.`,
      rejected: `Thank you for registering your ${name}. Unfortunately the EVOLANKA team could not approve it this time. You can correct the details and submit it again.`,
      suspended: `Your ${name} has been suspended by the EVOLANKA team and is no longer shown to travelers.`,
    };
    const text = [
      `Hi ${recipientName},`,
      '',
      messages[decision],
      ...(reason ? ['', `Reason: ${reason}`] : []),
      '',
      `See your listings here: ${listingsUrl}`,
    ].join('\n');
    const html = `
      <p>Hi ${escapeHtml(recipientName)},</p>
      <p>${escapeHtml(messages[decision])}</p>
      ${reason ? `<p><strong>Reason:</strong> ${escapeHtml(reason)}</p>` : ''}
      <p><a href="${escapeHtml(listingsUrl)}">View your listings</a></p>`;

    if (!this.transporter) {
      this.logger.warn(`SMTP_HOST is not set, so no email was sent. Message for ${to}:\n${text}`);
      return false;
    }

    try {
      await this.transporter.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER || 'EVOLANKA <no-reply@evolanka.com>',
        to,
        subject: subjects[decision],
        text,
        html,
      });
      return true;
    } catch (error) {
      this.logger.error(`Failed to send listing decision email to ${to}`, error instanceof Error ? error.stack : undefined);
      return false;
    }
  }

  // Never throws: the caller always answers the same way so nobody can learn which emails have accounts.
  async sendPasswordReset({ to, recipientName, resetUrl, minutesValid, accountLabel }: PasswordResetMail) {
    const account = accountLabel ? `EVOLANKA ${accountLabel} account` : 'EVOLANKA account';
    const subject = accountLabel ? `Reset your EVOLANKA ${accountLabel} password` : 'Reset your EVOLANKA password';
    const text = [
      `Hi ${recipientName},`,
      '',
      `We received a request to reset the password for your ${account}.`,
      `Open this link to choose a new password (it expires in ${minutesValid} minutes and works once):`,
      resetUrl,
      '',
      "If you didn't ask for this, you can ignore this email. Your password will not change.",
    ].join('\n');
    const html = `
      <p>Hi ${escapeHtml(recipientName)},</p>
      <p>We received a request to reset the password for your ${escapeHtml(account)}.</p>
      <p><a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#001a43;color:#fff;font-weight:bold;text-decoration:none">Reset my password</a></p>
      <p style="color:#566277;font-size:13px">This link expires in ${minutesValid} minutes and can be used once.<br />If you didn't ask for this, you can ignore this email. Your password will not change.</p>`;

    if (!this.transporter) {
      this.logger.warn(`SMTP_HOST is not set, so no email was sent. Message for ${to}:\n${text}`);
      return false;
    }

    try {
      await this.transporter.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER || 'EVOLANKA <no-reply@evolanka.com>',
        to,
        subject,
        text,
        html,
      });
      return true;
    } catch (error) {
      this.logger.error(`Failed to send password reset email to ${to}`, error instanceof Error ? error.stack : undefined);
      return false;
    }
  }
}
