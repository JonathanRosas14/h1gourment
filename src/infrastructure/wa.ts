/** Abre el enlace wa.me en una pestaña nueva (debe llamarse dentro del gesto del usuario). */
export function openWhatsApp(url: string): void {
  if (!url.startsWith('https://wa.me/')) throw new Error('URL de WhatsApp inesperada');
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
