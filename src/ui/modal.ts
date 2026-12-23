import { h, icon } from './dom';

/** A window over the city: closes with the cross, Escape or a click beside it, and gives the focus back. */
export function modal(id: string, title: string, body: Node[], extra: { onClose?: () => void; paper?: boolean } = {}): HTMLDialogElement {
  const back = document.activeElement as HTMLElement | null, close = () => dialog.close();
  const dialog = h('dialog', { id, class: `modal${extra.paper ? ' paper' : ''}`, 'aria-label': title },
    h('header', {}, h('h2', { tabindex: '-1' }, title), h('button', { class: 'plain', 'aria-label': `Close ${title.toLowerCase()}`, onclick: close }, icon('close'))), h('div', { class: 'body', tabindex: '-1' }, ...body));
  dialog.addEventListener('close', () => { dialog.remove(); extra.onClose?.(); if (back?.isConnected) back.focus(); });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); });
  document.querySelector('#app')!.append(dialog); dialog.showModal(); return dialog;
}
