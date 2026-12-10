import { Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

/** The only origin whose pages may be embedded (tournament brackets). */
const ALLOWED_PREFIXES = ['https://challonge.com/'];

/**
 * Trusts a URL for an <iframe>, but only when it points to an allowlisted
 * origin; anything else yields null and the frame stays empty.
 */
@Pipe({
  name: 'safe',
  standalone: false,
})
export class SafePipe implements PipeTransform {
  constructor(private sanitizer: DomSanitizer) {}

  transform(url: string | null | undefined): SafeResourceUrl | null {
    const value = url?.trim() ?? '';
    if (!ALLOWED_PREFIXES.some((prefix) => value.startsWith(prefix))) {
      return null;
    }
    return this.sanitizer.bypassSecurityTrustResourceUrl(value);
  }
}
