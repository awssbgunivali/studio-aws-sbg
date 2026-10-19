import { Component } from 'react'

// Erro de renderização em qualquer tela: mostra uma saída em vez de tela branca.
// O trabalho em andamento fica salvo no navegador, então recarregar não perde o carrossel.
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error(error, info?.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="min-h-screen grid place-items-center p-6 text-center">
        <div className="max-w-md">
          <h1 className="text-2xl font-semibold mb-2">Algo deu errado no Studio</h1>
          <p className="opacity-70 mb-6">Recarregue a página. Se o problema continuar, tente de novo em alguns minutos.</p>
          <button type="button" className="ui-btn" onClick={() => window.location.reload()}>Recarregar</button>
        </div>
      </div>
    )
  }
}
