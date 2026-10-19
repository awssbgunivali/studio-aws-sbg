const STORAGE_KEY = 'eventBuilderHub_react_v1';

// Um projeto salvo por pessoa no navegador (`userId`): quem divide o computador — um
// palestrante e alguém do core team, por exemplo — não vê nem sobrescreve o trabalho do outro.
// Sem `userId`, usa a chave antiga (projetos de antes do login continuam abrindo).
const keyFor = (userId) => (userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY);

function read(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.slides) || data.slides.length === 0) return null;
    return data;
  } catch (e) {
    console.warn('Não foi possível carregar o projeto salvo:', e);
    return null;
  }
}

// Recupera o projeto salvo. Retorna null se não houver dados válidos. `legacyFallback` abre o
// projeto salvo antes do login (só faz sentido para quem tem acesso a todos os formatos).
export function loadState(userId, { legacyFallback = false } = {}) {
  return read(keyFor(userId)) ?? (userId && legacyFallback ? read(STORAGE_KEY) : null);
}

// Retorna true/false para que quem chama possa avisar o usuário quando o autosave falhar
// (ex.: cota do localStorage estourada) em vez de perder o trabalho silenciosamente.
export function saveState(state, userId) {
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify(state));
    return true;
  } catch (e) {
    console.warn('Não foi possível salvar o projeto no localStorage:', e);
    return false;
  }
}

export function clearStoredState(userId) {
  try {
    localStorage.removeItem(keyFor(userId));
  } catch { /* sem storage */ }
}
