/** Fire-and-forget confirmation ("Email address copied"). Rendered by
 *  <Toaster/>, which announces it politely to screen readers. */
export function toast(message: string) {
  window.dispatchEvent(new CustomEvent<string>('app:toast', { detail: message }));
}
