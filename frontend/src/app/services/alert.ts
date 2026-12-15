import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import Swal, { type SweetAlertIcon } from 'sweetalert2';

export interface ConfirmOptions {
  title: string;
  text?: string;
  html?: string;
  confirmText?: string;
  cancelText?: string;
  icon?: SweetAlertIcon;
  danger?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class Alert {
  private platformId = inject(PLATFORM_ID);

  private isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  async toast(
    title: string,
    icon: SweetAlertIcon = 'success',
    text?: string
  ): Promise<void> {
    if (!this.isBrowser()) return;

    await Swal.fire({
      toast: true,
      position: 'top-end',
      icon,
      title,
      text: text || undefined,
      showConfirmButton: false,
      timer: 3200,
      timerProgressBar: true,
      customClass: {
        popup: 'mg-swal-toast'
      }
    });
  }

  async success(title: string, text?: string, html?: string): Promise<void> {
    if (!this.isBrowser()) return;

    await Swal.fire({
      icon: 'success',
      title,
      text: html ? undefined : text,
      html: html || undefined,
      confirmButtonText: 'OK',
      buttonsStyling: false,
      customClass: {
        popup: 'mg-swal-popup',
        title: 'mg-swal-title',
        htmlContainer: 'mg-swal-html',
        confirmButton: 'mg-swal-confirm'
      }
    });
  }

  async error(title: string, text?: string): Promise<void> {
    if (!this.isBrowser()) return;

    await Swal.fire({
      icon: 'error',
      title,
      text,
      confirmButtonText: 'Dismiss',
      buttonsStyling: false,
      customClass: {
        popup: 'mg-swal-popup',
        title: 'mg-swal-title',
        htmlContainer: 'mg-swal-html',
        confirmButton: 'mg-swal-confirm-danger'
      }
    });
  }

  async warning(title: string, text?: string, html?: string): Promise<void> {
    if (!this.isBrowser()) return;

    await Swal.fire({
      icon: 'warning',
      title,
      text: html ? undefined : text,
      html: html || undefined,
      confirmButtonText: 'Understood',
      buttonsStyling: false,
      customClass: {
        popup: 'mg-swal-popup',
        title: 'mg-swal-title',
        htmlContainer: 'mg-swal-html',
        confirmButton: 'mg-swal-confirm'
      }
    });
  }

  async info(title: string, text?: string): Promise<void> {
    if (!this.isBrowser()) return;

    await Swal.fire({
      icon: 'info',
      title,
      text,
      confirmButtonText: 'OK',
      buttonsStyling: false,
      customClass: {
        popup: 'mg-swal-popup',
        title: 'mg-swal-title',
        htmlContainer: 'mg-swal-html',
        confirmButton: 'mg-swal-confirm'
      }
    });
  }

  async confirm(options: ConfirmOptions): Promise<boolean> {
    if (!this.isBrowser()) return false;

    const result = await Swal.fire({
      icon: options.icon || (options.danger ? 'warning' : 'question'),
      title: options.title,
      text: options.html ? undefined : options.text,
      html: options.html || undefined,
      showCancelButton: true,
      reverseButtons: true,
      focusCancel: Boolean(options.danger),
      confirmButtonText: options.confirmText || 'Confirm',
      cancelButtonText: options.cancelText || 'Cancel',
      buttonsStyling: false,
      customClass: {
        popup: 'mg-swal-popup',
        title: 'mg-swal-title',
        htmlContainer: 'mg-swal-html',
        confirmButton: options.danger ? 'mg-swal-confirm-danger' : 'mg-swal-confirm',
        cancelButton: 'mg-swal-cancel'
      }
    });

    return Boolean(result.isConfirmed);
  }
}
