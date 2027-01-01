const escapeHtml = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

export function renderEmail(options: {
  intro: string
  action: string
  url: string
  outro: string
}) {
  return {
    text: `${options.intro}\n\n${options.action}: ${options.url}\n\n${options.outro}`,
    html: `<div style="font-family:sans-serif;font-size:16px;line-height:1.5;color:#14151a;max-width:480px">
<p>${escapeHtml(options.intro)}</p>
<p><a href="${escapeHtml(options.url)}" style="display:inline-block;background:#2438d4;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">${escapeHtml(options.action)}</a></p>
<p style="color:#5b5e6b">${escapeHtml(options.outro)}</p>
</div>`,
  }
}
