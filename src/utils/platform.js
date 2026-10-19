// Tecla modificadora exibida nos atalhos (⌘ no Mac, Ctrl no resto)
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
export const MOD = IS_MAC ? '⌘' : 'Ctrl';
