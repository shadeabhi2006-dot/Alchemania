import { Component, type ReactNode } from 'react';

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('Alchemania crashed:', error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="veil-bg flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="label">The ritual faltered</p>
        <h1 className="font-display text-2xl text-gold-200">Something went wrong</h1>
        <p className="max-w-md text-lg text-parchment/70">
          Your discoveries are saved. Reload the page to reopen the grimoire.
        </p>
        <pre className="max-w-md overflow-auto rounded bg-ink-800 p-3 text-left font-sans text-xs text-parchment/50">
          {this.state.error.message}
        </pre>
        <button className="btn btn-primary" onClick={() => location.reload()}>
          Reload
        </button>
      </div>
    );
  }
}
